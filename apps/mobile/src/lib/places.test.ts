import { isChainEvidence } from '@gymgo/osm';
import { describe, expect, it } from 'vitest';
import { haversineKm } from '@gymgo/domain';
import { CITIES, CITY_LIST, DEFAULT_PLACE, WORLD_CITIES, activeCities, localBudget, cityAt, cityNear, distanceLabel, geocodePlace, homePlace, moneyLabel, nearestCity, placeContext, radiusChoices, setDemoMode, setReaderCountry, suggestPlaces, suggestWorldCities, tracksPrices, whereaboutsAt, worldCitiesIn, worldCityNamed } from './places';
import { COUNTRIES } from './countries';
import { COUNTRY_CURRENCY } from '@gymgo/domain';
import { atPlace, atWorldCity, initialFilters, moveTo, runSearch } from './query';
import { fetchBuiltIn } from './builtInGyms';

/** Every gym built in, all parts of the world. */
const BUNDLED_GYMS = await fetchBuiltIn();

describe('places', () => {
  it('opens on Melbourne, where the real gyms are', () => {
    expect(DEFAULT_PLACE.name).toBe('Melbourne CBD');
    expect(initialFilters(new Date('2026-09-23T05:00:00Z')).timezone).toBe('Australia/Melbourne');
  });

  it('finds Melbourne suburbs by name or postcode, and real Sydney by its suburbs', () => {
    expect(geocodePlace('fitzroy').place?.city).toBe('melbourne');
    expect(geocodePlace('3056').place?.name).toBe('Brunswick');
    expect(geocodePlace('Surry Hills').place?.city).toBe('sydney');
    expect(CITIES.sydney.demo).toBe(false);
    expect(geocodePlace('Darwin')).toEqual({ place: null, outOfArea: true });
    expect(geocodePlace('Timbuktu')).toEqual({ place: null, outOfArea: true });
    expect(suggestPlaces('brun').map((place) => place.name)).toEqual(['Brunswick', 'Brunswick East', 'Brunswick West']);
  });

  it('knows which city a point is in, and when it is in neither', () => {
    expect(cityNear({ lat: -37.8, lng: 144.97 })?.id).toBe('melbourne');
    expect(cityNear({ lat: -33.88, lng: 151.2 })?.id).toBe('sydney');
    expect(cityNear({ lat: -12.46, lng: 130.84 })).toBeNull(); // Darwin
    expect(CITIES['sydney-demo'].demo).toBe(true);
    expect(CITIES.melbourne.demo).toBe(false);
  });

  it('shows only real gyms around Melbourne', () => {
    const asOf = new Date('2026-09-23T05:00:00Z');
    const melbourne = runSearch({ ...initialFilters(asOf), radiusKm: 10 }, { records: BUNDLED_GYMS }, asOf);
    expect(melbourne.results.length).toBeGreaterThan(15);
    expect(melbourne.results.every((result) => !result.record.location.isDemoData)).toBe(true);
  });

  it('keeps the invented demo apart from real Sydney: demo mode shows only the demo', () => {
    // Why the mode exists: the demo gyms sit among real Sydney ones.
    const demo = BUNDLED_GYMS.filter((record) => record.location.isDemoData);
    const realSydney = BUNDLED_GYMS.filter((record) => !record.location.isDemoData && record.location.address.state === 'NSW');
    expect(realSydney.length).toBeGreaterThan(20);
    expect(realSydney.some((real) => demo.some((fake) => haversineKm(real.location.position, fake.location.position) < 1))).toBe(true);

    // Off (the default): no demo city or suburb to be found.
    expect(activeCities().some((city) => city.demo)).toBe(false);
    expect(homePlace()).toBe(DEFAULT_PLACE);
    try {
      setDemoMode(true);
      expect(activeCities().map((city) => city.id)).toEqual(['sydney-demo']);
      expect(homePlace().city).toBe('sydney-demo');
      expect(geocodePlace('Surry Hills').place?.city).toBe('sydney-demo');
      expect(cityAt({ lat: -33.88, lng: 151.2 }).id).toBe('sydney-demo');
      // Nothing real is searchable in demo mode.
      expect(geocodePlace('Fitzroy')).toEqual({ place: null, outOfArea: true });
      expect(suggestPlaces('new york')).toEqual([]);
    } finally {
      setDemoMode(false);
    }
    expect(geocodePlace('Surry Hills').place?.city).toBe('sydney');
  });

  it('finds US cities by name or nickname', () => {
    expect(geocodePlace('New York').place?.city).toBe('new-york');
    expect(geocodePlace('nyc').place?.city).toBe('new-york');
    expect(geocodePlace('Philly').place?.city).toBe('philadelphia');
    expect(geocodePlace('DC').place?.city).toBe('washington-dc');
    expect(geocodePlace('san fran').place?.city).toBe('san-francisco');
    expect(suggestPlaces('chi')[0]?.city).toBe('chicago');
  });

  it('tells same-named neighborhoods apart by city', () => {
    expect(geocodePlace('Capitol Hill, Seattle').place?.city).toBe('seattle');
    expect(geocodePlace('capitol hill denver').place?.city).toBe('denver');
    // Without a city, the one where you're already searching wins.
    expect(geocodePlace('Chinatown', 'boston').place?.city).toBe('boston');
    expect(geocodePlace('Chinatown', 'washington-dc').place?.city).toBe('washington-dc');
    expect(suggestPlaces('capitol hill', 6, 'denver')[0]?.city).toBe('denver');
    // With no current city to prefer, your own country's places come first.
    expect(CITIES[suggestPlaces('kensington', 12)[0]!.city].country).toBe('AU');
    expect(CITIES[suggestPlaces('kensington', 12, undefined, 'US')[0]!.city].country).toBe('US');
  });

  it('knows seven more Australian cities from the map, on their own clocks', () => {
    expect(cityNear({ lat: -27.47, lng: 153.03 })?.id).toBe('brisbane');
    expect(cityNear({ lat: -31.95, lng: 115.86 })?.id).toBe('perth');
    expect(cityAt({ lat: -42.88, lng: 147.33 }).id).toBe('hobart');
    expect(CITIES.perth.timezone).toBe('Australia/Perth');
    expect(CITIES.adelaide.timezone).toBe('Australia/Adelaide');
    expect(CITIES['gold-coast'].timezone).toBe('Australia/Brisbane');
    expect(CITIES.brisbane).toMatchObject({ country: 'AU', mapOnly: true, demo: false, region: 'QLD' });
    // Suburbs from the map, with their city named since they have no postcode.
    const valley = geocodePlace('Fortitude Valley').place!;
    expect(valley.city).toBe('brisbane');
    expect(placeContext(valley)).toBe('Brisbane, QLD');
    expect(geocodePlace('Subiaco').place?.city).toBe('perth');
    expect(geocodePlace('Brissy').place?.city).toBe('brisbane');
    // A real Paddington (Sydney's or Brisbane's), never the demo's while demo mode is off.
    expect(['sydney', 'brisbane']).toContain(geocodePlace('Paddington').place?.city);
    // Suburbs across each city's whole area, not just near its centre.
    expect(geocodePlace('Burwood East').place?.city).toBe('melbourne');
    expect(geocodePlace('Castle Hill').place?.city).toBe('sydney');
    // Melbourne still first, the demo still last.
    expect(CITY_LIST[0]!.id).toBe('melbourne');
    expect(CITY_LIST.at(-1)!.id).toBe('sydney-demo');
  });

  it('knows the US cities, their clocks, and how far out they reach', () => {
    expect(cityNear({ lat: 40.73, lng: -73.99 })?.id).toBe('new-york');
    expect(cityNear({ lat: 34.05, lng: -118.25 })?.id).toBe('los-angeles');
    expect(CITIES['new-york'].timezone).toBe('America/New_York');
    expect(CITIES.chicago.timezone).toBe('America/Chicago');
    expect(CITIES.denver.timezone).toBe('America/Denver');
    expect(CITIES.seattle.timezone).toBe('America/Los_Angeles');
    expect(CITIES['new-york'].mapOnly).toBe(true);
    // Toronto isn't covered; the nearest city that is, is Cleveland (~300 km).
    expect(cityNear({ lat: 43.65, lng: -79.38 })).toBeNull();
    expect(nearestCity({ lat: 43.65, lng: -79.38 }).city.id).toBe('cleveland');
    // The 25 added cities keep their own clocks: Phoenix has no daylight saving, Honolulu its own zone.
    expect(CITIES.phoenix.timezone).toBe('America/Phoenix');
    expect(CITIES.honolulu.timezone).toBe('Pacific/Honolulu');
    expect(geocodePlace('NOLA').place?.city).toBe('new-orleans');
    expect(geocodePlace('st louis').place?.city).toBe('st-louis');
  });

  it('finds the cities in a US state, by name or postal code', () => {
    const texas = suggestPlaces('Texas', 10).map((place) => place.city);
    expect(texas).toEqual(expect.arrayContaining(['houston', 'austin', 'dallas', 'san-antonio']));
    expect(geocodePlace('tx').place?.city).toBe('houston');
    expect(geocodePlace('Ohio').place?.city).toBe('columbus');
    expect(suggestPlaces('calif', 10).map((place) => place.city)).toEqual(expect.arrayContaining(['los-angeles', 'san-francisco', 'san-diego']));
    // A city's own name still wins: New York is the city, Washington is DC.
    expect(geocodePlace('New York').place?.city).toBe('new-york');
    expect(geocodePlace('Washington').place?.city).toBe('washington-dc');
    // Townsville isn't covered; the nearest city that is, is Brisbane, never the Sydney demo.
    expect(cityNear({ lat: -19.26, lng: 146.82 })).toBeNull();
    expect(nearestCity({ lat: -19.26, lng: 146.82 }).city.id).toBe('brisbane');
    expect(cityAt({ lat: 47.61, lng: -122.33 }).id).toBe('seattle');
  });

  it('speaks miles and dollars in the US, kilometres and A$ in Australia', () => {
    expect(distanceLabel(0.35, 'AU')).toBe('350\u00a0m');
    expect(distanceLabel(2.44, 'AU')).toBe('2.4\u00a0km');
    expect(distanceLabel(1.609344, 'US')).toBe('1.0\u00a0mi');
    expect(distanceLabel(40, 'US')).toBe('25\u00a0mi');
    expect(distanceLabel(38.4, 'AU')).toBe('38\u00a0km');
    expect(distanceLabel(2155.6, 'AU')).toBe('2,156\u00a0km');
    expect(distanceLabel(4000, 'US')).toBe('2,485\u00a0mi');
    expect(moneyLabel(2500, 'AU')).toBe('A$25');
    expect(moneyLabel(2500, 'US')).toBe('$25');
    expect(moneyLabel(1250, 'US')).toBe('$12.50');
    expect(radiusChoices('US').map((choice) => choice.label)).toEqual(['1 mi', '2 mi', '3 mi', '5 mi', '10 mi']);
  });

  it('gives distances in your units once you have a country, whichever country the gym is in', () => {
    try {
      setReaderCountry('AU');
      expect(distanceLabel(16_675, 'US')).toBe('16,675\u00a0km');
      expect(distanceLabel(0.35, 'US')).toBe('350\u00a0m');
      expect(radiusChoices('US').map((choice) => choice.label)).toEqual(['2 km', '5 km', '10 km', '20 km']);
      // Money stays the gym's: that's what it charges.
      expect(moneyLabel(2500, 'US')).toBe('$25');
      setReaderCountry('US');
      expect(distanceLabel(0.885, 'AU')).toBe('0.5\u00a0mi');
      expect(radiusChoices('AU').map((choice) => choice.label)).toEqual(['1 mi', '2 mi', '3 mi', '5 mi', '10 mi']);
    } finally {
      setReaderCountry(null);
    }
    expect(distanceLabel(1.609344, 'US')).toBe('1.0\u00a0mi');
  });

  it('speaks miles in the UK and kilometres in the rest of the world, and keeps prices in A$, US$, €, £ and CHF', () => {
    expect(distanceLabel(1.609344, 'GB')).toBe('1.0\u00a0mi');
    expect(distanceLabel(2.44, 'DE')).toBe('2.4\u00a0km');
    expect(distanceLabel(2.44, 'JP')).toBe('2.4\u00a0km');
    expect(radiusChoices('FR').map((choice) => choice.label)).toEqual(['2 km', '5 km', '10 km', '20 km']);
    expect(['AU', 'US', 'GB', 'FR', 'CH', 'JP', 'SE', 'IN'].map(tracksPrices)).toEqual([true, true, true, true, true, true, true, true]);
    // Not where the exchange rate is too unsettled to check a price against.
    expect(['IR', 'LB', 'VE'].map(tracksPrices)).toEqual([false, false, false]);
    expect([moneyLabel(3000, 'FR'), moneyLabel(3000, 'GB'), moneyLabel(3000, 'CH')]).toEqual(['€30', '£30', 'CHF 30']);
    // Budgets in each country's own sizes: 25 is A$25, but ¥2,500 and ₩25,000.
    expect([localBudget(2500, 'AU'), localBudget(2500, 'JP'), localBudget(2500, 'KR')]).toEqual([2500, 250_000, 2_500_000]);
    expect(moneyLabel(localBudget(2500, 'JP'), 'JP')).toBe('¥2,500');
  });

  it('knows fifteen European cities, by English and local names, accents or not', () => {
    expect(geocodePlace('London').place?.city).toBe('london');
    for (const [typed, city] of [['Zürich', 'zurich'], ['zurich', 'zurich'], ['München', 'munich'], ['muenchen', 'munich'], ['Wien', 'vienna'], ['Lisboa', 'lisbon'], ['kobenhavn', 'copenhagen']] as const) {
      expect(geocodePlace(typed).place?.city).toBe(city);
    }
    expect(cityAt({ lat: 48.86, lng: 2.35 }).id).toBe('paris');
    expect(CITIES.london).toMatchObject({ country: 'GB', region: 'UK', timezone: 'Europe/London', mapOnly: true, demo: false });
    expect(CITIES.munich.timezone).toBe('Europe/Berlin');
  });

  it('shows London’s gyms in miles and Berlin’s in kilometres, with nothing priced by the map', () => {
    const asOf = new Date('2026-09-24T14:00:00Z');
    for (const [name, unit] of [['London', 'mi'], ['Berlin', 'km']] as const) {
      const filters = moveTo(initialFilters(asOf), atPlace(geocodePlace(name).place!), asOf);
      expect(tracksPrices(filters.countryCode)).toBe(true);
      const outcome = runSearch({ ...filters, radiusKm: 3 }, { records: BUNDLED_GYMS }, asOf);
      expect(outcome.results.length).toBeGreaterThan(10);
      const first = outcome.results[0]!;
      expect(distanceLabel(first.distanceKm!, first.record.location.address.countryCode)).toMatch(new RegExp(`${unit}$|\\d\\u00a0m$`));
      // Nothing priced by the map: only what a gym's franchise publishes for every club.
      for (const result of outcome.results) for (const offer of result.record.offers) expect(offer.provenance.sources.every(isChainEvidence)).toBe(true);
    }
  });

  it('shows real, map-only gyms in New York, on New York time, with nothing invented', () => {
    const asOf = new Date('2026-09-24T14:00:00Z');
    const filters = moveTo(initialFilters(asOf), atPlace(geocodePlace('New York').place!), asOf);
    expect(filters.timezone).toBe('America/New_York');
    const outcome = runSearch({ ...filters, radiusKm: 5 }, { records: BUNDLED_GYMS }, asOf);
    expect(outcome.results.length).toBeGreaterThan(20);
    for (const result of outcome.results) {
      expect(result.record.location.isDemoData).toBe(false);
      expect(result.record.location.address.countryCode).toBe('US');
      for (const offer of result.record.offers) expect(offer.provenance.sources.every(isChainEvidence)).toBe(true);
      // No guest hours or visit price: never a sure thing.
      expect(result.tier).not.toBe('confirmed');
    }
  });
});

