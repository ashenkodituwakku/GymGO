/**
 * Talking to the GymGO server (apps/server).
 *
 * Where it is:
 *  - EXPO_PUBLIC_API_URL, when set (a hosted GymGO, or a release build);
 *  - otherwise, in development, wherever the app's own code came from, at
 *    /_gymgo: the bundler forwards that to the server on the computer it's
 *    running on (metro.config.js). So the browser, a phone in Expo Go on the
 *    same Wi-Fi, a phone through `gymgo -Tunnel` and a debug build from Xcode
 *    all reach it, through the one port that already works for them.
 *
 * Every call has a timeout, and callers treat "couldn't reach the server"
 * as its own state rather than as an empty answer.
 */

import { changeWaiting, dropWaiting, idNow, isWaiting, settled } from './outbox';
import Constants from 'expo-constants';
import { NativeModules, Platform } from 'react-native';
import type { BillingCurrency, BillingInterval, CollectedGym, GymRecord, LegalOperator, PayWith, WalletButtons, PlanId, PlanLimits, ProPrice, RatingSummary, ReportCurrency, ReportedEquipment, Review, CollectionTotals, FriendCard, BusyLevel, OwnerUpdatePayload, OwnExercise, OwnExerciseFields, Split, SplitFields, Weather } from '@gymgo/domain';
import type { LoggedExercise, NewRecord, TrainingSession, WeightUnit } from './training';
import { pickApiBase, serverIsHosted } from './serverAddress';
import { LIMITED } from './limited';
import { WEBSITE_AUTO, serverMissed } from './website';
import { ApiError, OfflineError, failure, failureText, readBody } from './apiErrors';

export { ApiError, OfflineError, failureText, readBody };

export { SERVER_PREFIX, pickApiBase } from './serverAddress';

export function apiBase(): string | null {
  return pickApiBase({
    // The website that picks its version, being the limited one: its server didn't answer, so nothing is asked of it.
    configured: WEBSITE_AUTO && LIMITED ? 'none' : process.env.EXPO_PUBLIC_API_URL,
    pageOrigin: Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : null,
    bundleUrl: bundleUrl(),
    hostUri: Constants.expoConfig?.hostUri ?? null,
  });
}

/** Whether the server is a hosted GymGO rather than one on your own computer (serverIsHosted). */
export function serverHosted(): boolean {
  if (WEBSITE_AUTO && LIMITED) return false;
  return serverIsHosted(process.env.EXPO_PUBLIC_API_URL, Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : null);
}

/** The address a debug build or Expo Go loaded its code from; a release build loads from a file inside the app. */
function bundleUrl(): string | null {
  try {
    const source = NativeModules.SourceCode as { scriptURL?: string; getConstants?: () => { scriptURL?: string } } | undefined;
    return source?.scriptURL ?? source?.getConstants?.().scriptURL ?? null;
  } catch {
    return null;
  }
}

/** A town or suburb the server's place finder found. */
export interface FoundPlace {
  name: string;
  /** "Victoria, Australia", "Bavaria, Germany". */
  region: string;
  lat: number;
  lng: number;
  /** ISO 3166-1 alpha-2. */
  countryCode: string;
  kind: 'city' | 'suburb';
  /** Its clock. */
  timezone: string;
}


/** What to tell someone when a request to the GymGO server failed. */
export function problemText(error: unknown, fallback = 'Couldn’t save. Try again.'): string {
  if (error instanceof OfflineError) return 'Couldn’t connect to GymGO. Check your connection and try again.';
  if (error instanceof ApiError) return error.message;
  return fallback;
}

// --- Who's asking ----------------------------------------------------------------

/**
 * GymGO needs an account for everything but signing in (the server's public
 * routes are listed in apps/server/src/app.ts), so every request carries the
 * signed-in session's token. lib/useAccount.ts tells this where to read it.
 */
let tokenSource: () => string | null = () => null;
export function setTokenSource(source: () => string | null): void {
  tokenSource = source;
}

/** For the few downloads made without request() (the country pack). */
export function authHeaders(): Record<string, string> {
  const token = tokenSource();
  return token ? { authorization: `Bearer ${token}` } : {};
}

async function request<T>(method: string, path: string, options: { token?: string | null; body?: unknown; signal?: AbortSignal; timeoutMs?: number } = {}): Promise<T> {
  // A call made without saying whose it is goes as the signed-in account's.
  const token = options.token ?? tokenSource();
  const base = apiBase();
  if (!base) throw new OfflineError('No server address.');
  const controller = new AbortController();
  // Photos upload slowly; billing waits on Stripe; an area search may wait on the map service.
  // A bug report waits (a few seconds at most) for its email to go.
  const slow = (method === 'POST' && (path.endsWith('/photos') || path === '/api/bug-reports')) || path === '/api/me/avatar' || path.startsWith('/api/billing');
  // GymPal's answers (the chat, a workout it builds, a coach's note) can come from a free AI model, which can take a
  // while: the server gives each model 45 seconds.
  const thinking = method === 'POST' && path.startsWith('/api/gympal');
  const timer = setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? (path.startsWith('/api/area') ? 75000 : thinking ? 95000 : slow || path.startsWith('/api/places') ? 30000 : 8000),
  );
  // Whoever asked stopped waiting: so does the request (and the server knows).
  const stop = () => controller.abort();
  options.signal?.addEventListener('abort', stop);
  if (options.signal?.aborted) controller.abort();
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      method,
      signal: controller.signal,
      headers: {
        ...(options.body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    // Stopped on purpose: nothing's wrong with the server.
    if (options.signal?.aborted) throw new OfflineError('Stopped.');
    // On the website, maybe its server has just gone off (lib/website.ts).
    serverMissed();
    throw new OfflineError('Couldn’t connect to GymGO.');
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', stop);
  }
  const text = await response.text();
  const data = readBody(response.status, text);
  if (!response.ok) throw failure(response.status, data);
  return data as T;
}

