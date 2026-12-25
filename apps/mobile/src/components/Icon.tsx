/**
 * Icons: SF Symbols on iPhone, Material Symbols on Android and web.
 *
 * Each name is chosen per platform so the app speaks each platform's own
 * visual language — a native iOS user sees the same glyphs as in Maps, an
 * Android user sees Material's — rather than one foreign icon set everywhere.
 */

import { SymbolGlyph, type GlyphName, type GlyphWeight } from './SymbolGlyph';
import { Platform, View } from 'react-native';
import { iconMotion } from '@/lib/iconHover';
import { useSwapIn } from './motion';
import { PIcon } from './PIcon';

/**
 * Off and on drawn by Phosphor away from iPhone: Material Symbols' font (on
 * Android and the web) has only the outline, so "bookmark" and
 * "bookmark_border" came out the same and a saved gym looked unsaved.
 */
const FILLED_PAIRS = { save: false, saved: true } as const;

type SymbolName = GlyphName;

const ICONS = {
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  locate: { ios: 'location.fill', android: 'near_me', web: 'near_me' },
  filters: { ios: 'slider.horizontal.3', android: 'tune', web: 'tune' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  bell: { ios: 'bell.fill', android: 'notifications', web: 'notifications' },
  directions: { ios: 'arrow.triangle.turn.up.right.diamond.fill', android: 'directions', web: 'directions' },
  call: { ios: 'phone.fill', android: 'call', web: 'call' },
  website: { ios: 'safari.fill', android: 'language', web: 'language' },
  /** Opens somewhere outside GymGO (another app or site). */
  external: { ios: 'arrow.up.right.square', android: 'open_in_new', web: 'open_in_new' },
  save: { ios: 'bookmark', android: 'bookmark_border', web: 'bookmark_border' },
  saved: { ios: 'bookmark.fill', android: 'bookmark', web: 'bookmark' },
  gym: { ios: 'dumbbell.fill', android: 'fitness_center', web: 'fitness_center' },
  good: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  maybe: { ios: 'exclamationmark.circle.fill', android: 'error', web: 'error' },
  no: { ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' },
  clock: { ios: 'clock.fill', android: 'schedule', web: 'schedule' },
  wallet: { ios: 'creditcard.fill', android: 'payments', web: 'payments' },
  door: { ios: 'door.left.hand.open', android: 'door_open', web: 'door_open' },
  photo: { ios: 'photo.on.rectangle', android: 'photo_library', web: 'photo_library' },
  people: { ios: 'person.2.fill', android: 'group', web: 'group' },
  chevron: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  chevronBack: { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' },
  info: { ios: 'info.circle.fill', android: 'info', web: 'info' },
  sparkle: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' },
  send: { ios: 'arrow.up', android: 'arrow_upward', web: 'arrow_upward' },
  mic: { ios: 'mic.fill', android: 'mic', web: 'mic' },
  pin: { ios: 'mappin.circle.fill', android: 'location_on', web: 'location_on' },
  fit: { ios: 'arrow.up.left.and.arrow.down.right', android: 'fit_screen', web: 'fit_screen' },
  expand: { ios: 'arrow.up.left.and.arrow.down.right', android: 'open_in_full', web: 'open_in_full' },
  collapse: { ios: 'arrow.down.right.and.arrow.up.left', android: 'close_fullscreen', web: 'close_fullscreen' },
  gem: { ios: 'diamond.fill', android: 'diamond', web: 'diamond' },
  cards: { ios: 'rectangle.portrait.on.rectangle.portrait.angled.fill', android: 'style', web: 'style' },
  account: { ios: 'person.crop.circle.fill', android: 'account_circle', web: 'account_circle' },
  signOut: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
  star: { ios: 'star.fill', android: 'star', web: 'star' },
  cloud: { ios: 'icloud.fill', android: 'cloud', web: 'cloud' },
  offline: { ios: 'icloud.slash.fill', android: 'cloud_off', web: 'cloud_off' },
  source: { ios: 'link', android: 'link', web: 'link' },
  home: { ios: 'house.fill', android: 'home', web: 'home' },
  map: { ios: 'map.fill', android: 'map', web: 'map' },
  share: { ios: 'square.and.arrow.up', android: 'share', web: 'ios_share' },
  sort: { ios: 'arrow.up.arrow.down', android: 'swap_vert', web: 'swap_vert' },
  compare: { ios: 'rectangle.split.3x1', android: 'view_column', web: 'view_column' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  settings: { ios: 'gearshape.fill', android: 'settings', web: 'settings' },
  history: { ios: 'clock.arrow.circlepath', android: 'history', web: 'history' },
  back: { ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' },
  workout: { ios: 'figure.strengthtraining.traditional', android: 'exercise', web: 'exercise' },
  shuffle: { ios: 'shuffle', android: 'shuffle', web: 'shuffle' },
  mail: { ios: 'envelope.fill', android: 'mail', web: 'mail' },
  bug: { ios: 'ladybug.fill', android: 'bug_report', web: 'bug_report' },
  crown: { ios: 'crown.fill', android: 'workspace_premium', web: 'workspace_premium' },
  sunrise: { ios: 'sunrise.fill', android: 'wb_twilight', web: 'wb_twilight' },
  moon: { ios: 'moon.stars.fill', android: 'bedtime', web: 'bedtime' },
  money: { ios: 'dollarsign.circle.fill', android: 'payments', web: 'payments' },
  trash: { ios: 'trash.fill', android: 'delete', web: 'delete' },
  google: { ios: 'magnifyingglass.circle.fill', android: 'travel_explore', web: 'travel_explore' },
  book: { ios: 'books.vertical.fill', android: 'menu_book', web: 'menu_book' },
  facilities: { ios: 'shower.fill', android: 'shower', web: 'shower' },
  refresh: { ios: 'arrow.counterclockwise', android: 'restart_alt', web: 'restart_alt' },
  globe: { ios: 'globe', android: 'public', web: 'public' },
  bolt: { ios: 'bolt.fill', android: 'bolt', web: 'bolt' },
  sound: { ios: 'speaker.wave.2.fill', android: 'volume_up', web: 'volume_up' },
  body: { ios: 'figure.arms.open', android: 'accessibility_new', web: 'accessibility_new' },
  list: { ios: 'list.bullet', android: 'list', web: 'list' },
  folder: { ios: 'folder.fill', android: 'folder', web: 'folder' },
  copy: { ios: 'doc.on.doc', android: 'content_copy', web: 'content_copy' },
  menu: { ios: 'line.3.horizontal', android: 'menu', web: 'menu' },
  more: { ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' },
  pencil: { ios: 'pencil', android: 'edit', web: 'edit' },
  thumbsUp: { ios: 'hand.thumbsup.fill', android: 'thumb_up', web: 'thumb_up' },
  flask: { ios: 'flask.fill', android: 'science', web: 'science' },
  calendar: { ios: 'calendar', android: 'event', web: 'event' },
  download: { ios: 'arrow.down.circle.fill', android: 'download', web: 'download' },
  thumbsDown: { ios: 'hand.thumbsdown.fill', android: 'thumb_down', web: 'thumb_down' },
  question: { ios: 'questionmark.circle.fill', android: 'help', web: 'help' },
  chart: { ios: 'chart.line.uptrend.xyaxis', android: 'show_chart', web: 'show_chart' },
  timer: { ios: 'timer', android: 'timer', web: 'timer' },
  trophy: { ios: 'trophy.fill', android: 'emoji_events', web: 'emoji_events' },
  flame: { ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' },
  play: { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' },
  pause: { ios: 'pause.fill', android: 'pause', web: 'pause' },
  target: { ios: 'scope', android: 'track_changes', web: 'track_changes' },
  plus: { ios: 'plus', android: 'add', web: 'add' },
  minus: { ios: 'minus', android: 'remove', web: 'remove' },
  plates: { ios: 'dumbbell.fill', android: 'fitness_center', web: 'fitness_center' },
  done: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  todo: { ios: 'circle', android: 'radio_button_unchecked', web: 'radio_button_unchecked' },
  palette: { ios: 'paintpalette.fill', android: 'palette', web: 'palette' },
  eye: { ios: 'eye', android: 'visibility', web: 'visibility' },
  eyeOff: { ios: 'eye.slash', android: 'visibility_off', web: 'visibility_off' },
  lock: { ios: 'lock.fill', android: 'lock', web: 'lock' },
  person: { ios: 'person.fill', android: 'person', web: 'person' },
  key: { ios: 'key.fill', android: 'key', web: 'key' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' },
  // The weather's stand-in while there's no forecast (components/Weather.tsx draws MET Norway's own symbols).
  thermometer: { ios: 'thermometer.medium', android: 'thermostat', web: 'thermostat' },
  customise: { ios: 'square.grid.2x2', android: 'dashboard_customize', web: 'dashboard_customize' },
  haptics: { ios: 'iphone.radiowaves.left.and.right', android: 'vibration', web: 'vibration' },
  // A note you keep on an exercise or a workout (a pin would read as a place).
  note: { ios: 'note.text', android: 'sticky_note_2', web: 'sticky_note_2' },
  // Appearance's celebrations and sounds (Material has no fireworks: a flare stands in).
  confetti: { ios: 'party.popper.fill', android: 'celebration', web: 'celebration' },
  fireworks: { ios: 'fireworks', android: 'flare', web: 'flare' },
  smile: { ios: 'face.smiling', android: 'mood', web: 'mood' },
  music: { ios: 'music.note', android: 'music_note', web: 'music_note' },
  arcade: { ios: 'gamecontroller.fill', android: 'sports_esports', web: 'sports_esports' },
} as const;

export type IconName = keyof typeof ICONS;

/** Ticks for something done (Copied, Sent): they arrive out of a heavier blur. */
const DONE: ReadonlySet<string> = new Set(['check', 'good', 'done']);

export function Icon({
  name,
  size = 20,
  color,
  weight = 'semibold',
}: {
  name: IconName;
  size?: number;
  color: string;
  weight?: GlyphWeight;
}) {
  // Decoration: whatever the icon means is in the label beside it or on its
  // button. In a browser the symbol is a font glyph, whose character would
  // otherwise be read out as part of the button's name.
  // A new icon here (saved, ticked) blurs in, in a browser; a tick for something done, out of a heavier blur.
  const swap = useSwapIn(name, DONE.has(name));
  // Its motion when the mouse is on its button, in a browser (lib/iconHover.ts).
  const hover = Platform.OS === 'web' ? ({ dataSet: { ggIcon: iconMotion(name) } } as object) : null;
  if (Platform.OS !== 'ios' && name in FILLED_PAIRS) {
    const filled = FILLED_PAIRS[name as keyof typeof FILLED_PAIRS];
    return (
      <View ref={swap} {...hover} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <PIcon name="bookmark-simple" weight={filled ? 'fill' : weight === 'bold' || weight === 'heavy' || weight === 'black' ? 'bold' : 'regular'} size={size} color={color} />
      </View>
    );
  }
  return (
    <View ref={swap} {...hover} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <SymbolGlyph name={ICONS[name] as unknown as SymbolName} size={size} color={color} weight={weight} />
    </View>
  );
}
