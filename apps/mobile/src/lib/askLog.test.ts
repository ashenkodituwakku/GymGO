import { describe, expect, it } from 'vitest';
import { askLog } from './askLog';
import type { LoggedSet, TrainingSession } from './training';

const now = new Date(2026, 11, 25, 12); // a Friday
const set = (weight: number | null, reps: number, extra: Partial<LoggedSet> = {}) => ({ weight, reps, ...extra }) as LoggedSet;
const on = (month: number, day: number, name: string, exercises: Array<[string, LoggedSet[]]>, minutes = 60, year = 2026): TrainingSession => {
  const started = new Date(year, month - 1, day, 8);
  return {
    id: `${year}-${month}-${day}`,
    name,
    unit: 'kg',
    startedAt: started.toISOString(),
    finishedAt: new Date(started.getTime() + minutes * 60_000).toISOString(),
    workoutId: null,
    gymId: null,
    exercises: exercises.map(([exerciseId, sets]) => ({ exerciseId, sets })),
  } as TrainingSession;
};
const log = [
  on(12, 24, 'Legs day', [
    ['back-squat', [set(60, 5, { kind: 'warmup' }), set(110, 5), set(110, 5)]],
    ['plank', [set(null, 0, { seconds: 95 })]],
  ]),
  on(
    12,
    21,
    'Push day',
    [
      ['bench-press', [set(85, 5), set(85, 4)]],
      ['push-up', [set(null, 20)]],
    ],
    50,
  ),
  on(12, 16, 'Pull day', [
    ['deadlift', [set(140, 5)]],
    ['pull-up', [set(null, 9), set(10, 5)]],
  ]),
  on(12, 14, 'Push day', [['bench-press', [set(82.5, 6)]]], 40),
  on(11, 10, 'Push day', [['bench-press', [set(80, 8), set(80, 8), set(80, 7)]]], 45),
  on(10, 20, 'Legs day', [
    ['back-squat', [set(100, 5)]],
    ['leg-press', [set(180, 10)]],
  ]),
  on(10, 6, 'Push day', [['bench-press', [set(90, 1), set(75, 8)]]]),
  on(5, 2, 'Pull day', [['deadlift', [set(120, 5)]]], 60, 2025),
];
const say = (text: string) => {
  const answer = askLog(text, log, 'kg', now);
  return answer ? `${answer.title} | ${answer.detail}`.replace(/\u00a0/g, ' ') : null;
};

describe('questions about your log', () => {
  it.each([
    ['best bench', '90 kg × 1 | Barbell bench press · Tue, Oct 6'],
    ['heaviest bench this month', '85 kg × 5 | Barbell bench press this month · Monday, Dec 21 · about 99 kg for one rep'],
    ['bench pr in november', '80 kg × 8 | Barbell bench press in November · Tue, Nov 10 · about 101 kg for one rep'],
    ['what’s my deadlift record?', '140 kg × 5 | Deadlift · Wed, Dec 16 · about 163 kg for one rep'],
    ['best deadlift in 2025', '120 kg × 5 | Deadlift in 2025 · Fri, May 2, 2025 · about 140 kg for one rep'],
    ['longest plank', '1:35 | Plank · Yesterday'],
    ['most push ups', null],
    ['best push up', '20 reps | Push-up · the most in one set'],
    ['heaviest squat in september', 'No barbell back squat logged in September | From your log'],
    ['when did I last squat', 'Yesterday | Barbell back squat · 110 kg × 5, 5'],
    ['when did i last bench press?', 'Monday, Dec 21, 4 days ago | Barbell bench press · 85 kg × 5, 4'],
    ['last time I trained back', 'Wed, Dec 16, 9 days ago | Pull day · Deadlift, Pull-up'],
    ['last leg day', 'Yesterday | Legs day · 2 exercises'],
    ['last push day', 'Monday, Dec 21, 4 days ago | Push day · 2 exercises'],
    ['how many workouts this month', '4 workouts | Workouts this month'],
    ['workouts last month', '1 workout | Workouts last month · 2 workouts the month before'],
    ['how many workouts in october', '2 workouts | Workouts in October · 0 workouts the month before'],
    ['chest sets last week', '1 set | Chest last week · as the main muscle · 0 sets the week before'],
    ['how many sets of bench this month', '3 sets | Barbell bench press this month'],
    ['squat reps this year', '15 reps | Barbell back squat this year'],
    ['how many times did I squat this year', '2 times | Barbell back squat this year'],
    ['how often did i train legs this month', '2 times | Legs this month'],
    ['volume last month', '1,840 kg | Lifted last month · 2,990 kg the month before'],
    ['how much did I bench in november', '1,840 kg | Barbell bench press in November · 690 kg the month before'],
    ['time trained last month', '45 min | Time trained last month · 2 h the month before'],
    ['average workout this month', '53 min | Average workout this month · over 4 workouts'],
    ['workouts in the last 30 days', '4 workouts | Workouts in the last 30 days · 1 workout the 30 days before'],
    ['sets since december', '10 sets | Sets since December'],
  ])('%s', (text, expected) => expect(say(text)).toBe(expected));

  it('leaves what it doesn’t follow to the search', () => {
    for (const text of [
      '',
      'bench',
      'best gym',
      'best gyms in fitzroy',
      'how many gyms',
      'last orders',
      'legs',
      'when is the gym open',
      'how many zumba classes',
      'best protein',
      'records',
      'sets',
      'how much is a day pass',
      'fitness first',
      'october',
      'last month',
      'best bench at doherty',
      'how long is the queue',
    ])
      expect([text, say(text)]).toEqual([text, null]);
  });

  it('gives weights in your unit, whatever they were logged in', () => {
    expect(askLog('best deadlift', log, 'lb', now)!.title.replace(/\u00a0/g, ' ')).toBe('308.6 lb × 5');
  });

  it('opens the exercise, or the day', () => {
    expect(askLog('best bench', log, 'kg', now)!.go).toEqual({ route: '/progress/[exercise]', params: { exercise: 'bench-press' } });
    expect(askLog('last leg day', log, 'kg', now)!.go).toEqual({ route: '/session-edit', params: { id: '2026-12-24' } });
  });
});
