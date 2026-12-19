import { describe, expect, it } from 'vitest';
import { hoursMeet } from '@gymgo/domain';
import { accessLine, accessShort, checkedAgo, filtersButtonLabel, gymDistanceLine, locatedNotice, lookupLine, noGymsLine, serverOfflineLine, statusSummaryLine, ratingShort, searchPrompt, mapPrompt, summaryLine, timeLabel, TIER, tripPlaceWords, placeWords } from './copy';
import { YOUR_LOCATION, activeFilterCount, applyRelaxation, atPlace, defaultVisit, initialFilters, runSearch, toQuery } from './query';
import { geocodePlace } from './places';

const SURRY_HILLS = atPlace(geocodePlace('Surry Hills').place!);
import { checkTimeZoneSupport } from './selfcheck';

describe('voice', () => {
  it('formats times the way people say them', () => {
    expect(timeLabel(19 * 60)).toBe('7\u00a0pm');
    expect(timeLabel(6 * 60 + 30)).toBe('6:30\u00a0am');
    expect(timeLabel(12 * 60)).toBe('12\u00a0pm');
    expect(timeLabel(0)).toBe('12\u00a0am');
  });

  it('words the map search box in the words people use at home', () => {
    expect(mapPrompt('AU')).toBe('Suburb, city or gym');
    expect(mapPrompt('US')).toBe('City, ZIP code or gym');
    expect(mapPrompt(null)).toBe('Town, city or gym');
  });

  it('gives every tier a label and a line', () => {
    for (const tier of ['confirmed', 'needs_confirmation', 'ruled_out'] as const) {
      expect(TIER[tier].label.length).toBeGreaterThan(0);
      expect(TIER[tier].line.length).toBeGreaterThan(0);
    }
  });

  it('never tells someone they can get in when the rules say they cannot', () => {
    expect(accessLine('not_admitted', 19 * 60)).toBe('No guests at 7\u00a0pm');
    expect(accessShort('not_admitted')).not.toMatch(/welcome/i);
    expect(accessLine('needs_confirmation', 19 * 60)).not.toMatch(/welcome/i);
    expect(accessLine('unknown', 19 * 60)).not.toMatch(/welcome/i);
  });

  it('only says welcome when the rules admit the visitor', () => {
    expect(accessLine('admits_visitor', 19 * 60)).toBe('Guests welcome at 7\u00a0pm');
    expect(accessShort('admits_visitor')).toBe('Welcome');
  });

  it('shows "New" rather than zero stars for a gym with no reviews', () => {
    expect(ratingShort(null)).toBe('New');
    expect(ratingShort(4)).toBe('★ 4.0');
  });

  it('does not claim a sure thing when nothing is confirmed', () => {
    expect(summaryLine(9, 0, 19 * 60)).toBe('9 gyms nearby · none confirmed at 7\u00a0pm');
    expect(summaryLine(9, 3, 19 * 60)).toBe('9 gyms nearby · 3 good to go at 7\u00a0pm');
    expect(summaryLine(1, 1, 7 * 60)).toBe('1 gym nearby · 1 good to go at 7\u00a0am');
    expect(summaryLine(9, 0, 7 * 60, true)).toBe('9 gyms nearby · none confirmed tomorrow at 7\u00a0am');
  });

  it('says how many fit when filters rule some out, as Filters\' button counts them', () => {
    expect(summaryLine(77, 0, 10 * 60, false, 69)).toBe('69 of 77 gyms fit · none confirmed at 10\u00a0am');
    expect(summaryLine(77, 2, 10 * 60, false, 69)).toBe('69 of 77 gyms fit · 2 good to go at 10\u00a0am');
    expect(summaryLine(77, 0, 10 * 60, false, 0)).toBe('77 gyms nearby · none fit your filters');
    // All of them fit: as before.
    expect(summaryLine(9, 0, 19 * 60, false, 9)).toBe('9 gyms nearby · none confirmed at 7\u00a0pm');
    expect(filtersButtonLabel({ confirmed: 0, needs_confirmation: 69 })).toBe('Show 69 gyms · none confirmed');
  });

  it('says what members reported about a gym being there, without "0 members"', () => {
    expect(statusSummaryLine(0, 0)).toBe('Map data can be out of date, and no members have reported yet.');
    expect(statusSummaryLine(0, 1)).toBe('1 member confirmed it’s open in the last 6 months.');
    expect(statusSummaryLine(2, 0)).toBe('2 members reported it closed in the last 6 months.');
    expect(statusSummaryLine(1, 3)).toBe('In the last 6 months, 1 member reported it closed and 3 confirmed it’s open.');
  });

  it('says where to start the server, without naming a command that may not exist', () => {
    expect(serverOfflineLine('web')).toContain('on this computer');
    expect(serverOfflineLine('ios')).toContain('running on your computer');
    expect(serverOfflineLine('android')).not.toContain('gymgo command');
    // A hosted GymGO isn't yours to start: check the connection instead.
    expect(serverOfflineLine('web', true)).toBe('Can’t connect to GymGO. Check your connection and try again.');
    expect(serverOfflineLine('ios', true)).not.toContain('computer');
  });

  it("counts only gyms that could work on the Filters button, and says how sure", () => {
    expect(filtersButtonLabel({ confirmed: 0, needs_confirmation: 0 })).toBe('No matches. Remove a filter');
    expect(filtersButtonLabel({ confirmed: 0, needs_confirmation: 40 })).toBe('Show 40 gyms · none confirmed');
    expect(filtersButtonLabel({ confirmed: 3, needs_confirmation: 5 })).toBe('Show 8 gyms · 3 good to go');
    expect(filtersButtonLabel({ confirmed: 1, needs_confirmation: 0 })).toBe('Show 1 gym');
  });

  it('describes evidence age honestly', () => {
    expect(checkedAgo(null)).toBe('Not checked yet');
    expect(checkedAgo(0)).toBe('Checked today');
    expect(checkedAgo(9)).toBe('Checked 9 days ago');
    expect(checkedAgo(140)).toBe('Checked 5 months ago');
  });
});

