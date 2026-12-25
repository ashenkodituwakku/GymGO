import { describe, expect, it } from 'vitest';
import type { ActiveItem } from './activeSession';
import { numberWords, pickExercise, quickLog } from './quickLog';

const blank = (count: number, extra: Partial<ActiveItem['sets'][number]> = {}) => Array.from({ length: count }, () => ({ weight: '', reps: '', done: false, ...extra }));
const item = (exerciseId: string, extra: Partial<ActiveItem> = {}): ActiveItem => ({ exerciseId, planned: 3, reps: '8–10', restSeconds: 90, sets: blank(3), ...extra });
const ok = (result: ReturnType<typeof quickLog>) => {
  if ('problem' in result) throw new Error(result.problem);
  return result;
};
const sets = (result: ReturnType<typeof quickLog>, index = 0) => ok(result).items[index]!.sets.map((set) => [set.weight, set.reps, set.done]);

describe('number words, as dictation leaves them', () => {
  const say = (text: string) => numberWords(text.split(' ')).join(' ');
  it('reads them into figures', () => {
    expect(say('eighty two and a half kilos for eight reps')).toBe('82.5 kilos for 8 reps');
    expect(say('a hundred and five')).toBe('105');
    expect(say('one hundred twenty')).toBe('120');
    expect(say('one twenty')).toBe('120');
    expect(say('two twenty five')).toBe('225');
    expect(say('eighty point five')).toBe('80.5');
    expect(say('eight eight six')).toBe('8 8 6');
    expect(say('twelve ten eight')).toBe('12 10 8');
  });
  it('leaves a name with "one" in it alone', () => {
    expect(say('one arm row thirty for ten')).toBe('one arm row 30 for 10');
  });
});