/** The account's copy of your gym collection. */
/** Someone on GymGO, as friends and boards show them: a display name, never an email. */
export interface Person {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  /** On GymGO Pro: a badge by their name (missing from older servers). */
  pro?: boolean;
}

export interface FriendSummary extends Person {
  since: string;
  totals: CollectionTotals;
}

export interface TrainInvite {
  id: string;
  from: Person;
  to: Person;
  gymId: string;
  gymName: string;
  at: string;
  note: string | null;
  answer: 'yes' | 'no' | null;
}

export interface FriendsOverview {
  code: string;
  friends: FriendSummary[];
  incoming: Person[];
  outgoing: Person[];
  invites: { incoming: TrainInvite[]; outgoing: TrainInvite[] };
  leaderboard: boolean;
}

/** Someone in the friends' feed: a friend, or you. */
export interface FeedPerson {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  /** On GymGO Pro: a badge by their name (missing from older servers). */
  pro?: boolean;
}

/** A workout in the friends' feed (server feed.ts). */
export interface FeedItem {
  id: string;
  person: FeedPerson;
  /** Your own. */
  you: boolean;
  name: string;
  unit: WeightUnit;
  startedAt: string;
  finishedAt: string;
  /** `name` for an exercise its owner made; GymGO's own are named here (exerciseName). */
  exercises: Array<LoggedExercise & { name?: string }>;
  volumeKg: number;
  sets: number;
  records: NewRecord[];
  likes: number;
  liked: boolean;
  likedBy: FeedPerson[];
  comments: number;
  /** Your own, kept from your friends. */
  hidden?: boolean;
  /** The gym it was at, when one was tagged. */
  gym?: { id: string; name: string } | null;
}

export interface FeedComment {
  id: string;
  person: FeedPerson;
  you: boolean;
  body: string;
  createdAt: string;
  canDelete: boolean;
}

export interface FeedActivity {
  kind: 'like' | 'comment';
  person: FeedPerson;
  workoutId: string;
  workoutName: string;
  body?: string;
  at: string;
}

export interface FeedPage {
  /** Whether you share your own workouts. */
  sharing: boolean;
  items: FeedItem[];
  /** Where the next page starts; null at the end. */
  next: string | null;
  /** With the first page: friends' likes and comments on your workouts lately. */
  activity?: FeedActivity[];
  /** With the first page of one person's: who, and how many workouts they share (all of yours). */
  person?: { person: FeedPerson; workouts: number };
}

/** Each one's best on an exercise, in kg (null where there's none); a plank's longest or a carry's furthest when there is one. */
export interface HeadToHeadBest {
  heaviestKg: number | null;
  e1rmKg: number | null;
  mostReps: number | null;
  /** The least help on an assisted exercise, in kg: less is better (missing from older servers). */
  leastAssistKg?: number;
  longestSeconds?: number;
  furthestMetres?: number;
}

export interface HeadToHead {
  friend: FeedPerson;
  rows: Array<{ exerciseId: string; name?: string; you: HeadToHeadBest; them: HeadToHeadBest }>;
}

export interface BoardEntry {
  rank: number;
  displayName: string;
  avatarUrl: string | null;
  gyms: number;
  visits: number;
  you: boolean;
}

export interface Board {
  joined: boolean;
  rows: BoardEntry[];
  you: BoardEntry | null;
  people: number;
}

/** How busy members at a gym say it is now (domain busy.ts). */
export interface BusySummary {
  level: BusyLevel | null;
  count: number;
  latestAt: string | null;
  windowMinutes: number;
  minimum: number;
  mine: { level: BusyLevel; reportedAt: string } | null;
}

export interface OwnerSubmission {
  id: string;
  payload: OwnerUpdatePayload;
  status: 'pending' | 'approved' | 'rejected';
  reason: string | null;
  createdAt: string;
}

/** Whether a verified owner runs a gym, and (signed in) where you stand. */
export interface GymOwnerView {
  verified: boolean;
  since: string | null;
  updates: Array<{ kind: OwnerUpdatePayload['kind']; approvedAt: string }>;
  you: {
    owner: boolean;
    claim: { id: string; status: 'pending' | 'approved' | 'rejected'; reason: string | null; createdAt: string } | null;
    submissions: OwnerSubmission[];
  } | null;
}

/** One account, as an admin sees it (GET /api/admin/accounts). Never a password or a sign-in. */
export interface AdminAccount {
  id: string;
  email: string;
  name: string;
  role: string;
  /** Free, or Pro (a subscription or a gift). */
  plan: 'free' | 'pro';
  blocked: boolean;
  createdAt: string;
  lastSignInAt: string | null;
}

/** Every account on the server, newest first, and the numbers at a glance. */
export interface AccountsOverview {
  accounts: AdminAccount[];
  total: number;
  /** On Pro. */
  paying: number;
  newThisWeek: number;
  signedInThisWeek: number;
  staff: number;
  blocked: number;
}

export interface ModerationCounts {
  reviews: number;
  photos: number;
  ownerUpdates: number;
  /** Admins only; null for moderators. */
  claims: number | null;
}

export interface ClaimItem {
  id: string;
  gymId: string;
  createdAt: string;
  displayName: string;
  email: string;
  roleTitle: string;
  contact: string;
  evidence: string;
}

export interface OwnerUpdateItem {
  id: string;
  gymId: string;
  displayName: string;
  payload: OwnerUpdatePayload;
  createdAt: string;
}

export interface CollectionAnswer {
  gyms: CollectedGym[];
  resetAt: string | null;
}

export interface GymPhoto {
  id: string;
  /** Server-relative; pass through photoUrl(). */
  url: string;
  credit: string;
  createdAt: string;
}

export type AccessOutcome = 'walked_in' | 'booked_first' | 'turned_away';

/** Whether members say a gym has closed, over the last six months. */
export interface GymStatusSummary {
  closed: number;
  open: number;
  latestClosedOn: string | null;
  latestOpenOn: string | null;
  mine: { status: 'closed' | 'open'; seenOn: string } | null;
}