describe('query', () => {
  const NOW = new Date('2026-09-22T05:20:00.000Z'); // 3:20 pm in Sydney

  it('defaults the visit to the next whole hour', () => {
    expect(defaultVisit(NOW)).toEqual({ date: '2026-09-22', minute: 16 * 60 });
  });

  it('rolls late-night opens to tomorrow morning, never a time already past', () => {
    // 11:40 pm Sydney on the 22nd → 7 am on the 23rd.
    expect(defaultVisit(new Date('2026-09-22T13:40:00.000Z'))).toEqual({ date: '2026-09-23', minute: 7 * 60 });
  });

  it('uses this morning for opens in the small hours', () => {
    // 3 am Sydney on the 22nd → 7 am the same day.
    expect(defaultVisit(new Date('2026-09-21T17:00:00.000Z'))).toEqual({ date: '2026-09-22', minute: 7 * 60 });
  });

  it('carries the dumbbell weight onto the dumbbell requirement only', () => {
    const query = toQuery({
      ...initialFilters(NOW),
      equipment: ['squat_rack', 'dumbbells'],
      dumbbellMinKg: 40,
    });
    expect(query.requiredEquipment).toEqual([
      { equipmentTypeId: 'squat_rack', minMaxWeightKg: null },
      { equipmentTypeId: 'dumbbells', minMaxWeightKg: 40 },
    ]);
  });

  it('runs the same search the website runs, on the device', () => {
    const outcome = runSearch(
      {
        ...initialFilters(NOW),
        ...SURRY_HILLS,
        visitDate: '2026-09-23',
        visitMinuteOfDay: 19 * 60,
        budgetMinor: 3000,
        equipment: ['squat_rack', 'cable_station', 'dumbbells'],
        dumbbellMinKg: 40,
      },
      {},
      new Date('2026-09-22T00:00:00.000Z'),
    );
    // The reference task: the same three confirmed matches the web shows.
    expect(outcome.counts.confirmed).toBe(3);
    expect(outcome.results[0]?.record.location.name).toBe('Ironbark Strength Co.');
  });

  it('turns a suggested relaxation into a filter change only when applied', () => {
    const filters = {
      ...initialFilters(NOW),
      budgetMinor: 3000,
      equipment: ['squat_rack', 'dumbbells'],
      dumbbellMinKg: 40,
    };

    const dropped = applyRelaxation(filters, {
      requiredEquipment: [{ equipmentTypeId: 'dumbbells', minMaxWeightKg: 40 }],
    });
    expect(dropped.equipment).toEqual(['dumbbells']);
    expect(dropped.dumbbellMinKg).toBe(40);

    expect(applyRelaxation(filters, { budgetMinor: null }).budgetMinor).toBeNull();
    expect(applyRelaxation(filters, { visitMinuteOfDay: 14 * 60 }).visitMinuteOfDay).toBe(14 * 60);
    // The original filters are untouched: nothing relaxes behind anyone's back.
    expect(filters.budgetMinor).toBe(3000);
    expect(filters.equipment).toEqual(['squat_rack', 'dumbbells']);
  });

  it('counts active filters for the badge', () => {
    const filters = initialFilters(NOW);
    expect(activeFilterCount(filters)).toBe(0);
    expect(activeFilterCount({ ...filters, equipment: ['bench'], budgetMinor: 3000 })).toBe(2);
    expect(activeFilterCount({ ...filters, hours: 'late' })).toBe(1);
  });

  it('keeps only gyms open late or round the clock when asked, and lets you drop it', () => {
    const filters = { ...initialFilters(NOW), radiusKm: 25 };
    expect(toQuery(filters).hours).toBeNull();
    const all = runSearch(filters, {}, NOW);
    const late = runSearch({ ...filters, hours: 'late' }, {}, NOW);
    const allDay = runSearch({ ...filters, hours: 'allDay' }, {}, NOW);
    expect(late.results.length).toBeGreaterThan(0);
    expect(late.results.length).toBeLessThan(all.results.length);
    expect(allDay.results.length).toBeLessThanOrEqual(late.results.length);
    for (const result of late.results) expect(hoursMeet(result.record, 'late', filters.visitDate)).toBe('yes');
    expect(applyRelaxation({ ...filters, hours: 'late' }, { hours: null }).hours).toBeNull();
  });
});

