/**
 * Visits you've planned (app/visits): a gym, a day and a time, what the gym
 * told you when you asked, and what to pack. What you write is yours: it's
 * kept on this device and never becomes a fact about the gym.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { zonedTimeToInstant } from '@gymgo/domain';
import { addDays } from './query';

export interface Visit {
  id: string;
  gymId: string;
  gymName: string;
  /** Its street and suburb, for the calendar. */
  address: string;
  timezone: string;
  /** The day (YYYY-MM-DD) and minute of it, on the gym's own clock. */
  date: string;
  minute: number;
  /** What they said, by the question asked. */
  answers: Record<string, string>;
  note: string;
  packed: string[];
}

export const MOST_VISITS = 30;
export const PACK = ['Towel', 'Water', 'Padlock', 'Photo ID'] as const;
/** How long a visit takes up in a calendar. */
export const VISIT_MINUTES = 90;
const LONGEST = 300;
/** Kept this long after, for what you wrote; then they go. */
const KEPT_DAYS = 60;

const text = (value: unknown, most = LONGEST) => (typeof value === 'string' ? value.slice(0, most) : '');

export function cleanVisits(stored: unknown): Visit[] {
  if (!Array.isArray(stored)) return [];
  const seen = new Set<string>();
  return stored.flatMap((each): Visit[] => {
    if (!each || typeof each !== 'object') return [];
    const { id, gymId, gymName, address, timezone, date, minute, answers, note, packed } = each as Record<string, unknown>;
    if (typeof id !== 'string' || seen.has(id) || typeof gymId !== 'string' || typeof gymName !== 'string' || typeof timezone !== 'string') return [];
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || typeof minute !== 'number' || !(minute >= 0 && minute < 1440)) return [];
    seen.add(id);
    return [
      {
        id, gymId, gymName: text(gymName), address: text(address), timezone, date, minute: Math.floor(minute), note: text(note, 1000),
        answers: Object.fromEntries(Object.entries(answers && typeof answers === 'object' ? answers : {}).slice(0, 20).map(([question, answer]) => [question.slice(0, LONGEST), text(answer)]).filter(([, answer]) => answer)),
        packed: Array.isArray(packed) ? packed.filter((item): item is string => typeof item === 'string').slice(0, 20) : [],
      },
    ];
  }).slice(0, MOST_VISITS);
}

export const visitInstant = ({ date, minute, timezone }: Pick<Visit, 'date' | 'minute' | 'timezone'>): Date => zonedTimeToInstant(date, minute, timezone);

/** Still to come (or going on now), the soonest first; and the ones done, the latest first. */
export function sortVisits(visits: readonly Visit[], now: Date = new Date()): { ahead: Visit[]; past: Visit[] } {
  const ends = (visit: Visit) => visitInstant(visit).getTime() + VISIT_MINUTES * 60_000;
  const [ahead, past]: [Visit[], Visit[]] = [[], []];
  for (const visit of visits) (ends(visit) > now.getTime() ? ahead : past).push(visit);
  ahead.sort((a, b) => ends(a) - ends(b));
  past.sort((a, b) => ends(b) - ends(a));
  return { ahead, past };
}

/** Without the ones done two months ago. */
export const withoutOld = (visits: readonly Visit[], now: Date = new Date()): Visit[] => visits.filter((visit) => visitInstant(visit).getTime() > now.getTime() - KEPT_DAYS * 86_400_000);

/** "Today", "Tomorrow", "Sat 26 Dec": the day, as someone where the gym is would say it. */
export function visitDay(date: string, today: string): string {
  if (date === today) return 'Today';
  if (date === addDays(today, 1)) return 'Tomorrow';
  const at = new Date(`${date}T12:00:00Z`);
  const part = (option: Intl.DateTimeFormatOptions) => at.toLocaleDateString('en-AU', { timeZone: 'UTC', ...option });
  return `${part({ weekday: 'short' })} ${Number(date.slice(8))} ${part({ month: 'short' })}`;
}

// --- For a calendar ----------------------------------------------------------------

const stamp = (at: Date) => at.toISOString().replace(/[-:]|\.\d{3}/g, '');
const escape = (value: string) => value.replace(/[\\;,]/g, (mark) => `\\${mark}`).replace(/\r?\n/g, '\\n');
/** Lines past 75 bytes are folded, as the format asks. */
function fold(line: string): string {
  const out: string[] = [];
  let piece = '';
  for (const letter of line) {
    if (new TextEncoder().encode(piece + letter).length > (out.length ? 74 : 75)) {
      out.push(piece);
      piece = '';
    }
    piece += letter;
  }
  return [...out, piece].join('\r\n ');
}

/** The visit as a calendar file (iCalendar), with a reminder two hours before. */
export function visitCalendar(visit: Visit, now: Date = new Date()): string {
  const from = visitInstant(visit);
  const said = Object.entries(visit.answers).map(([question, answer]) => `${question} ${answer}`);
  const about = [...said, visit.note, 'Planned in GymGO. Check with the gym before you go.'].filter(Boolean).join('\n');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//GymGO//Visits//EN',
    'BEGIN:VEVENT',
    `UID:${visit.id}@gymgo.site`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(from)}`,
    `DTEND:${stamp(new Date(from.getTime() + VISIT_MINUTES * 60_000))}`,
    `SUMMARY:${escape(`Train at ${visit.gymName}`)}`,
    ...(visit.address ? [`LOCATION:${escape(visit.address)}`] : []),
    `DESCRIPTION:${escape(about)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escape(`Train at ${visit.gymName}`)}`,
    'TRIGGER:-PT2H',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(fold)
    .join('\r\n');
}
