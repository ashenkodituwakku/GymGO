/**
 * Search in Profile, the settings hub, as iPhone Settings has: every row on
 * Profile and the settings one level down (Workout settings, each part of
 * Appearance, your account, reminders), found by its name, where it lives
 * or the words people use for it ("dark mode", "vibration", "1RM").
 *
 * A switch is shown as a switch in the results, so it can be flipped there;
 * anything else opens where it lives (Appearance at the right part of it).
 *
 * No React Native here, so it is unit-tested in Node.
 */

import type { IconName } from '../components/Icon';

/** A setting that's a switch: one of your settings (lib/app-state.tsx), or Google content's own. */
export type SettingSwitch = 'haptics' | 'sounds' | 'location' | 'gymPal' | 'demo' | 'rpe' | 'sameWorkoutPrevious' | 'autoRest' | 'countIn' | 'scrollNext' | 'keepAwake' | 'google';

/** What Profile does with one that isn't a page to open. */
export type SettingAction = 'pro' | 'manage' | 'gymPal' | 'yourWorkouts' | 'facts' | 'sources' | 'copyright' | 'privacyChoices' | 'terms' | 'privacy' | 'refunds' | 'community';

export type SettingGo = { route: string; params?: Record<string, string> } | { action: SettingAction } | { toggle: SettingSwitch };

/** When it's there to find: as Profile itself shows its rows. */
export type SettingNeed = 'signedIn' | 'phone' | 'full' | 'moderator' | 'subscribed' | 'gymPalOn' | 'privacyChoices';

export interface SettingEntry {
  id: string;
  title: string;
  /** Where it lives, under its name in the results. */
  where: string;
  /** Other words it's searched by. */
  words?: string[];
  /** Its icon and tile colour, as on its own row (components/ios.tsx TILE keys). */
  icon: IconName;
  tile: 'indigo' | 'green' | 'orange' | 'red' | 'blue' | 'teal' | 'grey' | 'pink';
  go: SettingGo;
  needs?: SettingNeed[];
}

const PROFILE = 'Profile';
const WORKOUTS = 'Profile › Workouts';
const APPEARANCE = 'Profile › Appearance';
const ACCOUNT = 'Profile › Account';

const look = (section: string) => ({ route: '/appearance', params: { section } });

