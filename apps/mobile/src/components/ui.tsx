/**
 * Small building blocks shared by every screen.
 */

import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { createContext, forwardRef, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { AccessibilityInfo, ActivityIndicator, Platform, type StyleProp, StyleSheet, Text, TextInput, type TextInputProps, type TextStyle, View, type ViewStyle, type TextInputInstance, type ViewInstance } from 'react-native';
import type { ResultTier } from '@gymgo/domain';
import { monogram } from '@/lib/monogram';
import { haptic } from '@/lib/haptics';
import { accentShadow, color, concentric, currentTheme, dropShadow, face, HIT, radius, shadow, space, themed, type, webFocusRing, solidSurfaces } from '@/lib/theme';
import { BrandFill } from './BrandFill';
import { Glass } from './Glass';
import { Icon, type IconName } from './Icon';
import { FADE_IN, FADE_OUT, FADE_OUT_MS, LIST_GLIDE, Pressable, Pressy, SETTLE, usePop, usePressScale } from './motion';
import { shimmer, useBlurSwap } from './craft';

// --- Text -------------------------------------------------------------------

type Variant = keyof typeof type;

/**
 * A message that may come and go (a problem, a "Logged" or "Sent"), said by
 * a screen reader as it changes. The live region is always in the page, as
 * one only made with its words isn't reliably read; while there's nothing to
 * say it's out of the layout, so it adds no gap among its neighbours.
 *
 * `fadesOut`, for a message that leaves with FADE_OUT: its fading copy is
 * drawn inside this box, so the box keeps its place until the fade is over
 * (taken out at once, the message vanished instead of fading, and in a
 * browser the copy was drawn at the top of the list). A browser takes the
 * copy away when its fade ends, which a busy page can put back: there the
 * box goes once it's empty, and a second at most. A phone's fade takes
 * FADE_OUT_MS.
 */
export function LiveLine({ children, fadesOut = false }: { children?: ReactNode; fadesOut?: boolean }) {
  const empty = children === null || children === undefined || children === false || children === '';
  const box = useRef<ViewInstance>(null);
  const [faded, setFaded] = useState(empty);
  useEffect(() => {
    if (!fadesOut) return;
    if (!empty) {
      setFaded(false);
      return;
    }
    const node = box.current as unknown as HTMLElement | null;
    const copy = Platform.OS === 'web' && typeof MutationObserver !== 'undefined' && !!node?.firstElementChild;
    const watch = copy ? new MutationObserver(() => node!.firstElementChild === null && setFaded(true)) : null;
    watch?.observe(node!, { childList: true });
    const timer = setTimeout(() => setFaded(true), copy ? 1000 : FADE_OUT_MS + 40);
    return () => {
      watch?.disconnect();
      clearTimeout(timer);
    };
  }, [empty, fadesOut]);
  const out = empty && (!fadesOut || faded);
  return (
    <View ref={box} aria-live="polite" style={out ? liveEmpty : undefined}>
      {children}
    </View>
  );
}
const liveEmpty = { position: 'absolute', width: 0, height: 0, overflow: 'hidden' } as const;

export function Txt({
  variant = 'body',
  color: tint = color.label,
  style,
  children,
  numberOfLines,
  accessibilityRole,
  level,
  maxFontSizeMultiplier,
  'aria-hidden': ariaHidden,
  'aria-live': ariaLive,
  trim,
  fluid,
  acronyms,
  hyphens,
  dataSet: marks,
}: {
  variant?: Variant;
  color?: string;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
  numberOfLines?: number;
  accessibilityRole?: 'header';
  /**
   * A heading's place in its page: 1 for the page's title, 2 for a section in
   * it. A browser makes it h1, h2 (a screen reader moves by these); a phone
   * has headings without levels. Left out, a heading is 1.
   */
  level?: 1 | 2 | 3;
  /** How far it may grow with the phone's text size, for text in a box that can't grow with it. */
  maxFontSizeMultiplier?: number;
  /**
   * Skipped by a screen reader (decoration, or words its row's label already
   * says). Named here so it reaches the text: undeclared, TypeScript let it
   * through and it was dropped without a word.
   */
  'aria-hidden'?: boolean;
  /** Said again by a screen reader when it changes. */
  'aria-live'?: 'polite' | 'assertive' | 'off';
  /**
   * A button's or chip's label, centred by its letters rather than its line:
   * in a browser that can (CSS text-box trim), the room above the capitals
   * and below the baseline is trimmed, so the words sit in the optical middle
   * of the pill instead of a touch low. Only for a label in a box with a
   * set least height (a button's 52, a chip's 36) and no line limit: the
   * trimmed text is shorter, so a box sized by its text would shrink, and a
   * line limit's clipping would cut off the tails of g, p and y.
   */
  trim?: boolean;
  /**
   * A page's big headline that grows with a browser window: from about the
   * phone's large title on a narrow one to twice that on a wide one (CSS
   * clamp(2rem, 1rem + 5vw, 4rem)). A phone keeps its own size.
   */
  fluid?: boolean;
  /**
   * In a sentence of words, its acronyms (RPE, EMOM, AI) in small capitals
   * in a browser, so they sit at the height of the words around them rather
   * than shouting. The letters are still capitals to a screen reader and when
   * copied.
   */
  acronyms?: boolean;
  /**
   * Text in a narrow column (a price box, a tile's name) breaks a long word
   * with a hyphen rather than leaving a ragged gap or running out of room:
   * in a browser (CSS hyphens) and on Android. iPhone has no hyphenation here.
   */
  hyphens?: boolean;
  /** Marks for the page's own styles, passed on in a browser: what craft.tsx's shimmer() gives, spread onto the words. */
  dataSet?: Record<string, string>;
}) {
  const words = acronyms && Platform.OS === 'web' && typeof children === 'string' ? withAcronyms(children) : children;
  const marked = { ...(trim ? { trim: 'on' } : null), ...(fluid ? { fluid: 'on' } : null), ...(hyphens ? { hyphens: 'on' } : null), ...marks };
  return (
    <Text
      style={[type[variant] as TextStyle, { color: tint }, style]}
      numberOfLines={numberOfLines}
      accessibilityRole={accessibilityRole}
      {...(Platform.OS === 'web' && accessibilityRole === 'header' && level ? ({ 'aria-level': level } as object) : null)}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      aria-hidden={ariaHidden}
      aria-live={ariaLive}
      {...(Platform.OS === 'web' && Object.keys(marked).length > 0 ? ({ dataSet: marked } as object) : null)}
      {...(Platform.OS === 'android' && hyphens ? { android_hyphenationFrequency: 'normal' as const } : null)}
    >
      {words}
    </Text>
  );
}

/** A word of two to five capitals on its own (RPE, EMOM): not part of a name in mixed case, like GymGO. */
export const ACRONYM = /\b([A-Z]{2,5})\b/g;

/** Text split so each acronym is its own piece, marked for small capitals (app/_layout.tsx: [data-acronym]). */
function withAcronyms(text: string): ReactNode {
  const pieces = text.split(ACRONYM);
  if (pieces.length === 1) return text;
  return pieces.map((piece, at) =>
    at % 2 === 1 ? (
      <Text key={at} {...({ dataSet: { acronym: 'on' } } as object)}>
        {piece}
      </Text>
    ) : (
      piece
    ),
  );
}

/**
 * Text that turns bold when chosen (a segment, a sidebar item, a tile's
 * name) without anything moving: a hidden bold copy holds the room the bold
 * words take, so they don't shift sideways or wrap onto another line as they
 * thicken. `boxStyle` is for how the text sits in its row (flex), which the
 * box takes on in its place.
 */
export function SteadyTxt({
  on,
  style,
  boxStyle,
  ...rest
}: Omit<Parameters<typeof Txt>[0], 'style' | 'aria-hidden'> & { on: boolean; style?: StyleProp<TextStyle>; boxStyle?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.steady, boxStyle]}>
      <Txt {...rest} style={[style, face('semibold'), styles.steadyGhost]} aria-hidden />
      <Txt {...rest} style={[style, on && face('semibold'), styles.steadyShown]} />
    </View>
  );
}