describe('quick log, the sets', () => {
  const bench = [item('bench-press'), item('back-squat')];

  it('logs a weight and reps into the next set of the exercise that’s next', () => {
    const result = ok(quickLog('80 for 8', bench, 'kg'));
    expect(result.items[0]!.sets.map((set) => [set.weight, set.reps, set.done])).toEqual([
      ['80', '8', true],
      ['', '', false],
      ['', '', false],
    ]);
    expect(result.logged).toEqual([{ index: 0, at: 0 }]);
    expect(result.said).toBe('Barbell bench press · 80\u00a0kg × 8');
    expect(sets(quickLog('80 x 8', bench, 'kg'))[0]).toEqual(['80', '8', true]);
    expect(sets(quickLog('80kg 8 reps', bench, 'kg'))[0]).toEqual(['80', '8', true]);
    expect(sets(quickLog('eighty kilos for eight reps', bench, 'kg'))[0]).toEqual(['80', '8', true]);
  });

  it('logs several sets at once, the weight said once for all', () => {
    expect(sets(quickLog('80 x 8, 8, 6', bench, 'kg'))).toEqual([
      ['80', '8', true],
      ['80', '8', true],
      ['80', '6', true],
    ]);
    expect(sets(quickLog('5 5 5 at 100', bench, 'kg'))).toEqual([
      ['100', '5', true],
      ['100', '5', true],
      ['100', '5', true],
    ]);
    expect(sets(quickLog('100 kg 5 5 5', bench, 'kg'))).toEqual([
      ['100', '5', true],
      ['100', '5', true],
      ['100', '5', true],
    ]);
    expect(sets(quickLog('3x5 at 100', bench, 'kg'))).toEqual([
      ['100', '5', true],
      ['100', '5', true],
      ['100', '5', true],
    ]);
    expect(sets(quickLog('3 sets of 5 at 100', bench, 'kg'))).toEqual([
      ['100', '5', true],
      ['100', '5', true],
      ['100', '5', true],
    ]);
    expect(sets(quickLog('3x8x80', bench, 'kg'))).toEqual([
      ['80', '8', true],
      ['80', '8', true],
      ['80', '8', true],
    ]);
    expect(sets(quickLog('100x5x5', bench, 'kg')).length).toBe(5);
    expect(sets(quickLog('80 x 8, 85 x 6, 90 x 4', bench, 'kg'))).toEqual([
      ['80', '8', true],
      ['85', '6', true],
      ['90', '4', true],
    ]);
    expect(sets(quickLog('eighty for eight and eight', bench, 'kg'))).toEqual([
      ['80', '8', true],
      ['80', '8', true],
      ['', '', false],
    ]);
  });

  it('adds sets when there aren’t enough left', () => {
    const result = ok(quickLog('80 x 8, 8, 8, 6', bench, 'kg'));
    expect(result.items[0]!.sets).toHaveLength(4);
    expect(result.logged[0]).toEqual({ index: 0, at: 3 });
  });

  it('fills the next set after those already done', () => {
    const half = [item('bench-press', { sets: [{ weight: '80', reps: '8', done: true }, ...blank(2)] })];
    expect(sets(quickLog('82.5 for 6', half, 'kg'))).toEqual([
      ['80', '8', true],
      ['82.5', '6', true],
      ['', '', false],
    ]);
  });

  it('takes a left-out weight from the set above, or the saved workout, and asks when there’s none', () => {
    const above = [item('bench-press', { sets: [{ weight: '80', reps: '8', done: true }, ...blank(2)] })];
    expect(sets(quickLog('7', above, 'kg'))[1]).toEqual(['80', '7', true]);
    expect(sets(quickLog('3 x 8', [item('bench-press', { weight: 70 })], 'kg'))).toEqual([
      ['70', '8', true],
      ['70', '8', true],
      ['70', '8', true],
    ]);
    expect(ok(quickLog('chin ups 8 7 6', [], 'kg')).said).toBe('Chin-up (added) · 8, 7, 6 reps');
    expect(sets(quickLog('8', [item('bench-press', { weight: 100 })], 'lb'))[0]).toEqual(['220.5', '8', true]);
    expect(quickLog('8', bench, 'kg')).toEqual({ problem: 'How much weight on Barbell bench press? Say it too, like “60 for 8”.' });
  });

  it('never fills in reps: asks for them', () => {
    expect(quickLog('80', [item('bench-press', { reps: '6–8' })], 'kg')).toEqual({ problem: 'How many reps on Barbell bench press? Say them too, like “80 for 8”.' });
    expect(quickLog('80 kg', bench, 'kg')).toHaveProperty('problem');
  });

  it('converts a weight said in the other unit', () => {
    expect(sets(quickLog('225 lb for 5', bench, 'kg'))[0]).toEqual(['102.1', '5', true]);
    expect(sets(quickLog('100 kilos for 5', bench, 'lb'))[0]).toEqual(['220.5', '5', true]);
  });

  it('says what’s wrong instead of guessing', () => {
    expect(quickLog('', bench, 'kg')).toHaveProperty('problem');
    expect(quickLog('bench press', bench, 'kg')).toEqual({ problem: 'Say the numbers too, like “bench press 60 for 8”.' });
    expect(quickLog('80 for 500', bench, 'kg')).toHaveProperty('problem');
    expect(quickLog('80 for 8 rpe 11', bench, 'kg')).toEqual({ problem: 'RPE is 6 to 10, in halves.' });
  });

  it('reads an @ after a set as RPE, and before reps as the weight', () => {
    expect(ok(quickLog('80 x 8 @ 8', [item('bench-press')], 'kg')).items[0]!.sets[0]).toMatchObject({ weight: '80', reps: '8', rpe: 8 });
    expect(ok(quickLog('80 x 8 @8.5', [item('bench-press')], 'kg')).items[0]!.sets[0]).toMatchObject({ weight: '80', rpe: 8.5 });
    expect(sets(quickLog('5 @ 100', [item('bench-press')], 'kg'))[0]).toEqual(['100', '5', true]);
  });

  it('asks when a small first number could be a dumbbell’s weight or the number of sets', () => {
    expect(quickLog('5 x 15', [item('lateral-raise', { weight: 6 })], 'kg')).toEqual({
      problem: 'Is that 5 kg for 15, or 5 sets of 15? Say “5 kg x 15” or “5 sets of 15”.',
    });
    expect(sets(quickLog('5 kg x 15', [item('lateral-raise')], 'kg'))[0]).toEqual(['5', '15', true]);
    expect(sets(quickLog('3 sets of 15', [item('lateral-raise', { weight: 6 })], 'kg'))).toEqual([
      ['6', '15', true],
      ['6', '15', true],
      ['6', '15', true],
    ]);
    // A barbell weighs more than that by itself: sets.
    expect(sets(quickLog('5 x 5', [item('back-squat', { weight: 100, planned: 5, sets: blank(5) })], 'kg'))).toHaveLength(5);
  });
});

