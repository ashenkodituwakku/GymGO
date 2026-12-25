/**
 * In a browser there are no local notifications (notifications.ts): the
 * same answers as the phone's file gives there, without expo-notifications
 * in the website's download.
 */

export type Notifications = typeof import('expo-notifications');

/** The module, or null where it can't load: always null in a browser. */
export function notifications(): Notifications | null {
  return null;
}

/** Never asked in a browser, as `notifications()` is null there. */
export async function mayNotify(_api: Notifications): Promise<boolean> {
  return false;
}