/**
 * A file's name on one line that, when there isn't room, gives way in the
 * middle and keeps its end: "gymgo-my-d…11-22.json", so its date and its
 * kind (.json, .csv) still show. The start shrinks with an ellipsis; the
 * end (its last 10 characters) never does. Read whole by a screen reader.
 */
export function FileName({ name, variant = 'footnote', color: tint = color.labelSecondary, prefix }: { name: string; variant?: Variant; color?: string; prefix?: string }) {
  const keep = Math.min(name.length, 10);
  const head = name.slice(0, name.length - keep);
  return (
    <View style={styles.fileName} accessible accessibilityLabel={`${prefix ?? ''}${name}`}>
      {prefix ? (
        <Txt variant={variant} color={tint} style={styles.fileKeep}>
          {prefix}
        </Txt>
      ) : null}
      {head ? (
        <Txt variant={variant} color={tint} numberOfLines={1} style={styles.fileHead}>
          {head}
        </Txt>
      ) : null}
      <Txt variant={variant} color={tint} style={styles.fileKeep}>
        {name.slice(name.length - keep)}
      </Txt>
    </View>
  );
}

/**
 * Something to tell a screen reader after a change it can't see happen
 * ("Weather moved to 3 of 9"): `say` it, and put `region` anywhere in the
 * screen. A phone's screen reader announces it; in a browser it's a polite
 * live region that isn't seen and takes no room.
 */
export function useAnnouncer(): { say: (text: string) => void; region: ReactNode } {
  const [said, setSaid] = useState('');
  // The same from one draw to the next, so a callback that says something needn't change with it.
  const say = useCallback((text: string) => {
    if (Platform.OS !== 'web') AccessibilityInfo.announceForAccessibility(text);
    // The same words twice in a row still count as news: a space makes them differ.
    else setSaid((before) => (before === text ? `${text}\u00a0` : text));
  }, []);
  const region =
    Platform.OS === 'web' ? (
      <View style={styles.unseenLive} aria-live="polite">
        {said ? (
          <Txt variant="footnote" color="transparent">
            {said}
          </Txt>
        ) : null}
      </View>
    ) : null;
  return { say, region };
}

/**
 * In a browser, a list that narrows as you type (a search's matches) changed
 * without a screen reader hearing it. Give this what to say ("5 countries",
 * "No matches."), or null for nothing (before any search); once it has held
 * still for `wait` milliseconds it's read out, politely. Render the region
 * it returns somewhere that stays on the page.
 */