describe('every country\u2019s cities', () => {
  it('lists a country\u2019s biggest cities, biggest first, leaving out the ones GymGO carries', () => {
    const japan = worldCitiesIn('JP').map((city) => city.name);
    expect(japan[0]).toBe('Tokyo');
    expect(japan).toEqual(expect.arrayContaining(['Osaka', 'Kyoto', 'Sapporo']));
    // London and New York have their own gyms built in; Manchester doesn't.
    expect(worldCitiesIn('GB').map((city) => city.name)).not.toContain('London');
    expect(worldCitiesIn('GB').map((city) => city.name)).toContain('Manchester');
    expect(worldCitiesIn('US').map((city) => city.name)).not.toContain('New York City');
  });

  it('suggests them as you type, your own country\u2019s first', () => {
    expect(suggestWorldCities('osa')[0]?.name).toBe('Osaka');
    expect(suggestWorldCities('Hamilton', 4, 'NZ')[0]?.country).toBe('NZ');
    expect(suggestWorldCities('Hamilton', 4, 'CA')[0]?.country).toBe('CA');
    expect(suggestWorldCities('s')).toEqual([]);
    expect(worldCityNamed('toronto')?.country).toBe('CA');
    expect(worldCityNamed('toron')).toBeNull();
    expect(worldCityNamed('sao paulo')?.name).toBe('São Paulo');
  });

  it('knows the money of every country you can choose (or knows it keeps none there)', () => {
    for (const country of COUNTRIES) expect(COUNTRY_CURRENCY[country.code], country.name).not.toBeUndefined();
  });

  it('keeps every city in a country you can choose, on a real clock', () => {
    const codes = new Set(COUNTRIES.map((country) => country.code));
    for (const city of WORLD_CITIES) {
      expect(codes.has(city.country), city.name).toBe(true);
      expect(() => new Intl.DateTimeFormat('en', { timeZone: city.timezone }), city.name).not.toThrow();
    }
    const osaka = atWorldCity(worldCityNamed('Osaka')!);
    expect(osaka).toMatchObject({ placeName: 'Osaka', timezone: 'Asia/Tokyo', countryCode: 'JP' });
  });

  it('stays out of demo mode, which has only the invented gyms', () => {
    setDemoMode(true);
    try {
      expect(worldCitiesIn('JP')).toEqual([]);
      expect(suggestWorldCities('osaka')).toEqual([]);
    } finally {
      setDemoMode(false);
    }
  });
});

