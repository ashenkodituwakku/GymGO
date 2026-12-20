import { describe, expect, it } from 'vitest';
import { bestWeekStreak, goalStreak, groupSets, logToCsv, matchesWorkout, milestones, muscleBalance, muscleBalanceWithBefore, ordinal, totalsLine, totalsOf, weeklyMuscleSets, workoutNumber, recordsByWorkout, recordsEver, sessionsOnDay, trainingCalendar, weekAfter, weekRange, weekRecap, workoutShareText } from './insights';
import type { Collection, CollectedGym } from '@gymgo/domain';
import type { LoggedExercise, TrainingSession } from './training';

let next = 0;
const session = (finishedAt: string, exercises: LoggedExercise[] = [{ exerciseId: 'back-squat', sets: [{ weight: 60, reps: 8 }] }]): TrainingSession => ({
  id: `s${(next += 1)}`,
  name: 'Legs',
  unit: 'kg',
  startedAt: finishedAt,
  finishedAt,
  workoutId: null,
  gymId: null,
  exercises,
});

// Wednesday 15 May 2024, noon local time.
const NOW = new Date(2024, 4, 15, 12);
const at = (month: number, day: number, hour = 18) => new Date(2024, month, day, hour).toISOString();

describe('trainingCalendar', () => {
  it('lays out the last weeks Monday first, with this week last and its later days marked future', () => {
    const weeks = trainingCalendar([session(at(4, 13)), session(at(4, 13, 7)), session(at(4, 6))], 3, NOW);
    expect(weeks).toHaveLength(3);
    const thisWeek = weeks[2]!;
    expect(new Date(thisWeek.start).getDay()).toBe(1);
    expect(new Date(thisWeek.start).getDate()).toBe(13);
    expect(thisWeek.days[0]!.sessions).toBe(2);
    expect(thisWeek.sessions).toBe(2);
    expect(thisWeek.days[2]!.future).toBe(false); // today
    expect(thisWeek.days[3]!.future).toBe(true);
    expect(weeks[1]!.days[0]!.sessions).toBe(1);
    expect(weeks[0]!.sessions).toBe(0);
  });
});

describe('sessionsOnDay', () => {
  it('finds the workouts on a calendar day, earliest first, and none on a rest day', () => {
    const evening = session(at(4, 13, 19));
    const morning = session(at(4, 13, 7));
    const log = [evening, morning, session(at(4, 14))];
    const monday = trainingCalendar(log, 1, NOW)[0]!.days[0]!;
    expect(sessionsOnDay(log, monday.date).map((item) => item.id)).toEqual([morning.id, evening.id]);
    expect(sessionsOnDay(log, trainingCalendar(log, 1, NOW)[0]!.days[2]!.date)).toEqual([]);
  });
});

describe('streaks', () => {
  it('counts weeks in a row that met the goal, not waiting on this week until it is met', () => {
    const log = [session(at(4, 13)), session(at(4, 6)), session(at(4, 8)), session(at(3, 29)), session(at(4, 1))];
    // This week has 1 of 2 so far; the two weeks before met 2.
    expect(goalStreak(log, 2, NOW)).toBe(2);
    expect(goalStreak(log, 1, NOW)).toBe(3);
    expect(goalStreak(log, 3, NOW)).toBe(0);
  });

  it('finds the longest run of weeks ever trained, across a gap', () => {
    const log = [at(0, 2), at(0, 9), at(0, 16), at(1, 20), at(1, 27)].map((iso) => session(iso));
    expect(bestWeekStreak(log)).toBe(3);
    expect(bestWeekStreak([])).toBe(0);
  });
});

describe('milestones', () => {
  it('counts records the way the finish screen does: the first time sets a baseline', () => {
    const squat = (weight: number): LoggedExercise[] => [{ exerciseId: 'back-squat', sets: [{ weight, reps: 5 }] }];
    const log = [session(at(4, 1), squat(60)), session(at(4, 3), squat(70)), session(at(4, 5), squat(65)), session(at(4, 7), squat(75))];
    expect(recordsEver(log)).toBe(2);
  });

  it('counts the records each wanted workout broke, and only those', () => {
    const squat = (weight: number): LoggedExercise[] => [{ exerciseId: 'back-squat', sets: [{ weight, reps: 5 }] }];
    const log = [session(at(4, 1), squat(60)), session(at(4, 3), squat(70)), session(at(4, 5), squat(65)), session(at(4, 7), squat(75))];
    const counts = recordsByWorkout([...log].reverse(), new Set([log[0]!.id, log[1]!.id, log[2]!.id]));
    expect(counts.get(log[0]!.id)).toBeUndefined();
    expect(counts.get(log[1]!.id)).toBeGreaterThan(0);
    expect(counts.get(log[2]!.id)).toBeUndefined();
    expect(counts.has(log[3]!.id)).toBe(false);
  });

  it('reports each ladder with what is reached and what is next', () => {
    const log = Array.from({ length: 12 }, (_, index) => session(at(4, 1 + index)));
    const byKind = Object.fromEntries(milestones(log).map((ladder) => [ladder.kind, ladder]));
    expect(byKind.workouts!.reached).toEqual([1, 10]);
    expect(byKind.workouts!.next).toBe(25);
    expect(byKind.workouts!.label).toBe('12 workouts');
    expect(byKind.sets!.have).toBe(12);
    expect(byKind.sets!.reached).toEqual([]);
    expect(byKind.streak!.have).toBe(2);
    expect(byKind.streak!.label).toBe('Longest run: 2 weeks');
  });

  it('says "1 workout", not "1 workouts"', () => {
    expect(milestones([session(at(4, 1))])[0]!.label).toBe('1 workout');
  });
});