/** A member's price, visit or open/closed report, as moderators see it. */
/** A bug report as the app sends it. */
export interface BugReportDraft {
  /** A bug, or a copyright (takedown) notice. */
  topic: 'bug' | 'copyright';
  description: string;
  /** Where the team can reply, if the person asked for one. */
  replyTo: string | null;
  /** The app and device details the person agreed to send. */
  context: Array<{ label: string; value: string }>;
}

/** A bug report as moderators see it. */
export interface BugReportItem {
  id: string;
  topic: 'bug' | 'copyright';
  description: string;
  replyTo: string | null;
  reporter: { id: string; displayName: string | null; email: string | null } | null;
  context: Array<{ label: string; value: string }>;
  status: 'pending' | 'sent' | 'failed';
  attempts: number;
  lastError: string | null;
  createdAt: string;
  sentAt: string | null;
}

export interface MemberReport {
  kind: 'price' | 'access' | 'status';
  gymId: string;
  userId: string;
  author: string;
  amountMinor: number | null;
  currency: ReportCurrency | null;
  /** A visit's outcome, or for a status report, "closed" or "open". */
  outcome: AccessOutcome | 'closed' | 'open' | null;
  on: string;
  reportedAt: string;
}

/** How getting in went for members who visited as guests, in the last year. */
export interface AccessSummary {
  count: number;
  walkedIn: number;
  bookedFirst: number;
  turnedAway: number;
  latestVisitOn: string | null;
  mine: { outcome: AccessOutcome; visitedOn: string } | null;
}

/** What members paid for one casual visit: typical (median), range, how many, how recent. */
export interface PriceSummary {
  /** Null for a gym where no prices are kept (where the exchange rate is too unsettled to check one against). */
  currency: ReportCurrency | null;
  count: number;
  typicalMinor: number | null;
  lowMinor: number | null;
  highMinor: number | null;
  latestPaidOn: string | null;
  mine: { amountMinor: number; paidOn: string } | null;
}

export interface GoogleAuthor {
  name: string;
  uri: string | null;
  photoUri: string | null;
}

export interface GooglePlace {
  placeId: string;
  name: string;
  address: string | null;
  rating: number | null;
  ratingCount: number | null;
  openNow: boolean | null;
  hours: string[];
  phone: string | null;
  website: string | null;
  googleMapsUri: string | null;
  businessStatus: string | null;
  summary: string | null;
  type: string | null;
  phoneInternational: string | null;
  details: Array<{ group: 'Accessibility' | 'Parking' | 'Payments'; label: string; value: boolean }>;
  photos: Array<{ uri: string; authors: GoogleAuthor[] }>;
  reviews: Array<{ rating: number | null; text: string; when: string | null; author: GoogleAuthor; googleMapsUri: string | null }>;
}

export type GoogleResult =
  | { configured: false }
  | { configured: true; found: false; reason: 'demo' | 'no_match' }
  | { configured: true; found: true; place: GooglePlace };

/** A server path such as /api/photos/abc as a full URL. */
export function photoUrl(path: string): string | null {
  const base = apiBase();
  return base ? `${base}${path}` : null;
}

export interface EquipmentTally {
  equipmentTypeId: string;
  yes: number;
  no: number;
  /** Heaviest reported, for dumbbells. */
  maxWeightKg: number | null;
  lastReportedAt: string;
}

export interface EquipmentReportItem {
  equipmentTypeId: string;
  presence: 'yes' | 'no';
  maxWeightKg?: number | null;
}

export interface Account {
  id: string;
  email: string;
  displayName: string;
  role: 'member' | 'owner' | 'moderator' | 'admin';
  createdAt: string;
  /** False for an account made with Google or Apple until a password is set. Missing from older servers. */
  hasPassword?: boolean;
  /** Your profile picture, server-relative (pass through photoUrl()); null or missing: none. */
  avatarUrl?: string | null;
  /** Only the dev Pro account on a local server with GYMGO_DEV_PRO=on: testing shortcuts, such as collecting gyms from anywhere. */
  devTools?: boolean;
  /** The version of the terms (LEGAL_VERSION) this account last agreed to; null if never. Missing from older servers. */
  termsVersion?: string | null;
}

export type SignInProvider = 'google' | 'apple';

/** Which of Google and Apple sign-in the server has been set up for. */
export interface SignInProviders {
  google: { web: string | null; ios: string | null; android: string | null } | null;
  apple: boolean;
}

export interface SignInMethods {
  password: boolean;
  identities: Array<{ provider: SignInProvider; email: string | null; connectedAt: string }>;
}

export interface SubscriptionInfo {
  status: string;
  interval: BillingInterval | null;
  currency: BillingCurrency | null;
  amountMinor: number | null;
  renewsAt: string | null;
  endsAt: string | null;
  /** Stripe's page can change or cancel it (the local dev account's Pro can't be). Missing from older servers. */
  manageable?: boolean;
  /** In its free trial: `renewsAt` is when it ends and the first payment is taken (missing from older servers). */
  trial?: boolean;
  /** Who takes the payments: Stripe, or PayPal (missing from older servers: Stripe). */
  provider?: 'stripe' | 'paypal';
  /** Where a PayPal subscription is managed or cancelled: PayPal's automatic payments. */
  manageUrl?: string | null;
}

export interface BillingState {
  plan: PlanId;
  limits: PlanLimits;
  subscription: SubscriptionInfo | null;
  /** Payments are connected on the server. */
  available: boolean;
  /** Your own subscription is the dearer plan once sold, with its longer GymPal chats (missing from older servers). */
  max?: boolean;
  /** Pro through a gifted year. */
  grant?: { via: 'gift'; endsAt: string | null } | null;
  /** The free trial of monthly Pro this account can start (missing from older servers). */
  trial?: { days: number; offerEndsAt: string } | null;
}

export interface GiftBought {
  code: string;
  createdAt: string;
  redeemed: boolean;
  redeemedAt: string | null;
}

export interface PartnerPass {
  id: string;
  gymId: string;
  label: string;
  priceMinor: number;
  feeMinor: number;
  currency: BillingCurrency;
}

