/**
 * In a browser, Escape inside an inline form (adding a trip or what you pay,
 * a review, naming a timer) does what its Cancel does, as it does in a
 * dialog. It stops there, so a gym's card or sheet round the form stays
 * open. Phones have no Escape key: there it's only a view.
 */

import { useEffect, useRef, type ReactNode } from 'react';
import { Platform, View, type StyleProp, type ViewInstance, type ViewStyle } from 'react-native';

export function EscapeCancels({ onCancel, children, style }: { onCancel: () => void; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const box = useRef<ViewInstance>(null);
  // The latest, without listening again on every draw.
  const cancel = useRef(onCancel);
  cancel.current = onCancel;
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = box.current as unknown as HTMLElement | null;
    if (!node?.addEventListener) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      cancel.current();
    };
    node.addEventListener('keydown', onKey);
    return () => node.removeEventListener('keydown', onKey);
  }, []);
  return (
    <View ref={box} style={style}>
      {children}
    </View>
  );
}