describe('quick log, which exercise', () => {
  const day = [item('bench-press'), item('back-squat'), item('db-row'), item('lateral-raise')];

  it('finds the one named in the workout, by any of its names or a gym’s shorthand', () => {
    expect(pickExercise('squat', day)).toEqual({ index: 1 });
    expect(pickExercise('squats', day)).toEqual({ index: 1 });
    expect(pickExercise('rows', day)).toEqual({ index: 2 });
    expect(pickExercise('db row', day)).toEqual({ index: 2 });
    expect(pickExercise('lateral raises', day)).toEqual({ index: 3 });
    expect(pickExercise('bench', day)).toEqual({ index: 0 });
    expect(ok(quickLog('squat 100 x 5', day, 'kg')).logged[0]!.index).toBe(1);
  });

  it('adds one that isn’t in the workout yet', () => {
    const result = ok(quickLog('deadlift 140 x 5', day, 'kg'));
    expect(result.items).toHaveLength(5);
    expect(result.items[4]!.exerciseId).toBe('deadlift');
    expect(result.items[4]!.sets[0]).toMatchObject({ weight: '140', reps: '5', done: true });
    expect(result.said).toBe('Deadlift (added) · 140\u00a0kg × 5');
    expect(ok(quickLog('ohp 50 x 5', day, 'kg')).items[4]!.exerciseId).toBe('ohp');
    expect(ok(quickLog('rdl 100 x 8', day, 'kg')).items[4]!.exerciseId).toBe('rdl');
  });

  it('asks which, when a name fits more than one, and says when it fits none', () => {
    const which = pickExercise('curl', []);
    expect('problem' in which && which.problem).toMatch(/^Which one, Dumbbell curl, Barbell curl, Cable curl or another\? Say a bit more of its name\.$/);
    expect(pickExercise('zumba', [])).toEqual({ problem: 'No exercise called “zumba”. Try another name, or add it from the list.' });
  });

  it('logs two exercises in one line', () => {
    const result = ok(quickLog('bench 80 x 8; squat 100 x 5', day, 'kg'));
    expect(result.logged.map((entry) => entry.index)).toEqual([0, 1]);
    expect(result.said).toBe('Barbell bench press · 80\u00a0kg × 8; Barbell back squat · 100\u00a0kg × 5');
  });
});

