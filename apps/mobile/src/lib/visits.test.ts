import { describe, expect, it } from 'vitest';
import { cleanVisits, sortVisits, visitCalendar, visitDay, visitInstant, withoutOld, type Visit } from './visits';

const visit = (over: Partial<Visit> = {}): Visit => ({ id: 'v', gymId: 'g', gymName: 'Lincoln Square Fitness', address: '1 Swanston St, Carlton', timezone: 'Australia/Melbourne', date: '2026-12-26', minute: 7 * 60, answers: {}, note: '', packed: [], ...over });

describe('planned visits', () => {
  it('are at the gym’s own time, wherever you are', () => {
    // 7 am in Melbourne in summer (UTC+11).
    expect(visitInstant(visit()).toISOString()).toBe('2026-12-25T20:00:00.000Z');
    expect(visitInstant(visit({ timezone: 'America/New_York' })).toISOString()).toBe('2026-12-26T12:00:00.000Z');
  });

  it('sort into what’s ahead and what’s done, and drop the old', () => {
    const now = new Date('2026-12-26T00:00:00Z');
    const [soon, later, over, old] = [visit({ id: 'soon', minute: 12 * 60 }), visit({ id: 'later', date: '2026-12-28' }), visit({ id: 'over' }), visit({ id: 'old', date: '2026-08-01' })];
    const { ahead, past } = sortVisits([later, over, old, soon], now);
    expect(ahead.map((each) => each.id)).toEqual(['soon', 'later']);
    expect(past.map((each) => each.id)).toEqual(['over', 'old']);
    expect(withoutOld([old, over], now).map((each) => each.id)).toEqual(['over']);
    // Under way: still ahead until it's over.
    expect(sortVisits([visit()], new Date('2026-12-25T21:00:00Z')).ahead).toHaveLength(1);
  });

  it('say the day', () => {
    expect(visitDay('2026-12-24', '2026-12-24')).toBe('Today');
    expect(visitDay('2027-01-01', '2026-12-31')).toBe('Tomorrow');
    expect(visitDay('2026-12-26', '2026-12-24')).toBe('Sat 26 Dec');
  });

  it('read back only what makes sense', () => {
    expect(cleanVisits([visit(), visit(), { id: 'x' }, null, visit({ id: 'b', minute: 2000 }), visit({ id: 'c', date: 'soon' })])).toHaveLength(1);
    expect(cleanVisits([{ ...visit(), answers: { 'How much?': 'A$20', blank: '', bad: 4 }, packed: ['Towel', 3] }])[0]).toMatchObject({ answers: { 'How much?': 'A$20' }, packed: ['Towel'] });
    expect(cleanVisits('no')).toEqual([]);
  });

  it('go into a calendar as it should be written', () => {
    const file = visitCalendar(visit({ answers: { 'How much is one visit, all in?': 'A$25; card only' }, note: 'Ask for Sam,\nupstairs' }), new Date('2026-12-24T00:00:00Z'));
    expect(file).toContain('DTSTART:20261225T200000Z\r\nDTEND:20261225T213000Z');
    expect(file).toContain('LOCATION:1 Swanston St\\, Carlton');
    const plain = file.replace(/\r\n /g, '');
    expect(plain).toContain('How much is one visit\\, all in? A$25\\; card only\\nAsk for Sam\\,\\nupstairs\\nPlanned in GymGO.');
    for (const line of file.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(file.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
});