describe('muscleBalance', () => {
  it('counts a set for main muscles and half for helpers, over the window only', () => {
    const recent = session(at(4, 14), [
      { exerciseId: 'back-squat', sets: [{ weight: 60, reps: 8 }, { weight: 60, reps: 8 }] },
      { exerciseId: 'my-own-thing', sets: [{ weight: 10, reps: 10 }] },
    ]);
    const old = session(at(2, 1));
    const balance = muscleBalance([recent, old], 28, NOW);
    expect(balance.sessions).toBe(1);
    expect(balance.unknownSets).toBe(1);
    const quads = balance.muscles.find((item) => item.muscle === 'quadriceps')!;
    expect(quads.sets).toBe(2);
    expect(balance.muscles[0]!.sets).toBeGreaterThanOrEqual(balance.muscles[1]!.sets);
    expect(balance.muscles.find((item) => item.muscle === 'biceps')!.sets).toBe(0);
  });
});

describe('muscle balance over a span, against the span before', () => {
  it('splits the two spans at the day, each counting its own sessions', () => {
    // The last 4 weeks run from 18 April to 15 May; the 4 before from 21 March to 17 April.
    const sets = (count: number) => [{ exerciseId: 'back-squat', sets: Array.from({ length: count }, () => ({ weight: 60, reps: 8 })) }];
    const log = [session(at(4, 14), sets(3)), session(at(3, 18, 6), sets(1)), session(at(3, 17, 22), sets(2)), session(at(2, 21, 6), sets(4)), session(at(2, 20), sets(5))];
    const { now, before } = muscleBalanceWithBefore(log, 28, NOW);
    expect(now.sessions).toBe(2);
    expect(before.sessions).toBe(2);
    expect(now.muscles.find((item) => item.muscle === 'quadriceps')!.sets).toBe(4);
    expect(before.muscles.find((item) => item.muscle === 'quadriceps')!.sets).toBe(6);
  });

  it('leaves out a session finished after the span', () => {
    expect(muscleBalance([session(at(4, 16))], 28, NOW).sessions).toBe(0);
  });
});

describe('groupSets', () => {
  it('adds the muscles up into six groups, in order', () => {
    const groups = groupSets(muscleBalance([session(at(4, 14), [{ exerciseId: 'back-squat', sets: [{ weight: 60, reps: 8 }, { weight: 60, reps: 8 }] }])], 28, NOW));
    expect(groups.map((group) => group.label)).toEqual(['Chest', 'Shoulders', 'Arms', 'Core', 'Legs', 'Back']);
    // A back squat: quads and glutes a set each, hamstrings and adductors a half each; the lower back a half.
    expect(groups.find((group) => group.id === 'legs')!.sets).toBe(6);
    expect(groups.find((group) => group.id === 'back')!.sets).toBe(1);
    expect(groups.find((group) => group.id === 'chest')!.sets).toBe(0);
  });
});

describe('weeklyMuscleSets', () => {
  it('gives one muscle’s sets in each of the last weeks, this week last, helpers at a half', () => {
    const log = [
      session(at(4, 13), [{ exerciseId: 'back-squat', sets: [{ weight: 60, reps: 8 }, { weight: 60, reps: 8 }] }]),
      session(at(4, 7), [{ exerciseId: 'back-squat', sets: [{ weight: 60, reps: 8 }] }]),
      session(at(0, 2)),
    ];
    const weeks = weeklyMuscleSets(log, 'quadriceps', 3, NOW);
    expect(weeks.map((week) => week.sets)).toEqual([0, 1, 2]);
    expect(new Date(weeks[2]!.start).getDate()).toBe(13);
    expect(new Date(weeks[0]!.start).getDate()).toBe(29);
    expect(weeklyMuscleSets(log, 'hamstring', 3, NOW).map((week) => week.sets)).toEqual([0, 0.5, 1]);
  });
});