describe('whereaboutsAt', () => {
  // Kehl, Germany: across the Rhine from Strasbourg, far closer to it than to any big German city.
  const KEHL = { lat: 48.5717, lng: 7.8156 };

  it('takes the country from the nearest big city on the phone’s own clock, so a border city nearby doesn’t count', () => {
    expect(whereaboutsAt(KEHL, 'DE', 'Europe/Berlin')).toEqual({ countryCode: 'DE', timezone: 'Europe/Berlin' });
    expect(whereaboutsAt(KEHL, 'AU', 'Europe/Berlin')).toEqual({ countryCode: 'DE', timezone: 'Europe/Berlin' });
    expect(whereaboutsAt({ lat: 35.0116, lng: 135.7681 }, 'AU', 'Asia/Tokyo')).toEqual({ countryCode: 'JP', timezone: 'Asia/Tokyo' });
  });

  it('with no big city on that clock, keeps your own country on the phone’s clock', () => {
    // Uluru: no listed city runs on Darwin's clock.
    expect(whereaboutsAt({ lat: -25.3444, lng: 131.0369 }, 'AU', 'Australia/Darwin')).toEqual({ countryCode: 'AU', timezone: 'Australia/Darwin' });
  });

  it('without the phone’s clock, uses a big city within 150 km, else your own country and no clock', () => {
    expect(whereaboutsAt(KEHL, 'AU', null)).toEqual({ countryCode: 'FR', timezone: 'Europe/Paris' });
    expect(whereaboutsAt({ lat: 0, lng: -160 }, 'AU', null)).toEqual({ countryCode: 'AU', timezone: null });
  });
});