export interface PassBooking {
  id: string;
  gymId: string;
  label: string;
  forDate: string;
  code: string;
  totalMinor: number;
  currency: BillingCurrency;
}

/** A month's challenge: yours, your friends' who joined (their count and target only), and the cards you've earned. */
export interface ChallengeView {
  month: string;
  targets: number[];
  mine: { target: number; days: number; finished: boolean } | null;
  friends: Array<{ displayName: string; avatarUrl: string | null; pro?: boolean; target: number; days: number; finished: boolean; you: boolean }>;
  cards: Array<{ month: string; target: number; finishedAt: string }>;
}

/** A plan kept in the account, as it was when saved. */
export interface SavedWorkoutPlan {
  version: number;
  muscles: string[];
  goal: string | null;
  gymName: string | null;
  /** `group`: its superset or circuit, a letter shared with its neighbours (lib/supersets.ts). */
  items: Array<{ exerciseId: string; sets: number; reps: string; restSeconds: number; uses: string[]; confirmed: boolean; group?: string; note?: string; weight?: number; setReps?: string[]; setWeights?: Array<number | null> }>;
  uncovered: string[];
  /** Your notes on it (seat heights, cues), shown when you train it; up to 500 characters. */
  note?: string | null;
}

export interface SavedWorkout {
  id: string;
  name: string;
  gymId: string | null;
  createdAt: string;
  /** The folder it's kept in, or none (older servers leave it out). */
  folder?: string | null;
  plan: SavedWorkoutPlan;
}

/**
 * A change to a logged workout: here, while it waits to be sent
 * (lib/outbox.ts), else on the server under the id it has there. One being
 * sent this moment is waited for, so the change isn't lost between the two.
 */
async function onLogged<T>(id: string, here: () => Promise<T>, there: (id: string) => Promise<T>): Promise<T> {
  if (!isWaiting(id)) return there(id);
  await settled();
  const now = idNow(id);
  return isWaiting(now) ? here() : there(now);
}
const changeLogged = (token: string, id: string, changes: Partial<TrainingSession>): Promise<{ session: TrainingSession }> =>
  onLogged(
    id,
    async () => ({ session: await changeWaiting(id, changes) }),
    (now) => request<{ session: TrainingSession }>('PATCH', `/api/training/${encodeURIComponent(now)}`, { token, body: changes }),
  );

