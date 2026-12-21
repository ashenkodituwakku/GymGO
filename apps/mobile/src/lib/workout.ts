/**
 * The workout generator: pick muscles, get a session built only from the
 * kit a gym actually has.
 *
 * "Actually has" is the gym's own published equipment plus what members
 * report (more yes than no). Most gyms publish nothing, so there is a second,
 * clearly labelled mode that assumes a typical commercial gym; the screen
 * then says the plan isn't confirmed for this gym.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import type { GymRecord, OwnExercise } from '@gymgo/domain';

// --- Muscles -----------------------------------------------------------------

/** Named to match the body diagram's regions. */
export type Muscle =
  | 'chest'
  | 'deltoids'
  | 'biceps'
  | 'triceps'
  | 'forearm'
  | 'abs'
  | 'obliques'
  | 'upper-back'
  | 'trapezius'
  | 'lower-back'
  | 'gluteal'
  | 'quadriceps'
  | 'hamstring'
  | 'adductors'
  | 'calves';

export const MUSCLES: Array<{ id: Muscle; label: string; side: 'front' | 'back' }> = [
  { id: 'chest', label: 'Chest', side: 'front' },
  { id: 'deltoids', label: 'Shoulders', side: 'front' },
  { id: 'biceps', label: 'Biceps', side: 'front' },
  { id: 'triceps', label: 'Triceps', side: 'back' },
  { id: 'forearm', label: 'Forearms', side: 'front' },
  { id: 'abs', label: 'Abs', side: 'front' },
  { id: 'obliques', label: 'Obliques', side: 'front' },
  { id: 'upper-back', label: 'Upper back', side: 'back' },
  { id: 'trapezius', label: 'Traps', side: 'back' },
  { id: 'lower-back', label: 'Lower back', side: 'back' },
  { id: 'gluteal', label: 'Glutes', side: 'back' },
  { id: 'quadriceps', label: 'Quads', side: 'front' },
  { id: 'hamstring', label: 'Hamstrings', side: 'back' },
  { id: 'adductors', label: 'Adductors', side: 'front' },
  { id: 'calves', label: 'Calves', side: 'back' },
];

export const muscleLabel = (id: Muscle) => MUSCLES.find((item) => item.id === id)?.label ?? id;

/** One-tap selections. */
export const PRESETS: Array<{ label: string; muscles: Muscle[] }> = [
  { label: 'Push', muscles: ['chest', 'deltoids', 'triceps'] },
  { label: 'Pull', muscles: ['upper-back', 'biceps', 'trapezius'] },
  { label: 'Legs', muscles: ['quadriceps', 'hamstring', 'gluteal', 'calves'] },
  { label: 'Core', muscles: ['abs', 'obliques', 'lower-back'] },
  { label: 'Full body', muscles: ['chest', 'upper-back', 'quadriceps', 'hamstring', 'deltoids', 'abs'] },
];

// --- Equipment ---------------------------------------------------------------

/** The gym's equipment ids (as in @gymgo/domain's EQUIPMENT_TYPES). */
export type Kit =
  | 'power_rack'
  | 'squat_rack'
  | 'smith_machine'
  | 'lifting_platform'
  | 'cable_station'
  | 'dumbbells'
  | 'barbells'
  | 'bench'
  | 'leg_press'
  | 'hack_squat'
  | 'lat_pulldown'
  | 'assisted_machine'
  | 'treadmill'
  | 'rower'
  | 'assault_bike'
  | 'turf_sled';

export const KIT_LABEL: Record<Kit, string> = {
  power_rack: 'Power rack',
  squat_rack: 'Squat rack',
  smith_machine: 'Smith machine',
  lifting_platform: 'Lifting platform',
  cable_station: 'Cable station',
  dumbbells: 'Dumbbells',
  barbells: 'Barbell',
  bench: 'Bench',
  leg_press: 'Leg press',
  hack_squat: 'Hack squat',
  lat_pulldown: 'Lat pulldown',
  assisted_machine: 'Assisted machine',
  treadmill: 'Treadmill',
  rower: 'Rower',
  assault_bike: 'Air bike',
  turf_sled: 'Sled',
};

/**
 * What most commercial gyms have. Used only in the labelled "typical gym"
 * mode, never presented as this gym's kit.
 */
export const TYPICAL_KIT: Kit[] = ['dumbbells', 'barbells', 'bench', 'cable_station', 'squat_rack', 'lat_pulldown', 'leg_press', 'treadmill', 'smith_machine'];

/** A member-report tally, as the server returns it. */
export interface KitTally {
  equipmentTypeId: string;
  yes: number;
  no: number;
}

/**
 * The kit a gym is known to have: what it publishes, plus anything members
 * report more often as there than not. Also returns what members say is
 * missing, so the typical-gym mode can leave it out.
 */
export function knownKit(record: GymRecord | null, tallies: KitTally[] = []): { has: Kit[]; lacks: Kit[] } {
  const has = new Set<Kit>();
  const lacks = new Set<Kit>();
  for (const item of record?.equipment ?? []) {
    if (item.presence === 'yes') has.add(item.equipmentTypeId as Kit);
    if (item.presence === 'no') lacks.add(item.equipmentTypeId as Kit);
  }
  for (const tally of tallies) {
    const id = tally.equipmentTypeId as Kit;
    if (tally.yes > tally.no) has.add(id);
    else if (tally.no > tally.yes && !has.has(id)) lacks.add(id);
  }
  return { has: [...has], lacks: [...lacks] };
}

// --- Exercises ---------------------------------------------------------------