export function useSaidWhenStill(text: string | null, wait = 700): ReactNode {
  const { say, region } = useAnnouncer();
  useEffect(() => {
    if (Platform.OS !== 'web' || text === null) return;
    const timer = setTimeout(() => say(text), wait);
    return () => clearTimeout(timer);
  }, [text, wait, say]);
  return region;
}

// --- Evidence tiers ---------------------------------------------------------

export const TIER_COLOUR: Record<ResultTier, { fill: string; ink: string; tint: string; icon: IconName }> = themed(() => ({
  confirmed: { fill: color.good, ink: color.goodInk, tint: color.goodTint, icon: 'good' as IconName },
  needs_confirmation: { fill: color.maybe, ink: color.maybeInk, tint: color.maybeTint, icon: 'call' as IconName },
  ruled_out: { fill: color.no, ink: color.noInk, tint: color.noTint, icon: 'no' as IconName },
}));

// --- Chips ------------------------------------------------------------------

/** A small one-of-several choice ("Walked in", "Last week"), for the members' report forms. */
export function ChoiceChip({
  label,
  selected,
  onPress,
  icon,
  focusKey,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: IconName;
  /** Its `data-focus-key`, for code that focuses it once it's drawn (lib/focusNext.ts). */
  focusKey?: string;
}) {
  return (
    <Pressy
      {...(focusKey ? ({ dataSet: { focusKey } } as object) : null)}
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole="radio"
      aria-checked={selected}
      accessibilityLabel={label}
      hitSlop={4}
      style={[styles.choiceChip, selected && styles.choiceChipOn]}
    >
      {selected && <BrandFill />}
      {icon && <Icon name={icon} size={13} color={selected ? color.onBrand : color.label} />}
      <Txt variant="footnote" color={selected ? color.onBrand : color.label} style={face('medium')}>
        {label}
      </Txt>
    </Pressy>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  icon,
  accessibilityLabel,
  action = false,
  radio = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: IconName;
  accessibilityLabel?: string;
  /** One of a few in a radio group, where picking one unpicks the rest (a rest time, a chart): a radio button to a screen reader. */
  radio?: boolean;
  /**
   * Does something rather than switch something on or off (Try again, the
   * sort order, Remove): a button to a screen reader. A chip is otherwise a
   * checkbox, and these were read as "checkbox, not checked".
   */
  action?: boolean;
}) {
  // Its words crossing over softly when they change (the sort order, the visit time).
  const swap = useBlurSwap(label);
  return (
    <Pressy
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole={action ? 'button' : radio ? 'radio' : 'checkbox'}
      aria-checked={action ? undefined : selected}
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={4}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      {selected && <BrandFill />}
      {icon && <Icon name={icon} size={14} color={selected ? color.onBrand : color.label} />}
      <View ref={swap}>
        <Txt variant="subhead" color={selected ? color.onBrand : color.label} style={styles.chipText} trim>
          {label}
        </Txt>
      </View>
    </Pressy>
  );
}

// --- Cards and sections ----------------------------------------------------

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

// --- Buttons ----------------------------------------------------------------

/** A fact that's short enough to show whole, in the same card as the folds (a gym's address). */
/** Whether a Fold or an InfoRow sits in a FoldGroup: then it's a row of the group's card, not a card of its own. */
const InGroup = createContext(false);

/**
 * Sections as the rows of one card, iOS's grouped list: each Fold or
 * InfoRow inside drops its own card and gets a hairline above it, inset to
 * where its words start. Far calmer than a card per section.
 */
export function FoldGroup({ children }: { children: ReactNode }) {
  return (
    <InGroup.Provider value>
      <Animated.View style={styles.foldGroup} layout={LIST_GLIDE}>
        {/* Pulled up a hairline, so the first row's line is hidden under the card's edge. */}
        <View style={styles.foldGroupInner}>{children}</View>
      </Animated.View>
    </InGroup.Provider>
  );
}

/** The hairline above a row in a FoldGroup, starting where its words do. */
export function GroupLine() {
  return useContext(InGroup) ? <View style={styles.groupLine} /> : null;
}

export function InfoRow({ icon, title, lines, accessibilityLabel }: { icon: IconName; title: string; lines: string[]; accessibilityLabel?: string }) {
  const grouped = useContext(InGroup);
  return (
    <View style={grouped ? styles.foldInGroup : styles.fold} accessible accessibilityLabel={accessibilityLabel ?? `${title}: ${lines.join(', ')}`}>
      <GroupLine />
      <View style={[styles.foldHead, styles.infoHead]}>
        <View style={styles.foldIcon}>
          <Icon name={icon} size={17} color={color.brand} />
        </View>
        <View style={styles.foldText}>
          <Txt variant="footnote" color={color.labelSecondary}>
            {title}
          </Txt>
          {lines.map((line) => (
            <Txt key={line} variant="body">
              {line}
            </Txt>
          ))}
        </View>
      </View>
    </View>
  );
}