export const api = {
  gyms: () => request<{ gyms: GymRecord[]; attribution: string; generatedAt: string }>('GET', '/api/gyms'),
  /** Towns and suburbs anywhere called this, best first (for search on submit). */
  places: (q: string) => request<{ places: FoundPlace[]; attribution: string }>('GET', `/api/places?q=${encodeURIComponent(q)}`),
  /** One gym by id, including ones found by searching an area. */
  gym: (id: string) => request<{ gym: GymRecord }>('GET', `/api/gyms/${encodeURIComponent(id)}`),
  /** The gyms OpenStreetMap has in a box, anywhere, read live by the server and kept. */
  area: (box: { south: number; west: number; north: number; east: number }, home: string, token: string | null) =>
    request<{
      gyms: GymRecord[];
      fetchedAt: string | null;
      truncated: boolean;
      attribution: string;
      /** The country and time zone of the middle of the area. */
      where: { countryCode: string; timezone: string } | null;
    }>(
      'GET',
      `/api/area?${new URLSearchParams({
        south: box.south.toFixed(5),
        west: box.west.toFixed(5),
        north: box.north.toFixed(5),
        east: box.east.toFixed(5),
        // Free covers your own country; elsewhere the server wants Pro.
        home,
      }).toString()}`,
      { token },
    ),

  signUp: (body: { email: string; password: string; displayName: string; birthMonth: string; acceptTerms: true }) =>
    request<{ token: string; account: Account }>('POST', '/api/auth/signup', { body }),
  signIn: (body: { email: string; password: string }) => request<{ token: string; account: Account }>('POST', '/api/auth/login', { body }),
  /** Emails a link to choose a new password, if there's an account for the address (the answer's the same either way). */
  forgotPassword: (email: string) => request<{ sent: true; minutes: number }>('POST', '/api/auth/forgot', { body: { email } }),
  providers: () => request<SignInProviders>('GET', '/api/auth/providers'),
  /** Sign in (or, the first time, sign up) with a Google or Apple ID token. */
  signInWith: (
    provider: SignInProvider,
    body: { idToken: string; nonce: string | null; name?: string | null; birthMonth?: string; acceptTerms?: true },
  ) =>
    request<{ token: string; account: Account; created: boolean }>('POST', `/api/auth/${provider}`, { body }),
  signInMethods: (token: string) => request<SignInMethods>('GET', '/api/me/identities', { token }),
  connect: (token: string, provider: SignInProvider, body: { idToken: string; nonce: string | null }) =>
    request<{ connected: SignInProvider; email: string | null }>('POST', `/api/me/identities/${provider}`, { token, body }),
  disconnect: (token: string, provider: SignInProvider) => request<unknown>('DELETE', `/api/me/identities/${provider}`, { token }),
  signOut: (token: string) => request<unknown>('POST', '/api/auth/logout', { token }),
  me: (token: string) => request<{ account: Account }>('GET', '/api/me', { token }),
  deleteAccount: (token: string) => request<unknown>('DELETE', '/api/me', { token }),

  saved: (token: string) => request<{ gymIds: string[] }>('GET', '/api/saved', { token }),
  save: (token: string, gymId: string) => request<unknown>('PUT', `/api/saved/${encodeURIComponent(gymId)}`, { token }),
  unsave: (token: string, gymId: string) => request<unknown>('DELETE', `/api/saved/${encodeURIComponent(gymId)}`, { token }),

  reviews: (gymId: string, token: string | null) =>
    request<{ reviews: Review[]; mine: Review[] }>('GET', `/api/gyms/${encodeURIComponent(gymId)}/reviews`, { token }),
  postReview: (
    token: string,
    gymId: string,
    body: { overall: number; body: string; equipment?: number | null; cleanliness?: number | null; atmosphere?: number | null; value?: number | null },
  ) =>
    request<{ review: Review }>('POST', `/api/gyms/${encodeURIComponent(gymId)}/reviews`, { token, body }),

  photos: (gymId: string, token: string | null) =>
    request<{ photos: GymPhoto[]; mine: Array<{ id: string; status: string; createdAt: string }> }>(
      'GET',
      `/api/gyms/${encodeURIComponent(gymId)}/photos`,
      { token },
    ),
  uploadPhoto: (token: string, gymId: string, data: string) =>
    request<{ photo: { id: string; status: string } }>('POST', `/api/gyms/${encodeURIComponent(gymId)}/photos`, {
      token,
      body: { data, consent: true },
    }),
  covers: () => request<{ covers: Record<string, string> }>('GET', '/api/photos/covers'),
  equipment: (gymId: string, token: string | null) =>
    request<{ reporters: number; items: EquipmentTally[]; mine: EquipmentReportItem[] }>(
      'GET',
      `/api/gyms/${encodeURIComponent(gymId)}/equipment`,
      { token },
    ),
  reportEquipment: (token: string, gymId: string, items: EquipmentReportItem[]) =>
    request<unknown>('PUT', `/api/gyms/${encodeURIComponent(gymId)}/equipment`, { token, body: { items } }),
  gymStatus: (gymId: string, token: string | null) => request<GymStatusSummary>('GET', `/api/gyms/${encodeURIComponent(gymId)}/status`, { token }),
  reportGymStatus: (token: string, gymId: string, body: { status: 'closed' | 'open'; seenOn: string }) =>
    request<unknown>('PUT', `/api/gyms/${encodeURIComponent(gymId)}/status`, { token, body }),
  deleteGymStatus: (token: string, gymId: string) => request<unknown>('DELETE', `/api/gyms/${encodeURIComponent(gymId)}/status`, { token }),
  access: (gymId: string, token: string | null) => request<AccessSummary>('GET', `/api/gyms/${encodeURIComponent(gymId)}/access`, { token }),
  reportAccess: (token: string, gymId: string, body: { outcome: AccessOutcome; visitedOn: string }) =>
    request<unknown>('PUT', `/api/gyms/${encodeURIComponent(gymId)}/access`, { token, body }),
  deleteAccess: (token: string, gymId: string) => request<unknown>('DELETE', `/api/gyms/${encodeURIComponent(gymId)}/access`, { token }),
  /** Machine search: the gyms members say have any of these machines, tallied per machine. */
  reportedEquipment: (types: string[]) =>
    request<{ gyms: ReportedEquipment }>('GET', `/api/equipment/reported?types=${types.map(encodeURIComponent).join(',')}`),
  typicalPrices: () => request<{ typical: Record<string, { typicalMinor: number; count: number }> }>('GET', '/api/prices/typical'),
  /** Every gym's rating from its published reviews, for lists and cards. */
  reviewRatings: () => request<{ ratings: Record<string, RatingSummary> }>('GET', '/api/reviews/ratings'),
  prices: (gymId: string, token: string | null) => request<PriceSummary>('GET', `/api/gyms/${encodeURIComponent(gymId)}/prices`, { token }),
  reportPrice: (token: string, gymId: string, body: { amountMinor: number; paidOn: string }) =>
    request<unknown>('PUT', `/api/gyms/${encodeURIComponent(gymId)}/prices`, { token, body }),
  deletePrice: (token: string, gymId: string) => request<unknown>('DELETE', `/api/gyms/${encodeURIComponent(gymId)}/prices`, { token }),
  google: (gymId: string) => request<GoogleResult>('GET', `/api/gyms/${encodeURIComponent(gymId)}/google`),
  photoQueue: (token: string) =>
    request<{ photos: Array<{ id: string; gymId: string; credit: string; createdAt: string; dataUrl: string | null }> }>(
      'GET',
      '/api/moderation/photos',
      { token },
    ),
  moderatePhoto: (token: string, photoId: string, body: { decision: 'publish' | 'reject'; reason?: string }) =>
    request<unknown>('POST', `/api/moderation/photos/${encodeURIComponent(photoId)}`, { token, body }),

  billingPlans: () =>
    request<{
      available: boolean;
      prices: ProPrice[];
      gifts?: Array<{ currency: BillingCurrency; amountMinor: number }>;
      limits: Record<PlanId, PlanLimits>;
      /** The ways checkout will really take (missing from older servers). */
      payWith?: PayWith | null;
      /** Apple Pay's and Google Pay's own buttons, when the server has them set up (missing from older servers). */
      wallets?: WalletButtons | null;
    }>('GET', '/api/billing/plans'),
  billing: (token: string) => request<BillingState>('GET', '/api/billing', { token }),
  syncBilling: (token: string) => request<BillingState>('POST', '/api/billing/sync', { token }),
  checkout: (token: string, body: { interval: BillingInterval; currency: BillingCurrency; returnUrl: string; trial?: boolean }) =>
    request<{ url: string }>('POST', '/api/billing/checkout', { token, body }),
  /** The checkout behind Apple Pay's or Google Pay's own button on the Pro page: Stripe.js opens it with the client secret. */
  walletCheckout: (token: string, body: { interval: BillingInterval; currency: BillingCurrency; returnUrl: string; trial?: boolean }) =>
    request<{ clientSecret: string }>('POST', '/api/billing/wallet', { token, body }),
  /** PayPal's page to approve a Pro subscription paid with PayPal (GymGO's own PayPal account). */
  paypalCheckout: (token: string, body: { interval: BillingInterval; currency: BillingCurrency; returnUrl: string; trial?: boolean }) =>
    request<{ url: string }>('POST', '/api/billing/paypal/checkout', { token, body }),
  giftCheckout: (token: string, body: { currency: BillingCurrency; returnUrl: string }) => request<{ url: string }>('POST', '/api/billing/gift', { token, body }),
  giftsBought: (token: string) => request<{ gifts: GiftBought[] }>('GET', '/api/billing/gifts', { token }),
  redeemGift: (token: string, code: string) => request<BillingState>('POST', '/api/billing/redeem', { token, body: { code } }),
  gymPasses: (gymId: string) => request<{ passes: PartnerPass[]; available: boolean }>('GET', `/api/gyms/${encodeURIComponent(gymId)}/passes`),
  bookPass: (token: string, passId: string, body: { forDate: string; returnUrl: string }) =>
    request<{ url: string }>('POST', `/api/passes/${encodeURIComponent(passId)}/book`, { token, body }),
  myPasses: (token: string) => request<{ bookings: PassBooking[] }>('GET', '/api/passes/mine', { token }),
  billingPortal: (token: string, returnUrl: string) => request<{ url: string }>('POST', '/api/billing/portal', { token, body: { returnUrl } }),

  workouts: (token: string) => request<{ workouts: SavedWorkout[] }>('GET', '/api/workouts', { token }),
  saveWorkout: (token: string, body: { name: string; gymId: string | null; plan: Omit<SavedWorkoutPlan, 'version'>; folder?: string | null }) =>
    request<{ workout: SavedWorkout }>('POST', '/api/workouts', { token, body }),
  deleteWorkout: (token: string, id: string) => request<unknown>('DELETE', `/api/workouts/${encodeURIComponent(id)}`, { token }),
  /** Pro: a saved workout's name and plan, changed in place. */
  editWorkout: (token: string, id: string, body: { name: string; plan: Omit<SavedWorkoutPlan, 'version'> }) =>
    request<{ workout: SavedWorkout }>('PATCH', `/api/workouts/${encodeURIComponent(id)}`, { token, body }),
  /** A saved workout into a folder, or out of one (null). Anyone may: it's tidying. */
  moveWorkout: (token: string, id: string, folder: string | null) =>
    request<{ workout: SavedWorkout }>('PATCH', `/api/workouts/${encodeURIComponent(id)}`, { token, body: { folder } }),
  /** My workouts in this order, first to last. Anyone may: it's tidying. */
  orderWorkouts: (token: string, ids: string[]) => request<{ ordered: number }>('PUT', '/api/workouts/order', { token, body: { ids } }),
  /** A folder renamed for all its workouts; to null, they leave it and the folder goes. */
  renameWorkoutFolder: (token: string, from: string, to: string | null) => request<{ moved: number }>('PATCH', '/api/workouts/folders', { token, body: { from, to } }),

  /** Exercises and splits of your own (making or changing them is Pro). */
  /** MET Norway's forecast for the middle of your own map square: the block's south-west corner, as the gym lookup sends it (lib/weather.ts). */
  weather: (token: string, block: { south: number; west: number }) =>
    request<{ weather: Weather }>('GET', `/api/weather?south=${block.south.toFixed(1)}&west=${block.west.toFixed(1)}`, { token }),
  ownExercises: (token: string) => request<{ exercises: OwnExercise[] }>('GET', '/api/own-exercises', { token }),
  addOwnExercise: (token: string, body: OwnExerciseFields) => request<{ exercise: OwnExercise }>('POST', '/api/own-exercises', { token, body }),
  changeOwnExercise: (token: string, id: string, body: OwnExerciseFields) =>
    request<{ exercise: OwnExercise }>('PATCH', `/api/own-exercises/${encodeURIComponent(id)}`, { token, body }),
  deleteOwnExercise: (token: string, id: string) => request<unknown>('DELETE', `/api/own-exercises/${encodeURIComponent(id)}`, { token }),
  splits: (token: string) => request<{ splits: Split[] }>('GET', '/api/splits', { token }),
  addSplit: (token: string, body: SplitFields) => request<{ split: Split }>('POST', '/api/splits', { token, body }),
  changeSplit: (token: string, id: string, body: SplitFields) => request<{ split: Split }>('PATCH', `/api/splits/${encodeURIComponent(id)}`, { token, body }),
  deleteSplit: (token: string, id: string) => request<unknown>('DELETE', `/api/splits/${encodeURIComponent(id)}`, { token }),

  /** Your training log, newest first. */
  training: (token: string) => request<{ sessions: TrainingSession[] }>('GET', '/api/training', { token }),
  logTraining: (token: string, body: Omit<TrainingSession, 'id'>) => request<{ session: TrainingSession }>('POST', '/api/training', { token, body }),
  deleteTraining: (token: string, id: string) => onLogged<unknown>(id, () => dropWaiting(id), (now) => request<unknown>('DELETE', `/api/training/${encodeURIComponent(now)}`, { token })),
  /** Change what a logged session was: its name, unit, when it finished and its sets (checked as a new one is). */
  editTraining: (token: string, id: string, changes: Partial<Pick<TrainingSession, 'name' | 'unit' | 'startedAt' | 'finishedAt' | 'exercises'>>) =>
    changeLogged(token, id, changes),
  /** Add, change or (null) clear the note on a logged session. */
  noteTraining: (token: string, id: string, note: string | null) =>
    changeLogged(token, id, { note }),

  /** Your gym collection on the account, and when it was last reset. */
  collection: (token: string) => request<CollectionAnswer>('GET', '/api/collection', { token }),
  busy: (gymId: string, token: string | null) => request<BusySummary>('GET', `/api/gyms/${encodeURIComponent(gymId)}/busy`, { token }),
  reportBusy: (token: string, gymId: string, level: BusyLevel) => request<unknown>('PUT', `/api/gyms/${encodeURIComponent(gymId)}/busy`, { token, body: { level } }),
  deleteBusy: (token: string, gymId: string) => request<unknown>('DELETE', `/api/gyms/${encodeURIComponent(gymId)}/busy`, { token }),
  gymOwner: (gymId: string, token: string | null) => request<GymOwnerView>('GET', `/api/gyms/${encodeURIComponent(gymId)}/owner`, { token }),
  claimGym: (token: string, gymId: string, body: { roleTitle: string; contact: string; evidence: string }) =>
    request<unknown>('POST', `/api/gyms/${encodeURIComponent(gymId)}/claim`, { token, body }),
  submitOwnerUpdate: (token: string, gymId: string, body: Record<string, unknown>) =>
    request<unknown>('POST', `/api/gyms/${encodeURIComponent(gymId)}/owner-updates`, { token, body }),
  moderationCounts: (token: string) => request<ModerationCounts>('GET', '/api/moderation/counts', { token }),
  /** Admins only: every account on this server. */
  adminAccounts: (token: string) => request<AccountsOverview>('GET', '/api/admin/accounts', { token }),
  claimQueue: (token: string) => request<{ claims: ClaimItem[] }>('GET', '/api/moderation/claims', { token }),
  decideClaim: (token: string, id: string, body: { decision: 'approve' | 'reject'; reason?: string }) =>
    request<unknown>('POST', `/api/moderation/claims/${encodeURIComponent(id)}`, { token, body }),
  ownerUpdateQueue: (token: string) => request<{ updates: OwnerUpdateItem[] }>('GET', '/api/moderation/owner-updates', { token }),
  decideOwnerUpdate: (token: string, id: string, body: { decision: 'approve' | 'reject'; reason?: string }) =>
    request<unknown>('POST', `/api/moderation/owner-updates/${encodeURIComponent(id)}`, { token, body }),
  /** Keep a workout from your friends' feed, or show it again. */
  hideTraining: (token: string, id: string, hidden: boolean) =>
    changeLogged(token, id, { hidden }),
  /** Tag the gym a logged workout was at (one GymGO knows), or null for none. */
  tagTrainingGym: (token: string, id: string, gymId: string | null) =>
    changeLogged(token, id, { gymId }),
  /** Your friends' shared workouts (and yours, while you share), newest first. */
  feed: (token: string, after: string | null = null, person: string | null = null) => {
    const query = [after ? `after=${encodeURIComponent(after)}` : null, person ? `person=${encodeURIComponent(person)}` : null].filter(Boolean).join('&');
    return request<FeedPage>('GET', `/api/feed${query ? `?${query}` : ''}`, { token });
  },
  feedItem: (token: string, id: string) => request<{ item: FeedItem; comments: FeedComment[]; sharing: boolean }>('GET', `/api/feed/${encodeURIComponent(id)}`, { token }),
  likeWorkout: (token: string, id: string, like: boolean) => request<{ likes: number; liked: boolean }>(like ? 'PUT' : 'DELETE', `/api/feed/${encodeURIComponent(id)}/like`, { token }),
  commentOnWorkout: (token: string, id: string, body: string) => request<{ comment: FeedComment }>('POST', `/api/feed/${encodeURIComponent(id)}/comments`, { token, body: { body } }),
  deleteComment: (token: string, id: string) => request<unknown>('DELETE', `/api/feed/comments/${encodeURIComponent(id)}`, { token }),
  reportComment: (token: string, id: string) => request<{ reported: boolean }>('POST', `/api/feed/comments/${encodeURIComponent(id)}/report`, { token }),
  /** Pro: your best and a friend's, on the exercises you've both done. */
  headToHead: (token: string, friendId: string) => request<HeadToHead>('GET', `/api/feed/compare/${encodeURIComponent(friendId)}`, { token }),
  /** Whether your friends see the workouts you log. */
  shareWorkouts: (token: string, workouts: boolean) => request<{ workouts: boolean }>('PUT', '/api/me/sharing', { token, body: { workouts } }),
  friends: (token: string) => request<FriendsOverview>('GET', '/api/friends', { token }),
  addFriend: (token: string, code: string) => request<{ status: 'requested' | 'accepted'; friend: Person }>('POST', '/api/friends', { token, body: { code } }),
  acceptFriend: (token: string, id: string) => request<FriendsOverview>('POST', `/api/friends/${encodeURIComponent(id)}/accept`, { token }),
  removeFriend: (token: string, id: string) => request<unknown>('DELETE', `/api/friends/${encodeURIComponent(id)}`, { token }),
  friendCollection: (token: string, id: string) =>
    request<{ friend: Person; totals: CollectionTotals; cards: FriendCard[] }>('GET', `/api/friends/${encodeURIComponent(id)}/collection`, { token }),
  invite: (token: string, id: string, body: { gymId: string; gymName: string; at: string; note?: string }) =>
    request<TrainInvite>('POST', `/api/friends/${encodeURIComponent(id)}/invites`, { token, body }),
  answerInvite: (token: string, id: string, answer: 'yes' | 'no') => request<TrainInvite>('POST', `/api/invites/${encodeURIComponent(id)}`, { token, body: { answer } }),
  cancelInvite: (token: string, id: string) => request<unknown>('DELETE', `/api/invites/${encodeURIComponent(id)}`, { token }),
  /** This month's challenge as your time zone sees it (server challenges.ts). */
  challenges: (token: string, timeZone: string) => request<ChallengeView>('GET', `/api/challenges?tz=${encodeURIComponent(timeZone)}`, { token }),
  joinChallenge: (token: string, month: string, target: number, timeZone: string) =>
    request<ChallengeView>('PUT', `/api/challenges/${encodeURIComponent(month)}`, { token, body: { target, timeZone } }),
  leaveChallenge: (token: string, month: string) => request<unknown>('DELETE', `/api/challenges/${encodeURIComponent(month)}`, { token }),
  setLeaderboard: (token: string, join: boolean) => request<{ leaderboard: boolean }>('PUT', '/api/me/leaderboard', { token, body: { join } }),
  leaderboard: (token: string, scope: 'everyone' | 'friends', city: { city: string; countryCode: string } | null) =>
    request<Board>(
      'GET',
      `/api/leaderboard?scope=${scope}${city ? `&city=${encodeURIComponent(city.city)}&country=${encodeURIComponent(city.countryCode)}` : ''}`,
      { token },
    ),
  /** Merged into the account's (up to 200 gyms at a time); a 409 `collection_reset` when it was reset since `resetAt`. */
  syncCollection: (token: string, gyms: CollectedGym[], resetAt: string | null) =>
    request<CollectionAnswer>('PUT', '/api/collection', { token, body: { gyms, resetAt } }),
  /** Every gym and visit removed from the account. */
  resetCollection: (token: string) => request<CollectionAnswer>('DELETE', '/api/collection', { token }),

  rename: (token: string, displayName: string) => request<{ account: Account }>('PATCH', '/api/me', { token, body: { displayName } }),
  /** Agree to the terms as they are now (after they've changed). */
  agreeToTerms: (token: string, version: string) => request<{ account: Account }>('POST', '/api/me/terms', { token, body: { version } }),
  /** A new profile picture (base64 JPEG or PNG, up to 2 MB). */
  setAvatar: (token: string, data: string) => request<{ account: Account }>('PUT', '/api/me/avatar', { token, body: { data } }),
  removeAvatar: (token: string) => request<{ account: Account }>('DELETE', '/api/me/avatar', { token }),
  changePassword: (token: string, body: { currentPassword: string; newPassword: string }) =>
    request<unknown>('POST', '/api/me/password', { token, body }),
  exportMyData: (token: string) => request<Record<string, unknown>>('GET', '/api/me/export', { token }),
  memberReports: (token: string) => request<{ reports: MemberReport[] }>('GET', '/api/moderation/member-reports', { token }),
  removeMemberReport: (token: string, report: Pick<MemberReport, 'kind' | 'gymId' | 'userId'>) =>
    request<unknown>(
      'DELETE',
      `/api/moderation/member-reports/${report.kind}/${encodeURIComponent(report.gymId)}/${encodeURIComponent(report.userId)}`,
      { token },
    ),
  /** Send a bug report to the GymGO team. `emailed` says whether the email has gone yet (it's kept either way). */
  reportBug: (token: string | null, report: BugReportDraft) => request<{ id: string; emailed: boolean }>('POST', '/api/bug-reports', { token, body: report }),
  /** Where to send a copyright (DMCA) notice, once the owner has registered an agent. */
  legal: () =>
    request<{
      copyrightAgent: { name: string; address: string | null; email: string | null } | null;
      /** Who runs GymGO; missing from older servers. */
      operator?: LegalOperator;
      version?: string;
    }>('GET', '/api/legal'),
  /** Moderators: the latest bug reports, and whether this server emails them. */
  bugReports: (token: string) => request<{ emailing: boolean; reports: BugReportItem[] }>('GET', '/api/moderation/bug-reports', { token }),
  moderationQueue: (token: string) => request<{ reviews: Review[] }>('GET', '/api/moderation/reviews', { token }),
  moderate: (token: string, reviewId: string, body: { decision: 'publish' | 'reject'; reason?: string }) =>
    request<unknown>('POST', `/api/moderation/reviews/${encodeURIComponent(reviewId)}`, { token, body }),
  /**
   * Whether GymPal, the chat, can answer you on this server (it needs the
   * owner's keys), your plan's questions a day, the AI service your chats go
   * to, and whether it can build workouts for you (Pro, once the
   * owner has set up the paid service).
   */
  gymPal: () => request<{ on: boolean; pro?: boolean; perDay?: number; service?: string | null; actions?: boolean; starter?: boolean }>('GET', '/api/gympal'),
  /**
   * GymPal's answer to the last question in the conversation (the latest 10,
   * or 30 with Pro), with what the screen shows, and, for Pro with the switch
   * on, a summary of your own training log the server makes. Each answer
   * comes signed (`sig`), to be sent back with it; `refused` marks GymPal's
   * fixed refusal, and `action` a workout it built (Pro, from the
   * `exercises` sent).
   */
  askGymPal: (
    messages: ChatTurn[],
    extra: { context?: string | null; useLog?: boolean; exercises?: Array<{ id: string; name: string; measure: 'reps' | 'time' | 'distance' }> | null } = {},
  ) =>
    request<{ reply: string; sig?: string; refused?: boolean; action?: GymPalAction }>('POST', '/api/gympal', {
      body: { messages, ...(extra.context ? { context: extra.context } : {}), ...(extra.useLog ? { useLog: true } : {}), ...(extra.exercises?.length ? { exercises: extra.exercises } : {}) },
    }),
  /** GymGO Pro: a workout GymPal builds from your request, from the exercises sent (the server keeps only those). */
  gymPalWorkout: (body: { request: string; exercises: Array<{ id: string; name: string; measure: 'reps' | 'time' | 'distance' }>; useLog?: boolean }) =>
    request<{ workout: BuiltWorkout }>('POST', '/api/gympal/workout', { body }),
  /** GymGO Pro: GymPal's coach's note on a workout you logged, beside your recent ones. */
  gymPalNote: (sessionId: string) => request<{ note: string }>('POST', '/api/gympal/note', { body: { sessionId } }),
  /**
   * GymPal's one free workout, once per account, from the welcome tour's answers (lib/firstWorkout.ts) and the
   * exercises their kit allows. Given up after 45 seconds, or when `signal` says stop: then it isn't used up.
   */
  gymPalStarter: (body: { answers: Record<string, unknown>; exercises: Array<{ id: string; name: string; measure: 'reps' | 'time' | 'distance' }> }, signal?: AbortSignal) =>
    request<{ workout: BuiltWorkout }>('POST', '/api/gympal/starter', { body, signal, timeoutMs: 45_000 }),
};

/** A workout GymPal built (GymGO Pro). */
export interface BuiltWorkout {
  name: string;
  note: string | null;
  items: Array<{ exerciseId: string; sets: number; reps: string; restSeconds: number }>;
}

/** One message in a chat with GymPal: an answer goes back with the signature it came with. */
export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
  sig?: string;
}

/** Something GymPal did for you in the chat, to check and tap: a workout it built. */
export type GymPalAction = { type: 'workout'; workout: BuiltWorkout };