describe('which workout, and a span’s totals', () => {
  it('says 1st, 2nd, 3rd and the teens right', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 101, 111, 1000].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '101st', '111th', '1,000th']);
  });

  it('counts the workouts finished up to this one, whether or not the log holds it yet', () => {
    const first = session(at(4, 1));
    const second = session(at(4, 3));
    const later = session(at(4, 9));
    const now = session(at(4, 5));
    expect(workoutNumber([first, second, later], now)).toBe(3);
    expect(workoutNumber([first, second, later, now], now)).toBe(3);
    expect(workoutNumber([], now)).toBe(1);
  });

  it('adds up time, sets and weight, leaving the weight out when nothing was lifted', () => {
    const one = { ...session(at(4, 1, 19), [{ exerciseId: 'back-squat', sets: [{ weight: 100, reps: 5 }, { weight: 100, reps: 5 }] }]), startedAt: new Date(2024, 4, 1, 18).toISOString() };
    const two = { ...session(at(4, 2, 18), [{ exerciseId: 'plank', sets: [{ weight: null, reps: 0, seconds: 60 }] }]), startedAt: new Date(2024, 4, 2, 17, 20).toISOString() };
    const totals = totalsOf([one, two]);
    expect(totals).toMatchObject({ workouts: 2, sets: 3, kg: 1000 });
    expect(totalsLine(totals, 'kg')).toBe('1 h 40 min · 3 sets · 1,000 kg');
    expect(totalsLine(totalsOf([two]), 'kg')).toBe('40 min · 1 set');
  });
});

describe('matchesWorkout', () => {
  it('finds a workout by its name, gym, note or exercises, every word typed', () => {
    const legs = { ...session(at(4, 1), [{ exerciseId: 'back-squat', sets: [{ weight: 60, reps: 8 }] }]), gymName: 'Café Gym', note: 'Left knee sore' };
    expect(matchesWorkout(legs, 'legs')).toBe(true);
    expect(matchesWorkout(legs, 'cafe')).toBe(true);
    expect(matchesWorkout(legs, 'KNEE')).toBe(true);
    expect(matchesWorkout(legs, 'squat knee')).toBe(true);
    expect(matchesWorkout(legs, 'squat bench')).toBe(false);
    expect(matchesWorkout(legs, '   ')).toBe(true);
  });
});

describe('workoutShareText', () => {
  it('says what, how long and how much, the records, then each exercise, and nothing about where', () => {
    const done = { ...session(at(4, 14, 19), [
      { exerciseId: 'back-squat', sets: [{ weight: 100, reps: 5 }, { weight: 100, reps: 5 }] },
      { exerciseId: 'my-own-thing', sets: [{ weight: null, reps: 12 }] },
    ]), startedAt: new Date(2024, 4, 14, 18, 10).toISOString(), gymId: 'dohertys-gym-city' };
    const text = workoutShareText(done, [{ exerciseId: 'back-squat', kind: 'heaviest' }]);
    expect(text.split('\n')[0]).toBe('Legs · 50 min · 3 sets · 1,000 kg lifted');
    expect(text).toContain('New record: Barbell back squat (heaviest yet)');
    expect(text).toContain('Barbell back squat: 100');
    expect(text).toContain('My own thing: 12 reps');
    expect(text).not.toContain('doherty');
    expect(text.endsWith('Logged with GymGO')).toBe(true);
  });
});

describe('logToCsv', () => {
  it('writes a row a set, oldest first, blank weight for body weight, quoting what needs it', () => {
    const later = session(at(4, 14, 19), [
      { exerciseId: 'push-up', sets: [{ weight: null, reps: 12, kind: 'failure' }] },
      { exerciseId: 'plank', sets: [{ weight: null, reps: 0, seconds: 75 }] },
      { exerciseId: 'farmer-carry', sets: [{ weight: 24, reps: 0, metres: 40 }] },
    ]);
    const earlier = {
      ...session(at(4, 10, 7), [{ exerciseId: 'back-squat', sets: [{ weight: 60, reps: 5, kind: 'warmup' }, { weight: 100, reps: 5, rpe: 8 }, { weight: 102.5, reps: 3, rpe: 9.5 }] }]),
      name: 'Legs, heavy',
      note: 'Knee "fine"',
    };
    const lines = logToCsv([later, earlier]).trim().split('\n');
    expect(lines[0]).toBe('date,time,workout,exercise,set,weight,unit,reps,type,rpe,note,seconds,metres');
    // The workout's note on each of its rows, quoted where it needs it; each set's type, and its RPE when given.
    expect(lines[1]).toBe('2024-05-10,07:00,"Legs, heavy",Barbell back squat,1,60,kg,5,warm-up,,"Knee ""fine""",,');
    expect(lines[2]).toBe('2024-05-10,07:00,"Legs, heavy",Barbell back squat,2,100,kg,5,normal,8,"Knee ""fine""",,');
    expect(lines[3]).toBe('2024-05-10,07:00,"Legs, heavy",Barbell back squat,3,102.5,kg,3,normal,9.5,"Knee ""fine""",,');
    expect(lines[4]).toBe('2024-05-14,19:00,Legs,Push-up,1,,,12,failure,,,,');
    // A plank's seconds and a carry's metres, in the last two columns.
    expect(lines[5]).toBe('2024-05-14,19:00,Legs,Plank,1,,,0,normal,,,75,');
    expect(lines[6]).toBe("2024-05-14,19:00,Legs,Farmer's carry,1,24,kg,0,normal,,,,40");
  });
});