describe('quick log, other kinds of sets', () => {
  it('logs body weight moves, with or without a weight added', () => {
    const pullUps = [item('pull-up')];
    expect(sets(quickLog('10 8 8', pullUps, 'kg'))).toEqual([
      ['', '10', true],
      ['', '8', true],
      ['', '8', true],
    ]);
    expect(sets(quickLog('3x10', [item('push-up')], 'kg'))).toEqual([
      ['', '10', true],
      ['', '10', true],
      ['', '10', true],
    ]);
    expect(sets(quickLog('plus 10 for 6', pullUps, 'kg'))[0]).toEqual(['10', '6', true]);
    expect(ok(quickLog('+10 x 6', pullUps, 'kg')).said).toBe('Pull-up · +10\u00a0kg × 6');
    expect(sets(quickLog('bodyweight 12', pullUps, 'kg'))[0]).toEqual(['', '12', true]);
    expect(ok(quickLog('assisted pull up 20 for 8', [], 'kg')).said).toBe('Assisted pull-up (added) · 20\u00a0kg help × 8');
  });

  it('logs a hold by its time, with a weight if one’s said', () => {
    const plank = [item('plank', { reps: '30–45 s' })];
    const held = ok(quickLog('45 seconds', plank, 'kg')).items[0]!.sets[0]!;
    expect(held).toMatchObject({ time: '0:45', reps: '1', done: true, weight: '' });
    expect(ok(quickLog('plank 1:30 with 10 kg', plank, 'kg')).items[0]!.sets[0]).toMatchObject({ time: '1:30', weight: '10' });
    expect(ok(quickLog('1 minute 15', plank, 'kg')).items[0]!.sets[0]).toMatchObject({ time: '1:15' });
    expect(quickLog('plank', plank, 'kg')).toHaveProperty('problem');
  });

  it('logs a carry by its distance, and a rower by distance and time', () => {
    const carry = [item('farmer-carry', { reps: '40 m' })];
    expect(ok(quickLog('32 kg 40 m', carry, 'kg')).items[0]!.sets[0]).toMatchObject({ weight: '32', distance: '40 m', done: true });
    expect(ok(quickLog('farmers 24 kg 2 x 40 m', carry, 'kg')).said).toBe("Farmer's carry · 2 × 24\u00a0kg · 40 m");
    const rower = [item('row-intervals', { reps: 'see cue', planned: 1, sets: blank(1) })];
    expect(ok(quickLog('2 km in 8:10', rower, 'kg')).items[0]!.sets[0]).toMatchObject({ distance: '2 km', time: '8:10', done: true });
  });

  it('marks warm-ups, drop sets, sets to failure and RPE', () => {
    const bench = [item('bench-press')];
    const warm = ok(quickLog('warm up 40 x 10', bench, 'kg')).items[0]!.sets;
    expect(warm[0]).toMatchObject({ kind: 'warmup', weight: '40', reps: '10', done: true });
    expect(warm).toHaveLength(4);
    const worked = [item('bench-press', { sets: [{ weight: '80', reps: '8', done: true }, ...blank(2)] })];
    const drop = ok(quickLog('drop 60 x 12', worked, 'kg')).items[0]!.sets;
    expect(drop[1]).toMatchObject({ kind: 'drop', weight: '60', reps: '12', done: true });
    expect(drop).toHaveLength(4);
    expect(ok(quickLog('80 for 8 to failure', bench, 'kg')).items[0]!.sets[0]).toMatchObject({ kind: 'failure', reps: '8' });
    expect(ok(quickLog('80 for 8 rpe 8.5', bench, 'kg')).items[0]!.sets[0]).toMatchObject({ rpe: 8.5 });
    expect(ok(quickLog('80 for 8 at rpe 9', bench, 'kg')).items[0]!.sets[0]).toMatchObject({ rpe: 9, weight: '80' });
  });

  it('goes round a superset: no name means the one whose turn it is', () => {
    const pair = [item('incline-db', { group: 'A', sets: [{ weight: '24', reps: '10', done: true }, ...blank(2)] }), item('db-row', { group: 'A' })];
    expect(ok(quickLog('30 for 10', pair, 'kg')).logged[0]!.index).toBe(1);
  });
});