export interface Exercise {
  id: string;
  name: string;
  primary: Muscle[];
  secondary: Muscle[];
  /** Ways to do it: each option is a set of kit that must all be there. `[]` = body weight. */
  needs: Kit[][];
  compound: boolean;
  cue: string;
  /** A conditioning finisher rather than a strength move. */
  cardio?: boolean;
  /** Done for a time rather than counted in reps: one of yours says so (GymGO's own are listed in TIMED). */
  timed?: boolean;
  /** Done for a distance (a carry, a push): one of yours says so (GymGO's own are listed in DISTANCE). */
  distance?: boolean;
  /**
   * Done with help that takes some of your weight (an assisted pull-up machine): the weight you log is the
   * help, kept below zero (-20 is 20 kg of help), so less is better. Blank is no help: your full body weight.
   */
  assisted?: boolean;
  /** One you made (Pro): the GymGO exercise whose icon it borrows (null for a plain one), and whether you've deleted it. */
  own?: { drawnAs: string | null; archived: boolean };
}

const BODY: Kit[][] = [[]];

/** Cardio machines with a distance on their screen. */
const DISTANCE_MACHINES: readonly Kit[] = ['rower', 'treadmill', 'assault_bike'];

/**
 * Cardio on a machine that shows the distance (a rower, treadmill or air
 * bike): its sets can say how far as well as how long ("250 m in 0:52").
 */
export function tracksDistance(exerciseId: string): boolean {
  const exercise = exerciseById(exerciseId);
  return !!exercise?.cardio && exercise.needs.some((option) => option.some((kit) => DISTANCE_MACHINES.includes(kit)));
}

/** How a cardio machine's pace is said: a rower's per 500 m (its split), a treadmill's or bike's per km; null for others. */
export function paceMetres(exerciseId: string): 500 | 1000 | null {
  if (!tracksDistance(exerciseId)) return null;
  return exerciseById(exerciseId)!.needs.some((option) => option.includes('rower')) ? 500 : 1000;
}

/** Machines whose stack or plates warm up in steps (lib/training.ts stepWarmUps). */
const STACKS: readonly Kit[] = ['cable_station', 'lat_pulldown', 'leg_press', 'hack_squat', 'smith_machine'];

/**
 * How an exercise is loaded, for its warm-ups: on a barbell, with
 * dumbbells, or on a machine. Null for one done at body weight or with
 * kit that isn't a weight (a pull-up bar, a bench), and for a hold or carry.
 */
export function warmUpKit(exercise: Exercise | null | undefined): 'barbell' | 'dumbbell' | 'machine' | null {
  if (!exercise || exercise.cardio || measureOf(exercise) !== 'reps') return null;
  if (exercise.needs.some((option) => option.includes('barbells'))) return 'barbell';
  if (exercise.needs.some((option) => option.includes('dumbbells'))) return 'dumbbell';
  if (exercise.needs.some((option) => option.some((kit) => STACKS.includes(kit)))) return 'machine';
  return null;
}

/**
 * An exercise's name: GymGO's own, or, for an id it doesn't list (one logged
 * under an older name, say), its words made readable: "romanian-deadlift"
 * reads "Romanian deadlift", never the raw id.
 */
export function exerciseName(id: string): string {
  const known = exerciseById(id);
  if (known) return known.name;
  if (/^mine-[a-z0-9]{10}$/.test(id)) return 'Your exercise';
  const words = id.replace(/[-_]+/g, ' ').trim();
  return words ? words[0]!.toUpperCase() + words.slice(1) : 'This exercise';
}

/**
 * A workout's exercises in a line or two: as many names as fit about two
 * lines, then how many more, so the list ends in words rather than "…"
 * (and needs no line limit, so it can grow when text spacing is turned up).
 */
export function exercisePreview(ids: string[], budget = 70): string {
  const names = ids.map(exerciseName);
  const shown: string[] = [];
  let length = 0;
  for (const name of names) {
    if (shown.length && length + name.length > budget) break;
    shown.push(name);
    length += name.length + 2;
  }
  const more = names.length - shown.length;
  return more ? `${shown.join(', ')} and ${more} more` : shown.join(', ');
}