/** A row that goes somewhere, in the same card as the folds. */
export function LinkRow({ icon, title, detail, accessibilityLabel, onPress }: { icon: IconName; title: string; detail?: string; accessibilityLabel?: string; onPress: () => void }) {
  return (
    <View>
      <GroupLine />
      <Pressable
        onPress={() => {
          haptic.select();
          onPress();
        }}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [styles.foldHead, pressed && { opacity: 0.7 }]}
      >
        <View style={styles.foldIcon}>
          <Icon name={icon} size={20} color={color.brand} />
        </View>
        <View style={styles.foldText}>
          <Txt variant="headline">{title}</Txt>
          {detail ? (
            <Txt variant="footnote" color={color.labelSecondary}>
              {detail}
            </Txt>
          ) : null}
        </View>
        <Icon name="chevron" size={14} color={color.labelTertiary} />
      </Pressable>
    </View>
  );
}

/**
 * A section that starts folded: an emoji, a title and a one-line summary.
 * Tap to open. Keeps a gym's card short until you want the detail.
 */
export function Fold({
  icon,
  title,
  summary,
  spokenSummary,
  initiallyOpen = false,
  children,
}: {
  /** The symbol before the title. */
  icon: IconName;
  title: string;
  summary?: string;
  /** The summary as said aloud, when the shown one has a symbol in it ("★ 3.8"). */
  spokenSummary?: string;
  initiallyOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const turn = useSharedValue(initiallyOpen ? 90 : 0);
  useEffect(() => {
    turn.value = withSpring(open ? 90 : 0, SETTLE);
  }, [open, turn]);
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  const grouped = useContext(InGroup);
  return (
    <Animated.View style={grouped ? styles.foldInGroup : styles.fold} layout={LIST_GLIDE}>
      <GroupLine />
      <Pressable
        onPress={() => {
          haptic.select();
          setOpen(!open);
        }}
        accessibilityRole="button"
        aria-expanded={open}
        accessibilityLabel={`${title}${(spokenSummary ?? summary) ? `, ${spokenSummary ?? summary}` : ''}`}
        style={({ pressed }) => [styles.foldHead, pressed && { opacity: 0.7 }]}
      >
        <View style={styles.foldIcon}>
          <Icon name={icon} size={20} color={color.brand} />
        </View>
        <View style={styles.foldText}>
          <Txt variant="headline">{title}</Txt>
          {/* Two lines: on a phone a one-line summary lost its end ("see what m…"). */}
          {summary ? (
            <Txt variant="footnote" color={color.labelSecondary} numberOfLines={2}>
              {summary}
            </Txt>
          ) : null}
        </View>
        <Animated.View style={chevron}>
          <Icon name="chevron" size={14} color={color.labelTertiary} />
        </Animated.View>
      </Pressable>
      {open && (
        <Animated.View style={styles.foldBody} entering={FADE_IN} exiting={FADE_OUT}>
          {children}
        </Animated.View>
      )}
    </Animated.View>
  );
}

/**
 * How wide a label is drawn in a text style: measured with the style's own
 * font in a browser, estimated elsewhere (a phone's bold capitals run about
 * 0.6 of the size each). For a control to know if a word will fit.
 */
const SEGMENT_PADDING = 6;
let measureContext: CanvasRenderingContext2D | null | undefined;
function labelWidth(text: string, style: TextStyle): number {
  const size = style.fontSize ?? 13;
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    if (measureContext === undefined) measureContext = document.createElement('canvas').getContext('2d');
    if (measureContext) {
      measureContext.font = `${style.fontWeight ?? 400} ${size}px ${style.fontFamily ?? 'system-ui'}`;
      return measureContext.measureText(text).width;
    }
  }
  return text.length * size * 0.6;
}

/**
 * An iOS segmented control: a grey track with the chosen segment raised.
 * When the longest label won't fit in an equal share (the largest text on a
 * small phone: "Endurance" was cut to "Endura…"), the segments flow onto
 * rows of even length instead, the chosen one raised where it is: a choice
 * you can't read isn't one.
 */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  // The raised pill slides to the chosen segment (all segments are one width).
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((option) => option.value === value));
  const slot = options.length > 0 ? (width - 4) / options.length : 0;
  const left = useSharedValue(index * slot);
  useEffect(() => {
    left.value = width > 0 ? withSpring(index * slot, SETTLE) : index * slot;
  }, [index, slot, width, left]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: left.value }] }));
  // The widest label, bold as when it's chosen, with the segment's own padding.
  const bold = StyleSheet.flatten([type.footnote, face('semibold')]) as TextStyle;
  const needed = Math.ceil(Math.max(0, ...options.map((option) => labelWidth(option.label, bold)))) + 2 * SEGMENT_PADDING + 2;
  if (width > 0 && slot < needed) {
    // Rows of even length (two and two, not three and one), the segments sharing each row.
    const fit = Math.max(1, Math.floor((width - 2) / (needed + 2)));
    const perRow = Math.ceil(options.length / Math.ceil(options.length / fit));
    const basis = Math.floor((width - 4 - (perRow - 1) * 2) / perRow);
    return (
      <View style={[styles.segmented, styles.segmentedWrap]} accessibilityRole="tablist" onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {options.map((option) => {
          const on = option.value === value;
          return (
            <Pressable
              key={String(option.value)}
              onPress={() => {
                if (on) return;
                haptic.select();
                onChange(option.value);
              }}
              accessibilityRole="tab"
              aria-selected={on}
              style={[styles.segment, styles.segmentWrapped, { flexBasis: basis }, on && styles.segmentOn]}
            >
              <SteadyTxt on={on} variant="footnote" color={color.label} style={[face('medium'), styles.segmentText]} numberOfLines={2} hyphens>
                {option.label}
              </SteadyTxt>
            </Pressable>
          );
        })}
      </View>
    );
  }
  return (
    <View style={styles.segmented} accessibilityRole="tablist" onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 && <Animated.View style={[styles.segmentPill, { width: slot }, pill, { pointerEvents: 'none' }]} />}
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            onPress={() => {
              if (on) return;
              haptic.select();
              onChange(option.value);
            }}
            accessibilityRole="tab"
            aria-selected={on}
            style={[styles.segment, on && width === 0 && styles.segmentOn]}
          >
            <SteadyTxt on={on} variant="footnote" color={color.label} style={[face('medium'), styles.segmentText]} numberOfLines={2} hyphens>
              {option.label}
            </SteadyTxt>
          </Pressable>
        );
      })}
    </View>
  );
}