describe('quick log, lines it used to read wrongly', () => {
  const day = [item('bench-press'), item('db-row'), item('plank', { reps: '30–45 s' }), item('farmer-carry', { reps: '40 m' }), item('pull-up')];
  const said = (line: string) => {
    const result = quickLog(line, day, 'kg');
    return ('problem' in result ? '?' : result.said).replace(/\u00a0/g, ' ');
  };
  it.each([
    ['plank 3 x 45 seconds', 'Plank · 3 × 0:45'],
    ['plank 3x45', 'Plank · 3 × 0:45'],
    ['plank 3 sets of 45 seconds', 'Plank · 3 × 0:45'],
    ['plank 10 kg 45', 'Plank · +10 kg · 0:45'],
    ['farmers 3 sets of 40 m at 32 kg', "Farmer's carry · 3 × 32 kg · 40 m"],
    ['farmers 32 for 40', "Farmer's carry · 32 kg · 40 m"],
    ['bench 80kgx8', 'Barbell bench press · 80 kg × 8'],
    ['bench 82,5 x 8', 'Barbell bench press · 82.5 kg × 8'],
    ['bench 82.5x8,8,7', 'Barbell bench press · 82.5 kg × 8, 8, 7'],
    ['bench 80/8', 'Barbell bench press · 80 kg × 8'],
    ['bench 80 8', 'Barbell bench press · 80 kg × 8'],
    ['bench 8 reps of 80', 'Barbell bench press · 80 kg × 8'],
    ['bench 8 at 80', 'Barbell bench press · 80 kg × 8'],
    ['bench 80 x 8 for 3 sets', 'Barbell bench press · 80 kg × 8, 8, 8'],
    ['bench 3 sets 80 kg 8 reps', 'Barbell bench press · 80 kg × 8, 8, 8'],
    ['bench 3 sets 8 8 6 at 80', 'Barbell bench press · 80 kg × 8, 8, 6'],
    ['bench 60 x 8 70 x 6 80 x 4', 'Barbell bench press · 60 kg × 8, 70 kg × 6, 80 kg × 4'],
    ['bench 60 x 8, 6, 70 x 5', 'Barbell bench press · 60 kg × 8, 60 kg × 6, 70 kg × 5'],
    ['bench 80 for 8 then 85 for 6', 'Barbell bench press · 80 kg × 8; Barbell bench press · 85 kg × 6'],
    ['bench 80 x 8, drop 60 x 12', 'Barbell bench press · 80 kg × 8; Barbell bench press · 60 kg × 12'],
    ['bench 80 x 8, rows 30 x 10', 'Barbell bench press · 80 kg × 8; One-arm dumbbell row · 30 kg × 10'],
    ['weighted pull ups 10 for 8', 'Pull-up · +10 kg × 8'],
    ['pull ups 3 x 8 with 10 kg', 'Pull-up · +10 kg × 8, 8, 8'],
    ['rows 30 x 10 each side', 'One-arm dumbbell row · 30 kg × 10'],
    ['last set bench 80 x 6', 'Barbell bench press · 80 kg × 6'],
    ['bench 80 x 8, felt heavy', 'Barbell bench press · 80 kg × 8'],
    ['back squat 100 x 5', 'Barbell back squat (added) · 100 kg × 5'],
    ['treadmill sprints 5 km in 25:30', 'Treadmill sprints (added) · 25:30 · 5 km'],
  ])('%s', (line, expected) => expect(said(line)).toBe(expected));

  // Two readings as good as each other, or a number with no place: nothing logged.
  it.each([
    'bench 8x80',
    'bench 80 x 8 x 3',
    'bench 60 8 70 8 80 8',
    'bench 60 x 8-10',
    'bench -80 x 8',
    'bench 80 for 0',
    'bench 80 x 8.5',
    'bench 1,000,000 x 1',
    'bench 2 plates for 5',
    'bench eighty eight',
    'bench 80 for ate',
    'bench 80 x 8 rest 2 minutes',
    'pull ups 10 x 8',
    'bench 12 x 8',
    'rows 10 8',
    'plank 2',
    'plank 45 kg',
    'rower intervals 10',
    'bench 4 sets 8 8 6 at 80',
  ])('asks about “%s”', (line) => expect(said(line)).toBe('?'));

  it('repeats the last set done', () => {
    const under = [item('bench-press', { sets: [{ weight: '80', reps: '8', done: true, rpe: 9 }, ...blank(2)] })];
    expect(ok(quickLog('same again', under, 'kg')).items[0]!.sets[1]).toMatchObject({ weight: '80', reps: '8', done: true });
    expect(quickLog('same again', day, 'kg')).toHaveProperty('problem');
  });

  it('logs only numbers that were said, whatever’s typed', () => {
    // A fixed run of random lines: nothing thrown, and every weight and rep logged is one that was in the line.
    let seed = 7;
    const roll = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const bits = [
      '80',
      '8',
      '6',
      '3',
      '12',
      '102.5',
      '45',
      'x',
      'for',
      ',',
      'at',
      'kg',
      'reps',
      'sets',
      'of',
      'bench',
      'rows',
      'plank',
      'seconds',
      'and',
      'then',
      'drop',
      'pull ups',
      '40 m',
      'with',
      '1:30',
    ];
    for (let round = 0; round < 6000; round += 1) {
      const line = Array.from({ length: 1 + roll(9) }, () => bits[roll(bits.length)]).join(' ');
      const result = quickLog(line, day, 'kg');
      if ('problem' in result) continue;
      const numbers = new Set(line.match(/\d+(?:\.\d+)?/g));
      for (const each of result.items) {
        for (const set of each.sets) {
          if (!set.done) continue;
          if (set.weight) expect([line, numbers.has(set.weight)]).toEqual([line, true]);
          if (!set.time && !set.distance) expect([line, numbers.has(set.reps)]).toEqual([line, true]);
        }
      }
    }
  });
});