export const EXERCISES: Exercise[] = [
  // Chest
  { id: 'bench-press', name: 'Barbell bench press', primary: ['chest'], secondary: ['triceps', 'deltoids'], needs: [['barbells', 'bench']], compound: true, cue: 'Shoulder blades pinned back, bar to mid-chest, feet planted.' },
  { id: 'db-bench', name: 'Dumbbell bench press', primary: ['chest'], secondary: ['triceps', 'deltoids'], needs: [['dumbbells', 'bench']], compound: true, cue: 'Lower slowly until the dumbbells are level with your chest.' },
  { id: 'incline-db', name: 'Incline dumbbell press', primary: ['chest', 'deltoids'], secondary: ['triceps'], needs: [['dumbbells', 'bench']], compound: true, cue: 'Bench at about 30°, press up and slightly in.' },
  { id: 'smith-bench', name: 'Smith machine bench press', primary: ['chest'], secondary: ['triceps'], needs: [['smith_machine', 'bench']], compound: true, cue: 'Set the safeties just above chest height.' },
  { id: 'cable-fly', name: 'Cable fly', primary: ['chest'], secondary: ['deltoids'], needs: [['cable_station']], compound: false, cue: 'Soft elbows; hug a big tree and squeeze.' },
  { id: 'push-up', name: 'Push-up', primary: ['chest'], secondary: ['triceps', 'abs'], needs: BODY, compound: true, cue: 'Body in one straight line, chest to a fist from the floor.' },
  { id: 'incline-bench', name: 'Incline barbell bench press', primary: ['chest', 'deltoids'], secondary: ['triceps'], needs: [['barbells', 'bench']], compound: true, cue: 'Bench at 30–45°, bar to the top of your chest.' },
  { id: 'decline-push-up', name: 'Decline push-up', primary: ['chest', 'deltoids'], secondary: ['triceps', 'abs'], needs: [['bench']], compound: true, cue: 'Feet up on the bench, body straight, chest down to the floor.' },
  { id: 'db-pullover', name: 'Dumbbell pullover', primary: ['upper-back', 'chest'], secondary: ['triceps'], needs: [['dumbbells', 'bench']], compound: false, cue: 'One dumbbell over your chest in both hands; lower it behind your head, elbows soft.' },
  // Shoulders
  { id: 'ohp', name: 'Standing overhead press', primary: ['deltoids'], secondary: ['triceps', 'abs'], needs: [['barbells', 'squat_rack'], ['barbells', 'power_rack']], compound: true, cue: 'Squeeze glutes, press straight up, head through at the top.' },
  { id: 'db-shoulder', name: 'Seated dumbbell shoulder press', primary: ['deltoids'], secondary: ['triceps'], needs: [['dumbbells', 'bench']], compound: true, cue: 'Back against the bench, stop just short of locking out.' },
  { id: 'lateral-raise', name: 'Dumbbell lateral raise', primary: ['deltoids'], secondary: [], needs: [['dumbbells']], compound: false, cue: 'Lead with the elbows, stop at shoulder height.' },
  { id: 'cable-lateral', name: 'Cable lateral raise', primary: ['deltoids'], secondary: [], needs: [['cable_station']], compound: false, cue: 'Handle low and across the body; raise out to the side.' },
  { id: 'face-pull', name: 'Face pull', primary: ['deltoids', 'trapezius'], secondary: ['upper-back'], needs: [['cable_station']], compound: false, cue: 'Rope at eye height, pull to your forehead, elbows high.' },
  { id: 'pike-push-up', name: 'Pike push-up', primary: ['deltoids'], secondary: ['triceps'], needs: BODY, compound: true, cue: 'Hips high, lower your head between your hands.' },
  { id: 'arnold-press', name: 'Arnold press', primary: ['deltoids'], secondary: ['triceps'], needs: [['dumbbells', 'bench'], ['dumbbells']], compound: true, cue: 'Start palms facing you at your chin; turn them out as you press up.' },
  { id: 'front-raise', name: 'Dumbbell front raise', primary: ['deltoids'], secondary: [], needs: [['dumbbells']], compound: false, cue: 'Straight arm up to eye level, then lower slowly.' },
  { id: 'rear-delt-fly', name: 'Bent-over rear-delt fly', primary: ['deltoids'], secondary: ['upper-back', 'trapezius'], needs: [['dumbbells']], compound: false, cue: 'Hinge forward, back flat; raise the dumbbells out wide, little fingers leading.' },
  { id: 'upright-row', name: 'Upright row', primary: ['deltoids', 'trapezius'], secondary: ['biceps'], needs: [['barbells'], ['cable_station']], compound: true, cue: 'Hands shoulder-width; pull to your lower chest, elbows leading, no higher.' },
  // Arms
  { id: 'db-curl', name: 'Dumbbell curl', primary: ['biceps'], secondary: ['forearm'], needs: [['dumbbells']], compound: false, cue: 'Elbows pinned to your sides, no swinging.' },
  { id: 'bb-curl', name: 'Barbell curl', primary: ['biceps'], secondary: ['forearm'], needs: [['barbells']], compound: false, cue: 'Shoulder-width grip, lower all the way down.' },
  { id: 'cable-curl', name: 'Cable curl', primary: ['biceps'], secondary: [], needs: [['cable_station']], compound: false, cue: 'Constant tension: pause at the top.' },
  { id: 'hammer-curl', name: 'Hammer curl', primary: ['biceps', 'forearm'], secondary: [], needs: [['dumbbells']], compound: false, cue: 'Palms facing each other the whole way.' },
  { id: 'assisted-dip', name: 'Assisted dip', primary: ['chest', 'triceps'], secondary: ['deltoids'], needs: [['assisted_machine']], compound: true, assisted: true, cue: 'Kneel on the pad, lean a little forward and lower until your elbows reach 90°, then press up. Less help as you get stronger.' },
  { id: 'pushdown', name: 'Cable triceps pushdown', primary: ['triceps'], secondary: [], needs: [['cable_station']], compound: false, cue: 'Elbows by your ribs, straighten fully.' },
  { id: 'overhead-ext', name: 'Overhead dumbbell extension', primary: ['triceps'], secondary: [], needs: [['dumbbells']], compound: false, cue: 'Elbows point up; lower behind your head.' },
  { id: 'close-grip', name: 'Close-grip bench press', primary: ['triceps'], secondary: ['chest'], needs: [['barbells', 'bench']], compound: true, cue: 'Hands just inside shoulder width, elbows tucked.' },
  { id: 'skull-crusher', name: 'Skull crusher', primary: ['triceps'], secondary: [], needs: [['barbells', 'bench'], ['dumbbells', 'bench']], compound: false, cue: 'Upper arms still; lower the bar to just above your forehead.' },
  { id: 'cable-overhead-ext', name: 'Overhead cable extension', primary: ['triceps'], secondary: [], needs: [['cable_station']], compound: false, cue: 'Face away from the cable, elbows by your head; straighten forward and up.' },
  { id: 'incline-curl', name: 'Incline dumbbell curl', primary: ['biceps'], secondary: ['forearm'], needs: [['dumbbells', 'bench']], compound: false, cue: 'Lie back on a 45° bench, arms hanging; curl without the elbows coming forward.' },
  { id: 'concentration-curl', name: 'Concentration curl', primary: ['biceps'], secondary: [], needs: [['dumbbells', 'bench']], compound: false, cue: 'Seated, elbow against your inner thigh; curl up and squeeze.' },
  { id: 'bench-dip', name: 'Bench dip', primary: ['triceps'], secondary: ['chest'], needs: [['bench']], compound: true, cue: 'Hands on the bench edge, lower until elbows reach 90°.' },
  { id: 'farmer-carry', name: "Farmer's carry", primary: ['forearm', 'trapezius'], secondary: ['abs'], needs: [['dumbbells']], compound: true, cue: 'Heavy, tall and slow; walk 30–40 m.' },
  { id: 'wrist-curl', name: 'Wrist curl', primary: ['forearm'], secondary: [], needs: [['dumbbells']], compound: false, cue: 'Forearms on your thighs, curl only at the wrist.' },
  // Back
  { id: 'pulldown', name: 'Lat pulldown', primary: ['upper-back'], secondary: ['biceps'], needs: [['lat_pulldown']], compound: true, cue: 'Pull the bar to your upper chest, chest up.' },
  { id: 'pull-up', name: 'Pull-up', primary: ['upper-back'], secondary: ['biceps', 'forearm'], needs: [['power_rack']], compound: true, cue: 'Most power racks have a pull-up bar. Full hang to chin over.' },
  { id: 'chin-up', name: 'Chin-up', primary: ['upper-back', 'biceps'], secondary: ['forearm'], needs: [['power_rack']], compound: true, cue: 'Palms facing you, shoulder-width; pull until your chin clears the bar.' },
  { id: 'cable-row', name: 'Seated cable row', primary: ['upper-back'], secondary: ['biceps', 'trapezius'], needs: [['cable_station']], compound: true, cue: 'Pull to your belly button, squeeze shoulder blades.' },
  { id: 'db-row', name: 'One-arm dumbbell row', primary: ['upper-back'], secondary: ['biceps'], needs: [['dumbbells', 'bench']], compound: true, cue: 'Knee and hand on the bench; row to your hip.' },
  { id: 'bb-row', name: 'Barbell row', primary: ['upper-back'], secondary: ['lower-back', 'biceps'], needs: [['barbells']], compound: true, cue: 'Hinge to about 45°, flat back, bar to your belly.' },
  { id: 'chest-supported-row', name: 'Chest-supported dumbbell row', primary: ['upper-back'], secondary: ['biceps', 'deltoids'], needs: [['dumbbells', 'bench']], compound: true, cue: 'Chest on an incline bench; row both dumbbells to your hips, pause.' },
  { id: 'straight-arm-pulldown', name: 'Straight-arm pulldown', primary: ['upper-back'], secondary: ['triceps'], needs: [['cable_station'], ['lat_pulldown']], compound: false, cue: 'Arms long, elbows soft; sweep the bar down to your thighs.' },
  { id: 'assisted-pull-up', name: 'Assisted pull-up', primary: ['upper-back'], secondary: ['biceps', 'forearm'], needs: [['assisted_machine']], compound: true, assisted: true, cue: 'Kneel on the pad and pick the help that gets your chin over the bar for your reps. Less help as you get stronger.' },
  { id: 'assisted-chin-up', name: 'Assisted chin-up', primary: ['upper-back', 'biceps'], secondary: ['forearm'], needs: [['assisted_machine']], compound: true, assisted: true, cue: 'Palms facing you; pull until your chin clears your hands. Less help as you get stronger.' },
  { id: 'inverted-row', name: 'Inverted row', primary: ['upper-back'], secondary: ['biceps'], needs: [['smith_machine'], ['barbells', 'power_rack']], compound: true, cue: 'Bar at hip height, body straight, chest to the bar.' },
  { id: 'db-shrug', name: 'Dumbbell shrug', primary: ['trapezius'], secondary: ['forearm'], needs: [['dumbbells']], compound: false, cue: 'Straight up to your ears, hold a second.' },
  { id: 'bb-shrug', name: 'Barbell shrug', primary: ['trapezius'], secondary: ['forearm'], needs: [['barbells']], compound: false, cue: 'No rolling; straight up and down.' },
  { id: 'deadlift', name: 'Deadlift', primary: ['lower-back', 'hamstring', 'gluteal'], secondary: ['trapezius', 'forearm', 'quadriceps'], needs: [['barbells']], compound: true, cue: 'Bar over mid-foot, brace, push the floor away.' },
  { id: 'rdl', name: 'Romanian deadlift', primary: ['hamstring', 'gluteal'], secondary: ['lower-back'], needs: [['barbells'], ['dumbbells']], compound: true, cue: 'Soft knees, push hips back until you feel the hamstrings.' },
  { id: 'good-morning', name: 'Good morning', primary: ['lower-back', 'hamstring'], secondary: ['gluteal'], needs: [['barbells', 'squat_rack'], ['barbells', 'power_rack']], compound: true, cue: 'Light bar on your back, hinge with a flat back.' },
  { id: 'sumo-deadlift', name: 'Sumo deadlift', primary: ['gluteal', 'adductors', 'hamstring'], secondary: ['quadriceps', 'lower-back', 'trapezius'], needs: [['barbells']], compound: true, cue: 'Wide stance, toes out, hands inside the knees; push the floor apart as you stand.' },
  { id: 'single-leg-rdl', name: 'Single-leg Romanian deadlift', primary: ['hamstring', 'gluteal'], secondary: ['lower-back'], needs: [['dumbbells'], []], compound: true, cue: 'Hinge on one leg, the other reaching straight back; keep the hips square.' },
  { id: 'bird-dog', name: 'Bird dog', primary: ['lower-back', 'abs'], secondary: ['gluteal'], needs: BODY, compound: false, cue: 'On hands and knees; reach one arm and the opposite leg long, hips level.' },
  { id: 'superman', name: 'Superman hold', primary: ['lower-back'], secondary: ['gluteal'], needs: BODY, compound: false, cue: 'Face down, lift arms and legs, hold 3 seconds.' },
  // Legs
  { id: 'back-squat', name: 'Barbell back squat', primary: ['quadriceps', 'gluteal'], secondary: ['hamstring', 'lower-back', 'adductors'], needs: [['barbells', 'squat_rack'], ['barbells', 'power_rack']], compound: true, cue: 'Brace, sit between your heels, knees track your toes.' },
  { id: 'front-squat', name: 'Front squat', primary: ['quadriceps'], secondary: ['gluteal', 'abs'], needs: [['barbells', 'squat_rack'], ['barbells', 'power_rack']], compound: true, cue: 'Elbows high, stay tall.' },
  { id: 'box-squat', name: 'Box squat', primary: ['quadriceps', 'gluteal'], secondary: ['hamstring', 'lower-back'], needs: [['barbells', 'squat_rack', 'bench'], ['barbells', 'power_rack', 'bench']], compound: true, cue: 'Sit back to the bench, pause without relaxing, then drive up.' },
  { id: 'smith-squat', name: 'Smith machine squat', primary: ['quadriceps', 'gluteal'], secondary: ['hamstring'], needs: [['smith_machine']], compound: true, cue: 'Feet slightly forward of the bar.' },
  { id: 'hack-squat', name: 'Hack squat', primary: ['quadriceps'], secondary: ['gluteal'], needs: [['hack_squat']], compound: true, cue: 'Full depth, drive through the whole foot.' },
  { id: 'leg-press', name: 'Leg press', primary: ['quadriceps', 'gluteal'], secondary: ['hamstring', 'adductors'], needs: [['leg_press']], compound: true, cue: 'Lower until your hips want to curl; don’t lock the knees.' },
  { id: 'goblet-squat', name: 'Goblet squat', primary: ['quadriceps', 'gluteal'], secondary: ['adductors', 'abs'], needs: [['dumbbells']], compound: true, cue: 'Hold one dumbbell at your chest, elbows inside the knees.' },
  { id: 'split-squat', name: 'Bulgarian split squat', primary: ['quadriceps', 'gluteal'], secondary: ['adductors'], needs: [['dumbbells', 'bench']], compound: true, cue: 'Back foot on the bench, drop straight down.' },
  { id: 'lunge', name: 'Walking lunge', primary: ['quadriceps', 'gluteal'], secondary: ['hamstring'], needs: [['dumbbells'], []], compound: true, cue: 'Long steps, back knee kisses the floor.' },
  { id: 'step-up', name: 'Dumbbell step-up', primary: ['quadriceps', 'gluteal'], secondary: ['hamstring'], needs: [['dumbbells', 'bench'], ['bench']], compound: true, cue: 'Whole foot on the bench, drive up through that heel; step down slowly.' },
  { id: 'wall-sit', name: 'Wall sit', primary: ['quadriceps'], secondary: ['gluteal'], needs: BODY, compound: false, cue: 'Back flat on a wall, thighs level with the floor; hold.' },
  { id: 'air-squat', name: 'Body-weight squat', primary: ['quadriceps'], secondary: ['gluteal'], needs: BODY, compound: true, cue: 'Arms forward, hips below knees.' },
  { id: 'hip-thrust', name: 'Hip thrust', primary: ['gluteal'], secondary: ['hamstring'], needs: [['barbells', 'bench'], ['dumbbells', 'bench']], compound: true, cue: 'Upper back on the bench, chin tucked, squeeze at the top.' },
  { id: 'glute-bridge', name: 'Glute bridge', primary: ['gluteal'], secondary: ['hamstring'], needs: BODY, compound: false, cue: 'Heels close, drive hips up, pause.' },
  { id: 'cable-kickback', name: 'Cable kickback', primary: ['gluteal'], secondary: [], needs: [['cable_station']], compound: false, cue: 'Ankle strap, kick back without arching.' },
  { id: 'cable-abduction', name: 'Cable hip abduction', primary: ['gluteal'], secondary: [], needs: [['cable_station']], compound: false, cue: 'Ankle strap on the outside leg, stand tall; sweep the leg out to the side.' },
  { id: 'db-swing', name: 'Dumbbell swing', primary: ['gluteal', 'hamstring'], secondary: ['lower-back', 'deltoids'], needs: [['dumbbells']], compound: true, cue: 'Hinge, then snap the hips forward; the dumbbell floats up to chest height.' },
  { id: 'pull-through', name: 'Cable pull-through', primary: ['gluteal', 'hamstring'], secondary: [], needs: [['cable_station']], compound: true, cue: 'Face away, hinge and snap the hips forward.' },
  { id: 'nordic', name: 'Nordic curl', primary: ['hamstring'], secondary: [], needs: BODY, compound: false, cue: 'Anchor your heels, lower as slowly as you can.' },
  { id: 'sumo-squat', name: 'Dumbbell sumo squat', primary: ['adductors', 'gluteal'], secondary: ['quadriceps'], needs: [['dumbbells']], compound: true, cue: 'Wide stance, toes out, dumbbell hanging between the legs.' },
  { id: 'copenhagen', name: 'Copenhagen plank', primary: ['adductors'], secondary: ['obliques'], needs: [['bench']], compound: false, cue: 'Top leg on the bench, hold your hips up.' },
  { id: 'cossack', name: 'Cossack squat', primary: ['adductors'], secondary: ['quadriceps', 'gluteal'], needs: BODY, compound: true, cue: 'Shift side to side, the straight leg stays long.' },
  { id: 'calf-raise', name: 'Standing calf raise', primary: ['calves'], secondary: [], needs: [['dumbbells'], []], compound: false, cue: 'Full stretch at the bottom, pause at the top.' },
  { id: 'leg-press-calf', name: 'Leg-press calf raise', primary: ['calves'], secondary: [], needs: [['leg_press']], compound: false, cue: 'Balls of your feet on the plate edge.' },
  { id: 'seated-calf', name: 'Seated calf raise', primary: ['calves'], secondary: [], needs: [['dumbbells', 'bench']], compound: false, cue: 'Dumbbells on your knees, balls of the feet on a plate; heels up, then a full stretch.' },
  { id: 'smith-calf', name: 'Smith machine calf raise', primary: ['calves'], secondary: [], needs: [['smith_machine']], compound: false, cue: 'Stand on a plate for extra range.' },
  { id: 'sled-push', name: 'Sled push', primary: ['quadriceps', 'gluteal'], secondary: ['calves'], needs: [['turf_sled']], compound: true, cue: 'Low body angle, short fast steps; push 15–20 m.' },
  // Core
  { id: 'plank', name: 'Plank', primary: ['abs'], secondary: ['obliques'], needs: BODY, compound: false, cue: 'Squeeze glutes, ribs down, hold.' },
  { id: 'hanging-knee', name: 'Hanging knee raise', primary: ['abs'], secondary: ['forearm'], needs: [['power_rack']], compound: false, cue: 'From the rack’s pull-up bar; curl knees to chest, no swinging.' },
  { id: 'hanging-leg-raise', name: 'Hanging leg raise', primary: ['abs'], secondary: ['forearm'], needs: [['power_rack']], compound: false, cue: 'From the rack’s pull-up bar; straight legs up to level, no swinging.' },
  { id: 'hollow-hold', name: 'Hollow hold', primary: ['abs'], secondary: [], needs: BODY, compound: false, cue: 'Lower back pressed down; arms and legs long, just off the floor.' },
  { id: 'mountain-climber', name: 'Mountain climber', primary: ['abs'], secondary: ['deltoids', 'quadriceps'], needs: BODY, compound: false, cue: 'Hands under your shoulders; drive the knees in, one after the other.' },
  { id: 'cable-crunch', name: 'Cable crunch', primary: ['abs'], secondary: [], needs: [['cable_station']], compound: false, cue: 'Kneel, rope by your head, curl down.' },
  { id: 'dead-bug', name: 'Dead bug', primary: ['abs'], secondary: [], needs: BODY, compound: false, cue: 'Lower back pressed into the floor the whole time.' },
  { id: 'side-plank', name: 'Side plank', primary: ['obliques'], secondary: ['abs'], needs: BODY, compound: false, cue: 'Stack your feet, hips high.' },
  { id: 'pallof', name: 'Pallof press', primary: ['obliques', 'abs'], secondary: [], needs: [['cable_station']], compound: false, cue: 'Stand side-on to the cable, press out and resist the twist.' },
  { id: 'woodchop', name: 'Cable woodchop', primary: ['obliques'], secondary: ['abs'], needs: [['cable_station']], compound: false, cue: 'Rotate through the trunk, arms long.' },
  { id: 'bicycle-crunch', name: 'Bicycle crunch', primary: ['obliques', 'abs'], secondary: [], needs: BODY, compound: false, cue: 'Elbow to the opposite knee, the other leg long; slow and controlled.' },
  { id: 'side-bend', name: 'Dumbbell side bend', primary: ['obliques'], secondary: [], needs: [['dumbbells']], compound: false, cue: 'One dumbbell, stand tall; bend straight to the side and back up.' },
  { id: 'russian-twist', name: 'Russian twist', primary: ['obliques'], secondary: ['abs'], needs: [['dumbbells'], []], compound: false, cue: 'Lean back, rotate side to side.' },
  // Finishers
  { id: 'row-intervals', name: 'Rower intervals', primary: [], secondary: ['upper-back', 'quadriceps'], needs: [['rower']], compound: false, cardio: true, cue: '6 × 250 m hard, 1 minute easy between.' },
  { id: 'bike-intervals', name: 'Air bike sprints', primary: [], secondary: ['quadriceps'], needs: [['assault_bike']], compound: false, cardio: true, cue: '8 × 15 seconds all-out, 45 seconds easy.' },
  { id: 'treadmill-sprints', name: 'Treadmill sprints', primary: [], secondary: ['quadriceps', 'hamstring', 'calves'], needs: [['treadmill']], compound: false, cardio: true, cue: '6 × 20 seconds fast, 40 seconds walking; start slower than you think.' },
  { id: 'jumping-jack', name: 'Jumping jacks', primary: [], secondary: ['calves', 'deltoids'], needs: BODY, compound: false, cardio: true, cue: '3 rounds of 40 seconds, 20 seconds easy between.' },
  { id: 'incline-walk', name: 'Incline treadmill walk', primary: [], secondary: ['calves', 'gluteal'], needs: [['treadmill']], compound: false, cardio: true, cue: '10 minutes at a steep incline, brisk pace.' },
];