describe('startup self-check', () => {
  it('passes where full time-zone support exists', () => {
    expect(checkTimeZoneSupport()).toEqual({ ok: true, detail: 'Time-zone support verified.' });
  });
});

describe('what finding you says', () => {
  it('outside the cities GymGO carries, leaves the next step to the lists (Search this area)', () => {
    expect(locatedNotice({ kind: 'area', fix: { approximate: false } })).toBeNull();
    expect(locatedNotice({ kind: 'area', fix: { approximate: true } })).toMatch(/approximate/i);
    // Switched off in Settings: say where it's switched off, and offer the search instead.
    expect(locatedNotice({ kind: 'off' }, 'AU')).toBe('Location is turned off in Profile → Settings. Search a suburb or city instead.');
  });

  it('when you say no, suggests typing a place in the words used at home', () => {
    expect(locatedNotice({ kind: 'denied' }, 'US')).toBe('Location access is off for GymGO. Search a city or ZIP code instead.');
    expect(locatedNotice({ kind: 'denied' }, 'AU')).toBe('Location access is off for GymGO. Search a suburb or city instead.');
    expect(locatedNotice({ kind: 'unavailable' }, 'DE')).toBe('Couldn’t find your location. Search a town or city instead.');
  });

  it('with no country chosen, says it shows the nearest built-in city, without claiming a search', () => {
    expect(locatedNotice({ kind: 'nearest', km: 2155.6, city: { name: 'Sydney', country: 'AU' } })).toBe(
      'Showing Sydney, the nearest city with GymGO data (2,156\u00a0km away).',
    );
  });

  it('in a city it carries, says nothing unless the fix is rough', () => {
    expect(locatedNotice({ kind: 'here', fix: { approximate: false } })).toBeNull();
  });
});