export interface CapsuleButton {
  icon?: IconName;
  /** Short words in place of an icon: "3D". */
  text?: string;
  /** On or off, for one that switches something. */
  pressed?: boolean;
  accessibilityLabel: string;
  onPress: () => void;
  /** Working on it (finding you, say): a spinner, and presses wait. */
  busy?: boolean;
}

/**
 * The map's floating controls, stacked in one glass capsule with hairlines
 * between them, as Maps stacks its own. Real Liquid Glass on iOS 26, which
 * flexes under a finger.
 */
export function ControlCapsule({ buttons }: { buttons: CapsuleButton[] }) {
  return (
    // Its shadow outside the glass, which clips its own; a solid capsule brings its own shadow, so not twice.
    <View style={solidSurfaces() ? styles.capsuleSolid : styles.capsuleShadow}>
      <Glass style={styles.capsule} interactive>
        {buttons.map((button, index) => (
          <View key={index}>
            {index > 0 && <View style={styles.capsuleDivider} />}
            <Pressy
              onPress={() => {
                if (button.busy) return;
                haptic.tap();
                button.onPress();
              }}
              accessibilityRole="button"
              accessibilityLabel={button.accessibilityLabel}
              aria-busy={button.busy === true}
              aria-pressed={button.pressed}
              style={({ pressed }) => [styles.capsuleButton, pressed && styles.capsulePressed]}
            >
              {button.busy ? (
                <ActivityIndicator size="small" color={color.brand} />
              ) : button.icon ? (
                <Icon name={button.icon} size={18} color={color.brand} />
              ) : (
                <Txt variant="subhead" color={color.brand} style={face('bold')}>
                  {button.text}
                </Txt>
              )}
            </Pressy>
          </View>
        ))}
      </Glass>
    </View>
  );
}

/** The round glass close button that sits in a sheet's corner. */
export function CloseButton({ onPress }: { onPress: () => void }) {
  const press = usePressScale();
  return (
    <Animated.View style={press.style}>
      <Glass style={styles.close} interactive>
        <Pressable
          onPress={() => {
            haptic.tap();
            onPress();
          }}
          onPressIn={press.onPressIn}
          onPressOut={press.onPressOut}
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={10}
          style={styles.closeHit}
        >
          <Icon name="close" size={13} color={color.labelSecondary} weight="bold" />
        </Pressable>
      </Glass>
    </Animated.View>
  );
}

/** A round glass toggle beside the close button: compare this gym, say. */
/** A small round glass button; with `on`, a toggle that fills when on. */
export function RoundToggle({ icon, on, label, onPress }: { icon: IconName; on?: boolean; label: string; onPress: () => void }) {
  const press = usePressScale();
  const pop = usePop(on === true);
  return (
    <Animated.View style={press.style}>
      <Glass style={styles.close} tint={on ? color.brandFill : undefined} interactive>
        <Pressable
          onPress={() => {
            haptic.select();
            onPress();
          }}
          onPressIn={press.onPressIn}
          onPressOut={press.onPressOut}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={on === undefined ? undefined : { selected: on }}
          hitSlop={10}
          style={styles.closeHit}
        >
          <Animated.View style={pop}>
            <Icon name={icon} size={14} color={on ? color.onBrand : color.brand} />
          </Animated.View>
        </Pressable>
      </Glass>
    </Animated.View>
  );
}

/** What an action button is made of: the system's glass on a phone, a plate in a browser. */
function ActionFace({ primary, wide, children }: { primary: boolean; wide: boolean; children: ReactNode }) {
  if (Platform.OS !== 'web') {
    return (
      <Glass style={[styles.action, wide && styles.actionWide]} tint={primary ? color.brandFill : undefined} interactive>
        {children}
      </Glass>
    );
  }
  return <View style={[styles.action, wide && styles.actionWide, primary ? styles.actionPlatePrimary : styles.actionPlate]}>{children}</View>;
}

/**
 * The Maps action button: icon over a short label, equal widths in a row, in
 * glass. `primary` is tinted glass in the brand colour, the way iOS 26 marks
 * the one action that matters most.
 */