export const SETTINGS: readonly SettingEntry[] = [
  // Settings on Profile itself.
  { id: 'country', title: 'Country', where: PROFILE, words: ['region', 'home', 'where gyms are'], icon: 'globe', tile: 'blue', go: { route: '/country' } },
  { id: 'appearance', title: 'Appearance', where: PROFILE, words: ['theme', 'display'], icon: 'palette', tile: 'indigo', go: { route: '/appearance' } },
  { id: 'reminders', title: 'Reminders', where: PROFILE, words: ['notifications', 'nudge', 'training days', 'alerts'], icon: 'bell', tile: 'red', go: { route: '/reminders' }, needs: ['phone'] },
  { id: 'haptics', title: 'Haptics', where: PROFILE, words: ['vibration', 'vibrate', 'taps', 'buzz'], icon: 'haptics', tile: 'pink', go: { toggle: 'haptics' } },
  { id: 'sounds', title: 'Sounds', where: PROFILE, words: ['audio', 'chime', 'beep', 'noise', 'mute'], icon: 'sound', tile: 'orange', go: { toggle: 'sounds' } },
  { id: 'workout-settings', title: 'Workout settings', where: PROFILE, words: ['workouts', 'training settings'], icon: 'workout', tile: 'green', go: { route: '/workout-settings' } },
  { id: 'location', title: 'Location', where: PROFILE, words: ['gps', 'nearby', 'where I am', 'privacy'], icon: 'locate', tile: 'blue', go: { toggle: 'location' } },
  { id: 'gympal', title: 'GymPal', where: PROFILE, words: ['ai', 'assistant', 'chat', 'chatbot'], icon: 'sparkle', tile: 'indigo', go: { toggle: 'gymPal' } },
  { id: 'google', title: 'Google content', where: PROFILE, words: ['street view', 'google photos', 'maps photos'], icon: 'globe', tile: 'blue', go: { toggle: 'google' } },
  { id: 'demo', title: 'Demo mode', where: PROFILE, words: ['made-up gyms', 'sample', 'example'], icon: 'flask', tile: 'orange', go: { toggle: 'demo' }, needs: ['full'] },

  // Workout settings.
  { id: 'rest-default', title: 'Rest for exercises you add', where: WORKOUTS, words: ['rest timer', 'default rest', 'rest time'], icon: 'timer', tile: 'blue', go: { route: '/workout-settings' } },
  { id: 'auto-rest', title: 'Start rest after each set', where: WORKOUTS, words: ['rest timer', 'automatic rest', 'auto start'], icon: 'play', tile: 'green', go: { toggle: 'autoRest' } },
  { id: 'rpe', title: 'RPE on sets', where: WORKOUTS, words: ['effort', 'how hard', 'reps in reserve', 'rir', 'intensity'], icon: 'flame', tile: 'orange', go: { toggle: 'rpe' } },
  { id: 'same-workout', title: 'Last time from the same workout', where: WORKOUTS, words: ['previous', 'last time', 'history'], icon: 'history', tile: 'indigo', go: { toggle: 'sameWorkoutPrevious' } },
  { id: 'count-in', title: 'Count in timed holds', where: WORKOUTS, words: ['countdown', '3 2 1', 'stopwatch', 'plank', 'hold'], icon: 'clock', tile: 'pink', go: { toggle: 'countIn' } },
  { id: 'scroll-next', title: 'Scroll to the next exercise', where: WORKOUTS, words: ['auto scroll', 'superset', 'next exercise'], icon: 'list', tile: 'teal', go: { toggle: 'scrollNext' } },
  { id: 'warm-ups', title: 'Warm-ups', where: WORKOUTS, words: ['warm up', 'warmup', 'ramp', 'quick', 'thorough'], icon: 'thermometer', tile: 'green', go: { route: '/workout-settings' } },
  { id: 'weight-unit', title: 'Weight', where: WORKOUTS, words: ['kg', 'kilograms', 'lb', 'lbs', 'pounds', 'units'], icon: 'plates', tile: 'indigo', go: { route: '/workout-settings' } },
  { id: 'length-unit', title: 'Body measurements unit', where: WORKOUTS, words: ['cm', 'centimetres', 'centimeters', 'inches', 'in', 'units', 'tape'], icon: 'body', tile: 'pink', go: { route: '/workout-settings' } },
  { id: 'week-start', title: 'First day of the week', where: WORKOUTS, words: ['week starts', 'monday', 'sunday', 'saturday', 'calendar', 'streak'], icon: 'calendar', tile: 'blue', go: { route: '/workout-settings' } },
  { id: 'distance', title: 'Distance', where: WORKOUTS, words: ['km', 'kilometres', 'kilometers', 'miles', 'units', 'treadmill', 'pace'], icon: 'map', tile: 'green', go: { route: '/workout-settings' } },
  { id: 'keep-awake', title: 'Keep the screen on', where: WORKOUTS, words: ['screen lock', 'sleep', 'awake', 'auto-lock', 'display'], icon: 'sunrise', tile: 'orange', go: { toggle: 'keepAwake' } },

  // Appearance, each part of it.
  { id: 'mode', title: 'Light or dark', where: APPEARANCE, words: ['dark mode', 'light mode', 'night', 'automatic', 'theme'], icon: 'moon', tile: 'indigo', go: { route: '/appearance', params: { section: 'mode' } } },
  { id: 'dark', title: 'Dark mode', where: APPEARANCE, words: ['black', 'dim', 'oled', 'night'], icon: 'moon', tile: 'grey', go: look('dark') },
  { id: 'layout', title: 'Layout', where: APPEARANCE, words: ['sidebar', 'tab bar', 'menu', 'navigation'], icon: 'menu', tile: 'blue', go: look('layout') },
  { id: 'text', title: 'Text size', where: APPEARANCE, words: ['font', 'bigger text', 'larger text', 'bold text', 'type'], icon: 'note', tile: 'grey', go: look('text') },
  { id: 'motion', title: 'Reduce motion', where: APPEARANCE, words: ['animations', 'motion', 'movement'], icon: 'refresh', tile: 'teal', go: look('motion') },
  { id: 'look', title: 'Look', where: APPEARANCE, words: ['style', 'frost', 'liquid', 'minimal', 'soft', 'paper', 'material', 'neon', 'terminal', '8-bit', 'classic', 'comic', 'daylight', 'sky', 'aurora', 'titanium', 'onyx', 'blueprint', 'clay', 'retro', 'dots', 'theme'], icon: 'palette', tile: 'pink', go: look('look') },
  { id: 'corners', title: 'Corners', where: APPEARANCE, words: ['rounded', 'square', 'shape'], icon: 'cards', tile: 'grey', go: look('corners') },
  { id: 'glass', title: 'Liquid Glass', where: APPEARANCE, words: ['glass', 'blur', 'transparency', 'frosted'], icon: 'eye', tile: 'blue', go: look('glass') },
  { id: 'accent', title: 'Accent colour', where: APPEARANCE, words: ['color', 'colour', 'theme colour', 'rainbow', 'camo', 'tint'], icon: 'palette', tile: 'indigo', go: look('accent') },
  { id: 'map-style', title: 'Map style', where: APPEARANCE, words: ['map', 'muted', 'deep blue', 'classic map'], icon: 'map', tile: 'green', go: look('map') },
  { id: 'celebrations', title: 'Celebrations', where: APPEARANCE, words: ['confetti', 'fireworks', 'records', 'party'], icon: 'confetti', tile: 'orange', go: look('celebrations') },
  { id: 'sound-pack', title: 'Sound pack', where: APPEARANCE, words: ['sounds', 'marimba', 'tones'], icon: 'music', tile: 'red', go: look('sounds') },
  { id: 'clock', title: 'Clock', where: APPEARANCE, words: ['24-hour', '12-hour', 'time format', 'am pm'], icon: 'clock', tile: 'grey', go: look('clock') },
  { id: 'gympal-button', title: 'GymPal’s button', where: APPEARANCE, words: ['assistant button', 'left', 'right', 'hide gympal', 'edge tab'], icon: 'sparkle', tile: 'indigo', go: look('gympal') },

  // Your account.
  { id: 'account', title: 'Account', where: PROFILE, words: ['profile', 'my details', 'sign in'], icon: 'person', tile: 'indigo', go: { route: '/account' }, needs: ['signedIn'] },
  { id: 'name', title: 'Name', where: ACCOUNT, words: ['display name', 'username', 'nickname'], icon: 'person', tile: 'indigo', go: { route: '/account' }, needs: ['signedIn'] },
  { id: 'email', title: 'Email', where: ACCOUNT, words: ['email address', 'mail'], icon: 'mail', tile: 'blue', go: { route: '/account' }, needs: ['signedIn'] },
  { id: 'picture', title: 'Profile picture', where: ACCOUNT, words: ['avatar', 'photo of me', 'picture'], icon: 'photo', tile: 'pink', go: { route: '/account' }, needs: ['signedIn'] },
  { id: 'password', title: 'Password', where: ACCOUNT, words: ['change password', 'signing in', 'security'], icon: 'key', tile: 'grey', go: { route: '/account' }, needs: ['signedIn'] },
  { id: 'download', title: 'Download my data', where: ACCOUNT, words: ['export', 'my data', 'privacy', 'gdpr'], icon: 'download', tile: 'blue', go: { route: '/account' }, needs: ['signedIn'] },
  { id: 'delete-account', title: 'Delete account', where: ACCOUNT, words: ['remove account', 'close account', 'erase'], icon: 'trash', tile: 'red', go: { route: '/account' }, needs: ['signedIn'] },
  { id: 'sign-out', title: 'Sign out', where: ACCOUNT, words: ['log out', 'logout', 'sign off'], icon: 'signOut', tile: 'grey', go: { route: '/account' }, needs: ['signedIn'] },

  // Pro.
  { id: 'pro', title: 'GymGO Pro', where: PROFILE, words: ['upgrade', 'subscription', 'plans', 'premium', 'price'], icon: 'crown', tile: 'indigo', go: { action: 'pro' }, needs: ['full'] },
  { id: 'manage', title: 'Manage subscription', where: PROFILE, words: ['cancel', 'billing', 'payment', 'change plan', 'subscription'], icon: 'settings', tile: 'grey', go: { action: 'manage' }, needs: ['subscribed'] },

  // Training.
  { id: 'progress', title: 'Progress', where: PROFILE, words: ['log', 'records', 'streak', 'history', 'stats'], icon: 'chart', tile: 'green', go: { route: '/progress' } },
  { id: 'goals', title: 'Goals', where: PROFILE, words: ['lift goal', 'target', 'aim', '100 kg', 'pace'], icon: 'target', tile: 'red', go: { route: '/goals' } },
  { id: 'checkup', title: 'Check-up', where: PROFILE, words: ['plateau', 'stalled', 'levelled off', 'review my training', 'what’s working', 'neglected muscles'], icon: 'compare', tile: 'teal', go: { route: '/checkup' } },
  { id: 'your-workouts', title: 'Your workouts', where: PROFILE, words: ['as friends see them', 'my weeks'], icon: 'workout', tile: 'indigo', go: { action: 'yourWorkouts' }, needs: ['signedIn'] },
  { id: 'calendar', title: 'Calendar', where: PROFILE, words: ['days trained', 'month', 'year in review'], icon: 'calendar', tile: 'red', go: { route: '/calendar' }, needs: ['signedIn'] },
  { id: 'globe', title: 'Around the world', where: PROFILE, words: ['globe', '3d', 'cities', 'world map', 'countries'], icon: 'globe', tile: 'blue', go: { route: '/globe' } },
  { id: 'medals', title: 'Your medals', where: PROFILE, words: ['milestones', 'badges', 'achievements', 'awards', '3d'], icon: 'trophy', tile: 'orange', go: { route: '/medals' }, needs: ['signedIn'] },
  { id: 'muscles', title: 'Muscle map', where: PROFILE, words: ['3d', 'body', 'muscles', 'anatomy', 'last trained'], icon: 'body', tile: 'indigo', go: { route: '/muscles' } },
  { id: 'skyline', title: 'Your skyline', where: PROFILE, words: ['3d', 'city', 'my year', 'year in 3d', 'towers'], icon: 'chart', tile: 'indigo', go: { route: '/skyline' }, needs: ['signedIn'] },
  { id: 'lifetime', title: 'Lifetime', where: PROFILE, words: ['totals', 'all time', 'every kilo'], icon: 'trophy', tile: 'pink', go: { route: '/lifetime' }, needs: ['full'] },
  { id: 'my-workouts', title: 'My workouts', where: PROFILE, words: ['routines', 'saved workouts', 'folders', 'templates'], icon: 'workout', tile: 'orange', go: { route: '/workouts' } },
  { id: 'programme', title: 'Training programme', where: PROFILE, words: ['program', 'plan', 'weeks', 'deload'], icon: 'calendar', tile: 'blue', go: { route: '/programme' } },
  { id: 'visits', title: 'Planned visits', where: PROFILE, words: ['plan a visit', 'calendar', 'what to ask', 'pack', 'booking'], icon: 'calendar', tile: 'blue', go: { route: '/visits' } },
  { id: 'meet', title: 'Meet in the middle', where: PROFILE, words: ['halfway', 'friend', 'between us', 'meet up'], icon: 'people', tile: 'teal', go: { route: '/meet' } },
  { id: 'spend', title: 'What you pay', where: PROFILE, words: ['cost', 'money', 'spending', 'price per visit'], icon: 'money', tile: 'green', go: { route: '/spend' } },
  { id: 'photos', title: 'Progress photos', where: PROFILE, words: ['pictures', 'body photos', 'before and after'], icon: 'photo', tile: 'pink', go: { route: '/photos' } },
  { id: 'challenges', title: 'Monthly challenge', where: PROFILE, words: ['challenge', 'training days'], icon: 'target', tile: 'red', go: { route: '/challenges' }, needs: ['full'] },
  { id: 'exercises', title: 'Exercises', where: PROFILE, words: ['library', 'how to', 'movements'], icon: 'book', tile: 'indigo', go: { route: '/exercises' } },
  { id: 'plates', title: 'Plate calculator', where: PROFILE, words: ['plates', 'bar', 'barbell', 'load', 'warm-up', 'your gym’s plates'], icon: 'plates', tile: 'teal', go: { route: '/plates' } },
  { id: 'strength', title: '1-rep max', where: PROFILE, words: ['one rep max', '1rm', 'percentages', 'strength'], icon: 'target', tile: 'blue', go: { route: '/strength' } },
  { id: 'rep-counter', title: 'Count my reps', where: PROFILE, words: ['camera', 'rep counter', 'count', 'reps', 'tempo', 'video', 'form', 'bar path'], icon: 'eye', tile: 'indigo', go: { route: '/rep-counter' } },
  { id: 'warm-up', title: 'Guided warm-up', where: PROFILE, words: ['warm up', 'before training', 'mobility', 'loosen up'], icon: 'flame', tile: 'orange', go: { route: '/warm-up' } },
  { id: 'timer', title: 'Interval timer', where: PROFILE, words: ['tabata', 'emom', 'hiit', 'intervals'], icon: 'timer', tile: 'red', go: { route: '/timer' } },
  { id: 'measurements', title: 'Body measurements', where: 'Profile › Progress', words: ['body weight', 'weigh-in', 'waist', 'body fat'], icon: 'body', tile: 'teal', go: { route: '/measurements' } },
  { id: 'log-past', title: 'Log a past workout', where: 'Profile › Progress', words: ['forgot to log', 'add a workout', 'missed', 'manual', 'yesterday', 'backdate'], icon: 'calendar', tile: 'green', go: { route: '/session-edit' }, needs: ['signedIn'] },
  { id: 'import', title: 'Import workouts', where: 'Profile › Progress', words: ['csv', 'another app', 'transfer', 'bring my log'], icon: 'download', tile: 'blue', go: { route: '/import' }, needs: ['signedIn'] },

  // Your gyms.
  { id: 'saved', title: 'Saved gyms', where: PROFILE, words: ['saved', 'favourites', 'favorites', 'bookmarks'], icon: 'saved', tile: 'orange', go: { route: '/saved' } },
  { id: 'collection', title: 'Collection', where: PROFILE, words: ['cards', 'check-ins', 'collected gyms'], icon: 'cards', tile: 'orange', go: { route: '/collection' } },
  { id: 'trips', title: 'Trips', where: PROFILE, words: ['travel', 'holiday', 'visitors'], icon: 'globe', tile: 'blue', go: { route: '/trips' } },
  { id: 'compare', title: 'Compare', where: PROFILE, words: ['side by side', 'compare gyms'], icon: 'compare', tile: 'teal', go: { route: '/compare' } },

  // Friends.
  { id: 'feed', title: 'Feed', where: PROFILE, words: ['friends’ workouts', 'likes', 'comments', 'share workouts'], icon: 'workout', tile: 'orange', go: { route: '/feed' }, needs: ['full'] },
  { id: 'friends', title: 'Friends', where: PROFILE, words: ['add friend', 'friend code', 'invite'], icon: 'people', tile: 'indigo', go: { route: '/friends' }, needs: ['full'] },
  { id: 'leaderboard', title: 'Leaderboard', where: PROFILE, words: ['ranking', 'most gyms'], icon: 'trophy', tile: 'teal', go: { route: '/leaderboard' }, needs: ['full'] },
  { id: 'moderation', title: 'Moderation', where: PROFILE, words: ['reviews', 'reports', 'queue'], icon: 'check', tile: 'red', go: { route: '/moderation' }, needs: ['moderator'] },

  // About and help.
  { id: 'facts', title: 'How we check facts', where: 'Profile › About GymGO', words: ['accuracy', 'confirmed', 'sources'], icon: 'good', tile: 'green', go: { action: 'facts' } },
  { id: 'sources', title: 'Where the data comes from', where: 'Profile › About GymGO', words: ['data', 'openstreetmap', 'credits', 'licences'], icon: 'source', tile: 'indigo', go: { action: 'sources' } },
  { id: 'ask-gympal', title: 'Ask GymPal', where: 'Profile › About GymGO', words: ['help', 'question', 'assistant'], icon: 'sparkle', tile: 'indigo', go: { action: 'gymPal' }, needs: ['gymPalOn'] },
  { id: 'report-bug', title: 'Report a bug', where: 'Profile › About GymGO', words: ['feedback', 'problem', 'broken', 'contact', 'support', 'help'], icon: 'bug', tile: 'red', go: { route: '/report-bug', params: { from: 'Profile' } }, needs: ['full'] },

  // Legal.
  { id: 'terms', title: 'Terms of Service', where: 'Profile › Legal', words: ['terms', 'conditions', 'legal'], icon: 'source', tile: 'grey', go: { action: 'terms' } },
  { id: 'privacy', title: 'Privacy Policy', where: 'Profile › Legal', words: ['privacy', 'data', 'legal'], icon: 'lock', tile: 'grey', go: { action: 'privacy' } },
  { id: 'privacy-choices', title: 'Privacy choices', where: 'Profile › Legal', words: ['ads', 'consent', 'tracking'], icon: 'lock', tile: 'grey', go: { action: 'privacyChoices' }, needs: ['privacyChoices'] },
  { id: 'refunds', title: 'Refunds and Cancelling', where: 'Profile › Legal', words: ['refund', 'cancel', 'money back'], icon: 'refresh', tile: 'grey', go: { action: 'refunds' } },
  { id: 'community', title: 'Community Guidelines', where: 'Profile › Legal', words: ['rules', 'reviews', 'reporting'], icon: 'people', tile: 'grey', go: { action: 'community' } },
  { id: 'copyright', title: 'Copyright and takedowns', where: 'Profile › Legal', words: ['copyright', 'takedown', 'dmca'], icon: 'photo', tile: 'grey', go: { action: 'copyright' }, needs: ['full'] },
];

