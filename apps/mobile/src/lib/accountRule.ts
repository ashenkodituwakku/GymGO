/**
 * Whether GymGO can be used without an account. The app, GymGO run on a
 * computer and gymgo.site need one. A website built with
 * EXPO_PUBLIC_ACCOUNT=optional (netlify.toml) can be opened as a guest:
 * there, an account is only for what the server keeps (saved gyms on every
 * device, reviews, Pro).
 *
 * The limited version always is: it has no server to sign in to, so a
 * limited build that left the setting out would otherwise open on a sign-in
 * form that can't work. So gymgo.site asks for an account while its server
 * is on, and is open while it's off (lib/website.ts).
 */
import { LIMITED } from './limited';

export const ACCOUNT_OPTIONAL = process.env.EXPO_PUBLIC_ACCOUNT === 'optional' || LIMITED;