describe('weekRecap', () => {
  const gym = (id: string, days: string[], seed = id): CollectedGym => ({
    id, name: id, suburb: 'Carlton', city: 'Melbourne', countryCode: 'AU', brand: null, days, firstAt: `${days[0]}T08:00:00Z`, lastAt: `${days.at(-1)}T08:00:00Z`, seed,
  });

  it('adds up this week: workouts, sets, kilos, records, gyms (and which were new) and the best card', () => {
    const sessions = [
      session(at(4, 6), [{ exerciseId: 'back-squat', sets: [{ weight: 60, reps: 8 }] }]), // last week
      session(at(4, 13), [{ exerciseId: 'back-squat', sets: [{ weight: 70, reps: 8 }, { weight: 70, reps: 8 }] }]), // Monday: a record
      session(at(4, 14), [{ exerciseId: 'back-squat', sets: [{ weight: 60, reps: 8 }] }]),
    ];
    const collection: Collection = {
      a: gym('a', ['2024-05-01', '2024-05-14']), // collected before, visited again this week
      b: gym('b', ['2024-05-13']), // new this week
      c: gym('c', ['2024-05-02']), // not this week
    };
    const recap = weekRecap(sessions, collection, NOW)!;
    expect(recap.which).toBe('this');
    expect(recap.start).toBe(new Date(2024, 4, 13).getTime());
    expect(recap.workouts).toBe(2);
    expect(recap.sets).toBe(3);
    expect(recap.volumeKg).toBe(70 * 8 * 2 + 60 * 8);
    expect(recap.records).toBeGreaterThan(0);
    expect(recap.gymsVisited).toBe(2);
    expect(recap.newGyms).toBe(1);
    expect(['a', 'b']).toContain(recap.bestCard!.id);
    expect(recap.streakWeeks).toBe(2);
  });

  it('shows last week on a Monday morning before anything happens, and nothing when both are empty', () => {
    const monday = new Date(2024, 4, 20, 7);
    const last = weekRecap([session(at(4, 15))], {}, monday)!;
    expect(last.which).toBe('last');
    expect(last.workouts).toBe(1);
    expect(weekRecap([session(at(3, 1))], {}, monday)).toBeNull();
  });

  it('writes the week as a short range', () => {
    expect(weekRange(new Date(2024, 4, 13).getTime())).toBe('13–19 May');
    expect(weekRange(new Date(2024, 3, 29).getTime())).toBe('29 Apr – 5 May');
  });
});

describe('weekAfter', () => {
  // NOW is Wednesday 15 May; that week's Monday is the 13th, and the week before ran from the 6th.
  const lastWeek = [session(at(4, 6)), session(at(4, 8)), session(at(4, 10))];

  it('says when this workout is the one that meets the goal, with the streak it continues', () => {
    const monday = session(at(4, 13));
    const today = session(at(4, 15, 9));
    expect(weekAfter([...lastWeek, monday], today, 2, NOW)).toEqual({ done: 2, goal: 2, justMet: true, streak: 2 });
  });

  it('counts the workout just finished once, whether or not the log has it yet', () => {
    const today = session(at(4, 15, 9));
    expect(weekAfter([...lastWeek, today], today, 3, NOW).done).toBe(1);
    expect(weekAfter(lastWeek, today, 3, NOW).done).toBe(1);
  });

  it('isn’t a new moment once the goal was met earlier in the week', () => {
    const week = [session(at(4, 13)), session(at(4, 14))];
    const today = session(at(4, 15, 9));
    expect(weekAfter(week, today, 2, NOW)).toMatchObject({ done: 3, justMet: false });
  });

  it('counts down to the goal before it’s met', () => {
    const today = session(at(4, 15, 9));
    expect(weekAfter([], today, 3, NOW)).toEqual({ done: 1, goal: 3, justMet: false, streak: 0 });
  });
});