/** What this person has, for what's there to find (as Profile shows its own rows). */
export type SettingContext = Partial<Record<SettingNeed, boolean>>;

const words = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’']/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/**
 * The settings that match what's typed, best first: every word typed starts
 * a word of the setting's name, where it lives or the words it's found by.
 * A name that starts with what's typed comes first, then a name that has
 * every word, then the rest, each in Profile's own order.
 */
export function searchSettings(query: string, context: SettingContext = {}, entries: readonly SettingEntry[] = SETTINGS, limit = 24): SettingEntry[] {
  const typed = words(query);
  if (typed.length === 0) return [];
  const phrase = typed.join(' ');
  const scored: Array<{ entry: SettingEntry; score: number; at: number }> = [];
  entries.forEach((entry, at) => {
    if (entry.needs?.some((need) => !context[need])) return;
    const name = words(entry.title);
    const known = [...name, ...words(entry.where), ...(entry.words ?? []).flatMap(words)];
    if (!typed.every((word) => known.some((item) => item.startsWith(word)))) return;
    const score = name.join(' ').startsWith(phrase)
      ? 0
      : typed.every((word) => name.some((item) => item.startsWith(word)))
        ? 1
        : (entry.words ?? []).some((other) => words(other).join(' ').startsWith(phrase))
          ? 2
          : 3;
    scored.push({ entry, score, at });
  });
  return scored
    .sort((a, b) => a.score - b.score || a.at - b.at)
    .slice(0, limit)
    .map((item) => item.entry);
}