const BUILT_IN = new Map(EXERCISES.map((exercise) => [exercise.id, exercise]));

// --- Exercises of your own (Pro) -----------------------------------------------

/** The exercises you made (lib/ownExercises.ts keeps them in step with your account), by id. */
const OWN = new Map<string, Exercise>();

/** An exercise of yours as the app uses it: its kit as its one way to do it, compound when it works three or more muscles. */
export function fromOwn(own: OwnExercise): Exercise {
  return {
    id: own.id,
    name: own.name,
    primary: own.primary as Muscle[],
    secondary: own.secondary as Muscle[],
    needs: [own.kit as Kit[]],
    compound: own.primary.length + own.secondary.length >= 3,
    cue: own.cue,
    timed: own.timed,
    ...(own.distance ? { distance: true } : {}),
    ...(own.assisted ? { assisted: true } : {}),
    own: { drawnAs: own.drawnAs, archived: own.archived },
  };
}

/** Puts your exercises beside GymGO's: every lookup by id then finds them. */
export function setOwnExercises(list: readonly Exercise[]): void {
  OWN.clear();
  for (const exercise of list) if (!BUILT_IN.has(exercise.id)) OWN.set(exercise.id, exercise);
}

/** An exercise by id: GymGO's own, else one of yours (a deleted one too, so your history still names it). */
export const exerciseById = (id: string): Exercise | undefined => BUILT_IN.get(id) ?? OWN.get(id);

