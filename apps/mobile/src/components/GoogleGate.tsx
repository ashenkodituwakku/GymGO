/**
 * Holds back content that loads from Google until you ask for it, and says
 * why (see lib/googleConsent.ts). Nothing is sent to Google while this shows.
 */

import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Pressable, Pressy } from './motion';
import { setAlwaysShowGoogle, useAlwaysShowGoogle } from '@/lib/googleConsent';
import { focusFromCode, focusKeyWhenDrawn } from '@/lib/focusNext';
import { haptic } from '@/lib/haptics';
import { color, face, radius, space, themed } from '@/lib/theme';
import { Icon } from './Icon';
import { Txt } from './ui';

export function GoogleGate({ what, action = `Show ${what}`, children }: { what: string; action?: string; children: ReactNode }) {
  const always = useAlwaysShowGoogle();
  const [shown, setShown] = useState(false);
  // Show and Always show take the card away, and in a browser focus went with them, to the page itself: what Google
  // sends takes it, in the card's place.
  const key = `google-${what}`;
  if (always || shown) {
    return (
      <View {...focusFromCode(key)}>
        {children}
      </View>
    );
  }
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.glyph}>
          <Icon name="globe" size={18} color={color.brand} />
        </View>
        <View style={styles.flex}>
          <Txt variant="headline">{what} from Google</Txt>
          <Txt variant="footnote" color={color.labelSecondary}>
            Loads from Google, which can see your IP address.
          </Txt>
        </View>
      </View>
      <View style={styles.actions}>
        <Pressy
          onPress={() => {
            haptic.tap();
            setShown(true);
            focusKeyWhenDrawn(key);
          }}
          accessibilityRole="button"
          style={styles.show}
        >
          <Icon name="eye" size={15} color={color.brandOnTint} />
          <Txt variant="subhead" color={color.brandOnTint} style={face('semibold')}>
            {action}
          </Txt>
        </Pressy>
        <Pressable
          onPress={() => {
            haptic.select();
            setAlwaysShowGoogle(true);
            focusKeyWhenDrawn(key);
          }}
          accessibilityRole="button"
          hitSlop={8}
          style={styles.always}
        >
          <Txt variant="footnote" color={color.brand} style={face('semibold')}>
            Always show
          </Txt>
        </Pressable>
      </View>
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    // A quiet block inside a card, not a card of its own.
    card: { gap: space[3], padding: space[4], borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: color.fill },
    head: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3] },
    glyph: { width: 24, height: 36, alignItems: 'center', justifyContent: 'center' },
    flex: { flex: 1, gap: 2 },
    // Side by side on most phones; wraps on a narrow one, where "Always show" ran off the card.
    actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space[2], rowGap: space[2], paddingLeft: 24 + space[3] },
    // Tinted, not filled: loading Google's content is a choice to offer, not the page's main action (Apple keeps
    // the accent for those, one or two a screen; on a gym's page that's Go).
    show: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: space[4], paddingVertical: space[2], borderRadius: radius.pill, backgroundColor: color.brandTint },
    // 44 points tall to tap, as Apple asks; the text sits where it did, centred on the Show button beside it.
    always: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space[1] },
  }),
);