describe('the search box', () => {
  it('asks for places the way people there name them', () => {
    expect(searchPrompt('US')).toBe('Search a city, ZIP code or gym');
    expect(searchPrompt('AU')).toBe('Search a suburb, city or gym');
    expect(searchPrompt('FR')).toBe('Search a town, city or gym');
    expect(searchPrompt(null)).toBe('Search a town, city or gym');
  });

  it('words a trip\'s place and a missed search the same way', () => {
    expect(tripPlaceWords('US')).toBe('A city or neighborhood');
    expect(tripPlaceWords('AU')).toBe('A city or suburb');
    expect(tripPlaceWords('DE')).toBe('A town or city');
    expect(placeWords('US')).toBe('a city or ZIP code');
    expect(placeWords('NZ')).toBe('a suburb or city');
  });
});

describe('when there are no gyms to show', () => {
  it('says the map is being read, could not be, or has nothing there', () => {
    expect(lookupLine('ready', 'Tokyo')).toBe('No GymGO data around Tokyo yet. Search this area to find gyms on OpenStreetMap.');
    expect(lookupLine('ready', YOUR_LOCATION)).toMatch(/^No GymGO data around you yet\./);
    expect(lookupLine('searching', 'Tokyo')).toBe('Searching OpenStreetMap for gyms around Tokyo…');
    expect(lookupLine('failed', 'Lima')).toMatch(/^Couldn’t load the map around Lima/);
    expect(lookupLine('none', 'Nuuk')).toMatch(/^No gyms mapped around Nuuk on OpenStreetMap yet/);
  });

  it('never blames the filters when nothing is in range, in the local unit', () => {
    expect(noGymsLine('Fitzroy', 5, 'AU')).toBe('No gyms mapped within 5\u00a0km of Fitzroy yet. Open the map to search further.');
    expect(noGymsLine('your location', 5 * 1.609344, 'US')).toBe('No gyms mapped within 5\u00a0mi of you yet. Open the map to search further.');
    expect(noGymsLine('this area', 5, 'GB')).toBe('No gyms mapped in this area on OpenStreetMap yet.');
  });

  it('says where a far-off gym is measured from, on its own page', () => {
    expect(gymDistanceLine(1.1, 'AU', 'Melbourne')).toBe('1.1\u00a0km');
    expect(gymDistanceLine(654, 'AU', 'Melbourne')).toBe('654\u00a0km from Melbourne');
    expect(gymDistanceLine(8153, 'JP', 'your location')).toBe('8,153\u00a0km from you');
    expect(gymDistanceLine(16672, 'US', 'New York')).toBe('10,360\u00a0mi from New York');
    expect(gymDistanceLine(3, 'AU', 'this area')).toBe('3.0\u00a0km');
    expect(gymDistanceLine(654, 'AU', 'this area')).toBeNull();
    // Under 50 metres the search is at the gym itself (picked from the search box): no "0 m".
    expect(gymDistanceLine(0, 'AU', 'Fitzy’s Gym')).toBeNull();
    expect(gymDistanceLine(0.04, 'US', 'your location')).toBeNull();
    expect(gymDistanceLine(0.05, 'AU', 'Melbourne')).toBe('50\u00a0m');
  });
});

describe('the clock you chose', () => {
  it('writes times as 19:00 with the 24-hour clock', async () => {
    const { setTwentyFourHour } = await import('@gymgo/domain');
    const { timeLabel } = await import('./copy');
    try {
      setTwentyFourHour(true);
      expect(timeLabel(19 * 60)).toBe('19:00');
      expect(timeLabel(6 * 60 + 5)).toBe('06:05');
    } finally {
      setTwentyFourHour(false);
    }
    expect(timeLabel(19 * 60)).toBe('7 pm');
  });
});