/** Kit that holds you up rather than loading you: a bar to hang from, a bench to push off. */
const SUPPORT_KIT: ReadonlySet<Kit> = new Set<Kit>(['power_rack', 'bench']);

/**
 * Done with your body weight (a push-up, a pull-up, a bench dip): every way
 * to do it uses nothing, or only something to hang from or push off. Any
 * weight logged on it is added to you, so it reads "+10 kg".
 */
export function addsWeight(exerciseId: string): boolean {
  const exercise = exerciseById(exerciseId);
  return exercise ? exercise.needs.length > 0 && exercise.needs.every((option) => option.every((kit) => SUPPORT_KIT.has(kit))) : false;
}

/** Done with help (an assisted pull-up): its weight is the help, logged below zero, and less is better. */
export const isAssisted = (exerciseId: string): boolean => exerciseById(exerciseId)?.assisted === true;

/** The exercises you made that you can still pick (not deleted), by name. */
export const ownExercises = (): Exercise[] => [...OWN.values()].filter((exercise) => !exercise.own?.archived).sort((a, b) => a.name.localeCompare(b.name));

// --- Generating --------------------------------------------------------------

export type Goal = 'strength' | 'muscle' | 'endurance';
export type Length = 4 | 6 | 8;

export const GOALS: Array<{ id: Goal; label: string }> = [
  { id: 'strength', label: 'Strength' },
  { id: 'muscle', label: 'Build muscle' },
  { id: 'endurance', label: 'Endurance' },
];

