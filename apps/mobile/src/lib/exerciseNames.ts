/**
 * Other names people use for GymGO's exercises, for search (the exercise
 * library, the picker in a workout, the builder) and for matching another
 * app's export (lib/importLog.ts). "RDL" finds Romanian deadlift,
 * "military press" Standing overhead press, "star jumps" Jumping jacks.
 *
 * Only names that mean the same move, or near enough that you'd want it
 * offered. No React Native here, so it is unit-tested in Node.
 */

export const OTHER_NAMES: Readonly<Record<string, readonly string[]>> = {
  'bench-press': ['flat bench press', 'bb bench'],
  'db-bench': ['flat dumbbell press', 'db bench'],
  'incline-db': ['incline dumbbell bench press', 'incline db press'],
  'smith-bench': ['smith bench'],
  'cable-fly': ['cable crossover', 'chest fly', 'pec fly'],
  'push-up': ['press-up', 'pushup'],
  'incline-bench': ['incline bench'],
  ohp: ['military press', 'ohp', 'barbell shoulder press', 'overhead press'],
  'db-shoulder': ['dumbbell overhead press', 'db shoulder press'],
  'lateral-raise': ['side raise', 'lat raise', 'side lateral raise'],
  'rear-delt-fly': ['reverse fly', 'rear delt raise'],
  'db-curl': ['bicep curl', 'biceps curl', 'db curl'],
  'bb-curl': ['bicep curl', 'biceps curl', 'bb curl'],
  pushdown: ['triceps pressdown', 'tricep pushdown', 'rope pushdown'],
  'overhead-ext': ['overhead triceps extension', 'french press'],
  'close-grip': ['cgbp'],
  'skull-crusher': ['skullcrusher', 'lying triceps extension', 'french press'],
  'bench-dip': ['triceps dip', 'tricep dip'],
  'farmer-carry': ['farmers walk', 'farmer walk', 'loaded carry'],
  pulldown: ['lat pull', 'pull-down'],
  'pull-up': ['pullup'],
  'chin-up': ['chinup'],
  'cable-row': ['seated row', 'low row'],
  'db-row': ['dumbbell row', 'single-arm row', 'db row'],
  'bb-row': ['bent-over row', 'pendlay row', 'bb row'],
  'straight-arm-pulldown': ['cable pullover', 'straight-arm pushdown'],
  'inverted-row': ['australian pull-up', 'body row'],
  deadlift: ['conventional deadlift'],
  rdl: ['rdl', 'stiff-leg deadlift', 'sldl'],
  'single-leg-rdl': ['single-leg deadlift', 'sl rdl'],
  superman: ['back extension hold'],
  'back-squat': ['high-bar squat', 'low-bar squat'],
  'split-squat': ['rear-foot elevated split squat', 'rfess', 'bss'],
  lunge: ['lunges'],
  'step-up': ['box step-up'],
  'wall-sit': ['wall squat'],
  'air-squat': ['air squat', 'bodyweight squat'],
  'hip-thrust': ['glute thrust'],
  'glute-bridge': ['hip bridge'],
  'cable-kickback': ['glute kickback'],
  'cable-abduction': ['hip abduction', 'abductor'],
  nordic: ['nordic hamstring curl'],
  'sumo-squat': ['plie squat'],
  copenhagen: ['adductor plank'],
  'calf-raise': ['calf raises'],
  'sled-push': ['prowler push'],
  plank: ['front plank', 'forearm plank'],
  'hanging-leg-raise': ['hlr'],
  'hollow-hold': ['hollow body hold'],
  'cable-crunch': ['kneeling cable crunch', 'rope crunch'],
  'dead-bug': ['deadbug'],
  pallof: ['anti-rotation press'],
  woodchop: ['wood chop', 'wood chopper'],
  'jumping-jack': ['star jumps'],
};

/**
 * Words that should offer an exercise in a search but don't name it: a run
 * in a search is worth offering Treadmill sprints, but a run in another
 * app's export may have been outdoors, so these never match an import.
 */
export const SEARCH_WORDS: Readonly<Record<string, readonly string[]>> = {
  'row-intervals': ['rowing machine', 'erg'],
  'bike-intervals': ['fan bike', 'assault bike'],
  'treadmill-sprints': ['running'],
  'incline-walk': ['walking'],
};

/** What else finds an exercise in a search: its other names and its search words. */
export function otherNames(exerciseId: string): readonly string[] {
  return [...(OTHER_NAMES[exerciseId] ?? []), ...(SEARCH_WORDS[exerciseId] ?? [])];
}