export function ActionButton({
  icon,
  label,
  onPress,
  primary = false,
  accessibilityLabel,
  on = false,
  unavailable = false,
  wide = false,
}: {
  /** Its symbol beside its word rather than over it, where there are few enough to a row. */
  wide?: boolean;
  icon: IconName;
  label: string;
  onPress: () => void;
  primary?: boolean;
  accessibilityLabel?: string;
  /** Switched on (Saved): the symbol pops once when it turns on. */
  on?: boolean;
  /**
   * Nothing to act on (no phone number on record, say). Greyed out before
   * anyone taps it, but still pressable, so a tap can say why; not marked
   * disabled, since it still does something. Pass an accessibilityLabel that
   * says what's missing, for anyone who can't see the grey.
   */
  unavailable?: boolean;
}) {
  const ink = unavailable ? color.labelTertiary : primary ? color.onBrand : color.brand;
  const press = usePressScale();
  const pop = usePop(on);
  const swap = useBlurSwap(label);
  return (
    <Animated.View style={[styles.actionWrap, press.style]}>
      <ActionFace primary={primary} wide={wide}>
        {primary && <BrandFill round={wide ? radius.button : radius.lg} />}
        <Pressable
          onPress={() => {
            haptic.tap();
            onPress();
          }}
          onPressIn={press.onPressIn}
          onPressOut={press.onPressOut}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? label}
          style={[styles.actionHit, wide && styles.actionHitWide]}
        >
          <Animated.View style={pop}>
            <Icon name={icon} size={wide ? 17 : 19} color={ink} />
          </Animated.View>
          {/* Its words crossing over softly when they change (Save to Saved). */}
          <View ref={swap}>
            <Txt variant={wide ? 'subhead' : 'caption'} color={ink} trim={wide} style={wide ? face('semibold') : styles.actionLabel}>
              {label}
            </Txt>
          </View>
        </Pressable>
      </ActionFace>
    </Animated.View>
  );
}

/**
 * A labelled text field. Inside a bottom sheet it must be the sheet's own
 * input, so the sheet can move out of the keyboard's way; in the desktop
 * panels it's a plain one.
 */
export function TextField({
  label,
  inSheet,
  ...props
}: TextInputProps & { label: string; inSheet: boolean }) {
  // The sheet-aware input keeps the keyboard and sheet in step on phones. In
  // a browser it calls a phone-only API and throws, so use a plain input there.
  const Field = inSheet && Platform.OS !== 'web' ? BottomSheetTextInput : TextInput;
  const focus = useFocus(props);
  return (
    <View style={styles.field}>
      <Txt variant="footnote" color={color.labelSecondary} style={styles.fieldLabel}>
        {label}
      </Txt>
      <Field
        placeholderTextColor={color.labelTertiary}
        accessibilityLabel={label}
        {...props}
        {...focus.handlers}
        style={[styles.fieldInput, props.style, webFocusRing(focus.on)]}
      />
    </View>
  );
}

/** A bare text field, with focus shown the app's way in a browser. */
export const Input = forwardRef<TextInputInstance, TextInputProps & { focusRing?: boolean }>(function Input({ focusRing = true, ...props }, ref) {
  const focus = useFocus(props);
  return (
    <TextInput
      ref={ref}
      placeholderTextColor={color.labelTertiary}
      {...props}
      {...focus.handlers}
      // `focusRing={false}`: a field whose box shows focus itself (Profile's search, which lifts), not a ring inside it.
      style={[props.style, webFocusRing(focusRing && focus.on)]}
    />
  );
});

/** Whether a field has focus, keeping any focus handlers it was given. */
function useFocus({ onFocus, onBlur }: Pick<TextInputProps, 'onFocus' | 'onBlur'>) {
  const [on, setOn] = useState(false);
  return {
    on,
    handlers: {
      onFocus: ((event) => {
        setOn(true);
        onFocus?.(event);
      }) as NonNullable<TextInputProps['onFocus']>,
      onBlur: ((event) => {
        setOn(false);
        onBlur?.(event);
      }) as NonNullable<TextInputProps['onBlur']>,
    },
  };
}

/**
 * An empty photo slot. When a gym has no photo and no logo, the card says so
 * in words rather than filling the space with a picture of nothing.
 * Decoration only: the card's own label already names the gym.
 */
/**
 * Where a gym has no photo or logo. Given its name, the gym's initials on a
 * plain surface, with "No photo supplied" where there's room: lettering, so
 * it's never taken for a picture of the place. `onColour`
 * sits it straight on a coloured ground (a collection card's window).
 */