export interface PlannedExercise {
  exercise: Exercise;
  sets: number;
  reps: string;
  restSeconds: number;
  /** The kit this plan uses for it ([] = body weight). */
  uses: Kit[];
  /** Every piece of that kit is confirmed at this gym. */
  confirmed: boolean;
  /** The muscle this place in the plan was picked for: a swap keeps to it. */
  muscle?: Muscle;
  /** Its superset or circuit: neighbours sharing a letter (lib/supersets.ts). */
  group?: string;
  /** Your note on it in this plan ("seat on 4"), shown when you train it. */
  note?: string;
  /** The weight to lift, in kilograms, set in the plan. */
  weight?: number;
  /** A target for each set ("12", "10", "8"), when they differ. */
  setReps?: string[];
  /** A weight for each set, in kilograms (60, 70, 80), null for none, when they differ. */
  setWeights?: Array<number | null>;
}

export interface Workout {
  items: PlannedExercise[];
  /** Muscles picked that nothing available could train. */
  uncovered: Muscle[];
}

const DOSE: Record<Goal, { compound: [number, string, number]; isolation: [number, string, number] }> = {
  strength: { compound: [5, '5', 150], isolation: [3, '8', 75] },
  muscle: { compound: [4, '8–10', 90], isolation: [3, '10–15', 60] },
  endurance: { compound: [3, '15–20', 45], isolation: [3, '15–20', 30] },
};

/** Small deterministic random, so "Shuffle" gives a new plan and tests are stable. */
function random(seed: number) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

/** Holds done for a time, and carries done for a distance, rather than for reps. */
const TIMED = new Set(['plank', 'side-plank', 'superman', 'copenhagen', 'wall-sit', 'hollow-hold', 'mountain-climber']);
/** Done for a distance, in metres, with any weight carried or loaded, as a sled push is (not in reps). */
const DISTANCE = new Set(['farmer-carry', 'sled-push']);
/** How far the builder plans each: a carry's walk, a sled's shorter push; 30–40 m for one of yours. */
const DISTANCE_PLAN: Record<string, string> = { 'farmer-carry': '30–40 m', 'sled-push': '15–20 m' };
type Measure = 'reps' | 'time' | 'distance';
const measureOf = (exercise: Exercise): Measure => (TIMED.has(exercise.id) || exercise.timed ? 'time' : DISTANCE.has(exercise.id) || exercise.distance ? 'distance' : 'reps');

/** Holds that can take a weight (a plate on your back in a plank, a dumbbell on your lap in a wall sit). */
const WEIGHTED_HOLDS = new Set(['plank', 'side-plank', 'wall-sit', 'hollow-hold']);

/**
 * Whether a set by the clock can have a weight beside its time: GymGO's
 * holds that take one, and any of your own timed exercises not on a cardio
 * machine. Blank is none, as for a carry.
 */
export function holdsWeight(exerciseId: string): boolean {
  const exercise = exerciseById(exerciseId);
  if (!exercise || measureOf(exercise) !== 'time' || tracksDistance(exerciseId)) return false;
  if (WEIGHTED_HOLDS.has(exercise.id)) return true;
  return !!exercise.own && !exercise.needs.some((option) => option.some((kit) => DISTANCE_MACHINES.includes(kit)));
}

/**
 * How a set of this exercise is logged while you train: reps, a time (a
 * hold, or a cardio finisher such as a rower or bike sprints) or a distance
 * (a carry). From what GymGO knows of the exercise, else from its plan:
 * "30–40 m" is a distance, "30–45 s" (or anything that isn't reps) a time.
 */
export function setMeasure(exerciseId: string, planReps = ''): Measure {
  const exercise = exerciseById(exerciseId);
  if (exercise) {
    const measure = measureOf(exercise);
    if (measure !== 'reps') return measure;
    if (exercise.cardio) return 'time';
  }
  const plan = planReps.trim();
  if (!plan) return 'reps';
  if (/\d\s*m$/.test(plan)) return 'distance';
  return /^\d+(?:\s*[–-]\s*\d+)?$/.test(plan) ? 'reps' : 'time';
}

/** Sets, reps (or a time or distance) and rest for an exercise, as the builder plans it for a goal. */
export function doseFor(exercise: Exercise, goal: Goal): { sets: number; reps: string; restSeconds: number; measure: Measure } {
  const [sets, reps, restSeconds] = DOSE[goal][exercise.compound ? 'compound' : 'isolation'];
  const measure = measureOf(exercise);
  return { sets, reps: measure === 'time' ? (goal === 'endurance' ? '45–60 s' : '30–45 s') : measure === 'distance' ? (DISTANCE_PLAN[exercise.id] ?? '30–40 m') : reps, restSeconds, measure };
}

/** An exercise in a plan: how many sets of what, how long to rest, and the kit it uses. */
function planned(exercise: Exercise, goal: Goal, available: Set<Kit>, confirmed: Set<Kit>, muscle?: Muscle): PlannedExercise {
  const { sets, reps, restSeconds } = doseFor(exercise, goal);
  const uses = wayToDo(exercise, available) ?? [];
  return {
    exercise,
    sets,
    reps,
    restSeconds,
    uses,
    confirmed: uses.every((kit) => confirmed.has(kit)),
    ...(muscle ? { muscle } : {}),
  };
}

/** The first way of doing it that the available kit allows, or null. */
export function wayToDo(exercise: Exercise, available: Set<Kit>): Kit[] | null {
  for (const option of exercise.needs) if (option.every((kit) => available.has(kit))) return option;
  return null;
}