export function NoPhoto({
  compact = false,
  style,
  name,
  onColour = false,
  tight = false,
}: {
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  name?: string;
  onColour?: boolean;
  /** A small picture that still says it: both sizes come down, or the words ran up over the initials. */
  tight?: boolean;
}) {
  const letters = name ? monogram(name) : '';
  if (!letters) {
    return (
      <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.noPhoto, style]}>
        {!compact && <Icon name="photo" size={20} color={color.labelTertiary} />}
        <Txt variant="caption" color={color.labelSecondary} style={[styles.noPhotoText, compact && styles.noPhotoCompact]}>
          No photo supplied
        </Txt>
      </View>
    );
  }
  const dark = currentTheme().scheme === 'dark';
  // The initials on a plain surface, as a contact without a photo is shown: nothing drawn round them.
  return (
    <View
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.monogram, { backgroundColor: onColour ? 'transparent' : color.fill }, style]}
    >
      <Text allowFontScaling={false} numberOfLines={1} style={[compact ? styles.lettersCompact : styles.letters, tight && styles.lettersTight, compact && letters.length > 2 && styles.lettersCompactLong, { color: onColour ? '#FFFFFF' : color.labelSecondaryOnFill }]}>
        {letters}
      </Text>
      {!compact &&
        (onColour ? (
          <Txt variant="caption" color="rgba(255,255,255,0.82)" style={[styles.noPhotoText, tight && styles.noPhotoCompact]}>
            No photo supplied
          </Txt>
        ) : (
          // Said plainly, in a small tag at the foot, as the demo's "Illustration" tag is.
          <View style={[styles.noPhotoTag, { backgroundColor: dark ? 'rgba(0, 0, 0, 0.28)' : 'rgba(255, 255, 255, 0.62)' }]}>
            <Icon name="photo" size={11} color={color.labelSecondary} />
            <Txt variant="caption" color={color.labelSecondary} style={face('medium')}>
              No photo supplied
            </Txt>
          </View>
        ))}
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  tone = 'brand',
  icon,
  busy = false,
  focusRef,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'brand' | 'quiet' | 'danger';
  /** Working on it: a spinner in place of the icon, and no second press. */
  busy?: boolean;
  /** To put keyboard focus back on the button (after a panel it opened closes). */
  focusRef?: Ref<ViewInstance>;
}) {
  // A quiet button is tinted with the accent (as an iPhone's secondary buttons are), not a flat grey.
  const fill = tone === 'brand' ? color.brandFill : tone === 'danger' ? color.dangerTint : color.brandTint;
  const ink = tone === 'brand' ? color.onBrand : tone === 'danger' ? color.dangerInk : color.brandOnTint;
  // In a browser, a button pressed from the keyboard that turns busy (Send, Save) lets focus go to the
  // page while it can't be pressed. If it's still here when the work is done (it failed, say, or was
  // only saving), and focus went nowhere else meanwhile, focus comes back to it.
  const own = useRef<ViewInstance | null>(null);
  const hadFocus = useRef(false);
  const swap = useBlurSwap(label);
  const setRef = useCallback(
    (node: ViewInstance | null) => {
      own.current = node;
      if (typeof focusRef === 'function') focusRef(node);
      else if (focusRef) (focusRef as { current: ViewInstance | null }).current = node;
    },
    [focusRef],
  );
  useEffect(() => {
    if (busy || !hadFocus.current || Platform.OS !== 'web' || typeof document === 'undefined') return;
    hadFocus.current = false;
    const frame = requestAnimationFrame(() => {
      const node = own.current as unknown as HTMLElement | null;
      if ((document.activeElement === document.body || document.activeElement === null) && node?.isConnected) node.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [busy]);
  return (
    <Pressy
      ref={setRef}
      disabled={disabled || busy}
      onPress={() => {
        haptic.tap();
        if (Platform.OS === 'web' && typeof document !== 'undefined') hadFocus.current = document.activeElement === (own.current as unknown as Element | null);
        onPress();
      }}
      accessibilityRole="button"
      aria-disabled={disabled || busy}
      aria-busy={busy}
      style={({ pressed }) => [styles.primary, tone !== 'brand' && styles.secondary, tone === 'quiet' && styles.quiet, { backgroundColor: fill }, tone === 'brand' && !disabled && accentShadow(), pressed && { opacity: 0.9 }, disabled && !busy && { opacity: 0.45 }]}
    >
      {tone === 'brand' && <BrandFill />}
      {busy ? <ActivityIndicator size="small" color={ink} /> : icon ? <Icon name={icon} size={tone === 'brand' ? 17 : 15} color={ink} /> : null}
      {/* Its words crossing over softly when they change (Send review to Sending…), with a light passing through them while it works. */}
      <View ref={swap} {...shimmer(busy)}>
        {/* A quiet or danger button is a step down from the main one: shorter, its words lighter, so a page has one thing to press first. */}
        <Txt variant={tone === 'brand' ? 'headline' : 'callout'} color={ink} trim style={tone === 'brand' ? undefined : face('semibold')}>
          {label}
        </Txt>
      </View>
    </Pressy>
  );
}

const styles = themed(() => StyleSheet.create({
  choiceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: space[3],
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: color.fill,
    overflow: 'hidden',
    // Glass's edge in a glass look (nothing in a solid one), as on the other small surfaces.
    ...shadow.rim,
  },
  choiceChipOn: { backgroundColor: color.brandFill },

  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: color.fill,
    overflow: 'hidden',
    ...shadow.rim,
  },
  chipSelected: { backgroundColor: color.brandFill },
  chipText: face('medium'),

  card: {
    backgroundColor: color.plate,
    borderRadius: radius.lg,
    padding: space[4],
    ...shadow.card,
  },

  capsuleShadow: { borderRadius: 22, ...shadow.float },
  capsuleSolid: { borderRadius: 22 },
  capsule: { width: HIT, borderRadius: HIT / 2, overflow: 'hidden' },
  capsuleButton: { width: HIT, height: HIT, alignItems: 'center', justifyContent: 'center' },
  capsulePressed: { backgroundColor: color.pressed },
  capsuleDivider: { height: StyleSheet.hairlineWidth, marginHorizontal: 10, backgroundColor: color.separator },

  close: { width: 30, height: 30, borderRadius: 15, marginTop: 2 },
  closeHit: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  actionWrap: { flex: 1 },
  action: { minHeight: 58, borderRadius: radius.lg },
  actionWide: { minHeight: 48, borderRadius: radius.button },
  // In a browser: a plate on the page or the sheet, as the cards round it are. Glass there cast a shadow made for a map, a grey smudge on a page.
  actionPlate: { backgroundColor: color.cardGlass, ...shadow.plate },
  actionPlatePrimary: { backgroundColor: color.brandFill, ...accentShadow() },
  actionHitWide: { flexDirection: 'row', flexWrap: 'wrap', alignContent: 'center', gap: 7, paddingHorizontal: space[2], borderRadius: radius.button },
  // Rounded like its glass, so the keyboard's focus ring follows the shape.
  actionHit: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, paddingVertical: 6, borderRadius: radius.lg },
  actionLabel: face('medium'),

  // Heights here are minimums: with the phone's text set large, a label grows
  // its button or chip rather than being cut off at the top and bottom.
  primary: {
    minHeight: 52,
    paddingVertical: 12,
    // Room at the ends for when a button sizes to its label (a centred column).
    paddingHorizontal: 22,
    borderRadius: radius.button,
    borderCurve: 'continuous',
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    // A special accent's paint (BrandFill) stays inside the corners.
    overflow: 'hidden',
  },
  // Quiet and danger buttons: the height of a touch target, not of the main button.
  // Tinted glass in a glass look, its edge catching the light; a plain tint on a plate. No outline: it isn't the thing to press first.
  quiet: { ...shadow.rim },
  secondary: { minHeight: 46, paddingVertical: 10, borderRadius: radius.button > radius.lg ? radius.button : radius.md, gap: 6 },

  // The look's own card edge (Soft's raised shadow, Comic's ink outline, Classic's bevel), as every card on the page has.
  fold: {
    borderRadius: radius.lg + 4,
    borderCurve: 'continuous',
    backgroundColor: color.cardGlass,
    overflow: 'hidden',
    ...shadow.plate,
  },
  foldHead: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], paddingVertical: space[3] },
  foldGroup: { borderRadius: radius.lg + 4, borderCurve: 'continuous', backgroundColor: color.cardGlass, overflow: 'hidden', ...shadow.plate },
  foldGroupInner: { marginTop: -StyleSheet.hairlineWidth },
  foldInGroup: { overflow: 'hidden' },
  // Inset past the row's icon (padding 16 + icon 32 + gap 12), as iOS's lists are.
  groupLine: { height: StyleSheet.hairlineWidth, marginLeft: space[4] + 32 + space[3], backgroundColor: color.separator },
  // The symbol on its own, in a box as wide as the old circle, so the titles still line up.
  foldIcon: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  foldText: { flex: 1, gap: 1 },
  infoHead: { alignItems: 'flex-start' },
  foldBody: { paddingHorizontal: space[4], paddingBottom: space[4], gap: space[3] },

  segmented: { flexDirection: 'row', padding: 2, borderRadius: radius.segment, backgroundColor: color.fill, ...shadow.rim },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 7, paddingHorizontal: SEGMENT_PADDING, borderRadius: concentric(radius.segment, 2) },
  // A label that wraps (wider text: a reader's own spacing) stays centred in its segment.
  segmentText: { textAlign: 'center' },
  steady: { minWidth: 0, flexShrink: 1 },
  unseenLive: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', pointerEvents: 'none' } as object,
  fileName: { flexDirection: 'row', alignItems: 'baseline', minWidth: 0 },
  fileHead: { flexShrink: 1, minWidth: 0 },
  fileKeep: { flexShrink: 0 },
  steadyGhost: { opacity: 0 },
  steadyShown: { position: 'absolute', top: 0, left: 0, right: 0 },
  // Two rows when a label won't fit in an equal share (Segmented).
  segmentedWrap: { flexWrap: 'wrap', gap: 2 },
  segmentWrapped: { flexGrow: 1, flexShrink: 0 },
  segmentPill: {
    position: 'absolute',
    top: 2,
    bottom: 2,
    left: 2,
    borderRadius: concentric(radius.segment, 2),
    backgroundColor: color.segmentRaised,
    ...dropShadow(0.12, 4, 2, 2),
  },
  segmentOn: {
    backgroundColor: color.segmentRaised,
    ...dropShadow(0.12, 4, 2, 2),
  },

  noPhoto: { alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: color.fill, padding: space[1] },
  noPhotoText: { textAlign: 'center', ...face('medium') },
  noPhotoCompact: { fontSize: 10, lineHeight: 12 },
  monogram: { alignItems: 'center', justifyContent: 'center', gap: 2, overflow: 'hidden', padding: space[1] },
  noPhotoTag: {
    position: 'absolute',
    left: space[2],
    bottom: space[2],
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: space[2],
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  letters: { fontSize: 30, lineHeight: 34, letterSpacing: 0.5, ...face('bold') },
  lettersTight: { fontSize: 22, lineHeight: 26 },
  lettersCompact: { fontSize: 19, lineHeight: 22, letterSpacing: 0.3, ...face('bold') },
  // Three characters (F45, 24/7) fit a small tile at a smaller size; they were cut to "F…".
  lettersCompactLong: { fontSize: 15, lineHeight: 18, letterSpacing: 0 },
  field: { gap: 6 },
  fieldLabel: face('medium'),
  fieldInput: {
    minHeight: 48,
    paddingHorizontal: space[4],
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: color.cardGlass,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.separator,
    ...shadow.rim,
    fontSize: 17,
    color: color.label,
    ...face('regular'),
    ...(Platform.OS === 'web' ? { outlineWidth: 0 } : null),
  },
}));