export function generateWorkout(options: {
  muscles: Muscle[];
  available: Kit[];
  /** The subset of `available` that is confirmed at this gym. */
  confirmed: Kit[];
  goal: Goal;
  length: Length;
  seed?: number;
}): Workout {
  const { muscles, goal, length } = options;
  const available = new Set(options.available);
  const confirmed = new Set(options.confirmed);
  const rand = random(options.seed ?? 1);
  if (muscles.length === 0) return { items: [], uncovered: [] };

  const doable = EXERCISES.filter((exercise) => !exercise.cardio && wayToDo(exercise, available));
  const score = (exercise: Exercise, muscle: Muscle) => {
    const way = wayToDo(exercise, available) ?? [];
    let value = rand() * 2;
    if (exercise.primary[0] === muscle) value += 3;
    if (exercise.compound) value += 2;
    // Loaded moves beat body weight when the kit is there.
    if (way.length > 0) value += 1.5;
    // Moves that also hit other picked muscles earn their place.
    value += exercise.primary.filter((item) => item !== muscle && muscles.includes(item)).length;
    return value;
  };

  const chosen: Exercise[] = [];
  const pickedFor = new Map<string, Muscle>();
  const uncovered: Muscle[] = [];
  // Round-robin over the picked muscles until the session is full, so each
  // gets its fair share, big compound moves first.
  const queues = muscles.map((muscle) => ({
    muscle,
    options: doable
      .filter((exercise) => exercise.primary.includes(muscle))
      .map((exercise) => ({ exercise, value: score(exercise, muscle) }))
      .sort((a, b) => b.value - a.value)
      .map((item) => item.exercise),
  }));
  for (const queue of queues) if (queue.options.length === 0) uncovered.push(queue.muscle);

  let added = true;
  while (chosen.length < length && added) {
    added = false;
    for (const queue of queues) {
      if (chosen.length >= length) break;
      const next = queue.options.find((exercise) => !chosen.includes(exercise));
      if (next) {
        chosen.push(next);
        pickedFor.set(next.id, queue.muscle);
        added = true;
      }
    }
  }

  // Compounds first, then isolation, then core.
  const core = (exercise: Exercise) => exercise.primary.every((muscle) => muscle === 'abs' || muscle === 'obliques');
  chosen.sort((a, b) => Number(core(a)) - Number(core(b)) || Number(b.compound) - Number(a.compound));

  const items: PlannedExercise[] = chosen.map((exercise) => planned(exercise, goal, available, confirmed, pickedFor.get(exercise.id)));

  // A conditioning finisher, when there's room and a machine for it.
  if (goal === 'endurance' || length === 8) {
    const finisher = EXERCISES.filter((exercise) => exercise.cardio && wayToDo(exercise, available));
    const pick = finisher[Math.floor(rand() * finisher.length)];
    if (pick) {
      const uses = wayToDo(pick, available) ?? [];
      items.push({ exercise: pick, sets: 1, reps: 'see cue', restSeconds: 0, uses, confirmed: uses.every((kit) => confirmed.has(kit)) });
    }
  }

  return { items, uncovered };
}

// --- Swapping one exercise -----------------------------------------------------

/**
 * What "Swap" puts in an exercise's place (the machine's taken, or it's not
 * there): another move for the same muscle that the kit allows, done the same
 * way (reps, a hold or a carry) and not already in the plan. The moves for a
 * muscle stand in a fixed order, closest first (the muscle as the main one,
 * then the same kind of move), and each tap takes the next one along, coming
 * back round to where it started. Null when there's no other.
 */
export function swapFor(
  items: ReadonlyArray<{ exerciseId: string; muscle?: Muscle }>,
  index: number,
  available: Kit[],
): Exercise | null {
  const item = items[index];
  const current = item ? exerciseById(item.exerciseId) : undefined;
  if (!item || !current) return null;
  const muscle = item.muscle ?? current.primary[0]!;
  const kit = new Set(available);
  const ring = EXERCISES.filter(
    (exercise) =>
      Boolean(exercise.cardio) === Boolean(current.cardio) &&
      measureOf(exercise) === measureOf(current) &&
      exercise.primary.includes(muscle) &&
      (exercise.id === current.id || wayToDo(exercise, kit) !== null),
  ).sort(
    (a, b) =>
      Number(b.primary[0] === muscle) - Number(a.primary[0] === muscle) ||
      Number(b.compound === current.compound) - Number(a.compound === current.compound) ||
      a.name.localeCompare(b.name),
  );
  const at = ring.findIndex((exercise) => exercise.id === current.id);
  const taken = new Set(items.filter((_, other) => other !== index).map((other) => other.exerciseId));
  for (let step = 1; step < ring.length; step += 1) {
    const next = ring[(at + step) % ring.length]!;
    if (!taken.has(next.id)) return next;
  }
  return null;
}

/** The plan with one exercise swapped for the next one along (see swapFor), or as it was when there's none. */
export function swapInWorkout(workout: Workout, index: number, options: { available: Kit[]; confirmed: Kit[]; goal: Goal }): Workout {
  const items = workout.items.map((item) => ({ exerciseId: item.exercise.id, muscle: item.muscle }));
  const next = swapFor(items, index, options.available);
  const item = workout.items[index];
  if (!next || !item) return workout;
  const muscle = item.muscle ?? item.exercise.primary[0];
  const replacement = item.exercise.cardio
    ? { ...item, exercise: next, uses: wayToDo(next, new Set(options.available)) ?? [], confirmed: (wayToDo(next, new Set(options.available)) ?? []).every((kit) => options.confirmed.includes(kit)) }
    : { ...planned(next, options.goal, new Set(options.available), new Set(options.confirmed), muscle), ...(item.group ? { group: item.group } : {}) };
  return { ...workout, items: workout.items.map((other, at) => (at === index ? replacement : other)) };
}

/** Plain-text version for sharing. */
export function workoutText(workout: Workout, gymName: string | null): string {
  const lines = workout.items.map(
    (item, index) =>
      `${index + 1}. ${item.exercise.name}: ${item.exercise.cardio ? item.exercise.cue : `${item.sets} × ${item.reps}, rest ${item.restSeconds} s`}`,
  );
  return [`Workout${gymName ? ` at ${gymName}` : ''} (made with GymGO)`, ...lines].join('\n');
}
