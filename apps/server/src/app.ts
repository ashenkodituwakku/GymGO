/**
 * The HTTP API.
 *
 *   GET    /api/health
 *   GET    /api/gyms                      every gym record, with its sources
 *   GET    /api/gyms/:gymId               one gym's record, including ones found by searching an area
 *   GET    /api/area?south&west&north&east&home  gyms on OpenStreetMap in that box, read live and kept; outside `home`, Pro only
 *   GET    /api/country/:cc/pack?home     every gym in a country, gzipped, for the app to keep (202 while it's built)
 *   GET    /api/country/:cc/pack/status?home  whether that pack is ready, and its size
 *   GET    /api/places?q=                 towns and suburbs in AU and the US by name (for search on submit)
 *   POST   /api/auth/signup               { email, password, displayName, birthMonth: 'YYYY-MM' } (13 and over)
 *   POST   /api/auth/login                { email, password }
 *   POST   /api/auth/logout
 *   GET    /api/auth/providers            which of Google and Apple sign-in are on, and Google's client ids
 *   POST   /api/auth/google               { idToken, nonce, birthMonth? } -> signed in (the account is made the first time, 13 and over)
 *   POST   /api/auth/apple                { idToken, nonce, name? } -> signed in (likewise)
 *   GET    /api/me/identities             how you can sign in: password, Google, Apple
 *   POST   /api/me/identities/:provider   { idToken, nonce } -> Google or Apple connected to this account
 *   DELETE /api/me/identities/:provider   disconnected (never the last way in)
 *   GET    /api/me                        the signed-in account
 *   DELETE /api/me                        delete the account and its data
 *   GET    /api/saved                     { gymIds }
 *   PUT    /api/saved/:gymId
 *   DELETE /api/saved/:gymId
 *   GET    /api/me/export                 everything held about you, as a JSON file
 *   PATCH  /api/me                        { displayName } -> your account, renamed
 *   POST   /api/me/password               { currentPassword, newPassword } -> changed; other devices signed out
 *   PUT    /api/me/avatar                 { data (base64 JPEG/PNG) } -> your account, with its new profile picture
 *   DELETE /api/me/avatar                 your account, with no profile picture
 *   GET    /api/avatars/:id               a profile picture (the id is random and changes with each picture)
 *   GET    /api/gyms/:gymId/reviews       published reviews, plus your own
 *   POST   /api/gyms/:gymId/reviews       { overall, body, visitedOn?, equipment?, cleanliness?, atmosphere?, value? } -> held for moderation
 *   GET    /api/gyms/:gymId/photos        published photos, plus your own waiting ones
 *   POST   /api/gyms/:gymId/photos        { data (base64 JPEG/PNG), consent: true } -> held for moderation
 *   GET    /api/photos/covers             { gymId: url } of each gym's newest published photo
 *   GET    /api/photos/:id                a published photo's image
 *   GET    /api/gyms/:gymId/equipment     what members say the gym has, tallied (plus your own)
 *   PUT    /api/gyms/:gymId/equipment     { items: [{ equipmentTypeId, presence, maxWeightKg? }] } -> your report
 *   GET    /api/equipment/reported?types= { gymId: { typeId: { yes, no, maxWeightKg } } } for the gyms members say have any of them
 *   GET    /api/gyms/:gymId/prices        what members paid for a casual visit: count, typical, range (plus yours)
 *   PUT    /api/gyms/:gymId/prices        { amountMinor, paidOn } -> your report (replaces your last)
 *   DELETE /api/gyms/:gymId/prices        take back your report
 *   GET    /api/prices/typical            { gymId: { typicalMinor, count } } for every gym members have priced
 *   GET    /api/reviews/ratings           { gymId: { average, count } } from published reviews, for every gym that has any
 *   GET    /api/gyms/:gymId/access        how visiting went for members: walked in / booked first / turned away
 *   PUT    /api/gyms/:gymId/access        { outcome, visitedOn } -> your report (replaces your last)
 *   DELETE /api/gyms/:gymId/access        take back your report
 *   GET    /api/gyms/:gymId/status        whether members say it has closed: closed / still open counts
 *   PUT    /api/gyms/:gymId/status        { status: 'closed' | 'open', seenOn } -> your report (replaces your last)
 *   DELETE /api/gyms/:gymId/status        take back your report
 *   GET    /api/gyms/:gymId/busy          how busy members at the gym say it is now: a level once 3 said so in the last hour (plus yours)
 *   PUT    /api/gyms/:gymId/busy          { level: 'quiet' | 'steady' | 'busy' | 'packed' } -> your report (replaces your last)
 *   DELETE /api/gyms/:gymId/busy          take back your report
 *   GET    /api/gyms/:gymId/owner         whether a verified owner runs it, its approved updates, and (signed in) your claim and submissions
 *   POST   /api/gyms/:gymId/claim         { roleTitle, contact, evidence } -> a claim, for an admin to check
 *   POST   /api/gyms/:gymId/owner-updates the gym's owner: { kind: 'visitor_hours', alwaysOpen, windows } or { kind: 'casual_price', amountMinor, anyoneCanBuy, photoIdRequired } -> waits for a moderator
 *   GET    /api/gyms/:gymId/google        live Google Maps details (only with the owner's key)
 *   GET    /api/gyms/:gymId/icon          the icon from the gym's own website, or its chain's (PNG/JPEG/WebP/GIF), or 404
 *   GET    /api/gyms/:gymId/icon-colour   { colour: '#RRGGBB' | null, from }: that icon's own colour, for the gym's collection card; or 404
 *   GET    /api/gyms/:gymId/photo         the photo the gym's own website shares (JPEG/PNG/WebP), or 404
 *   GET    /api/gyms/:gymId/photo/:n      its website's photo n (0 is the one above; up to 3), or 404
 *   GET    /api/gyms/:gymId/site-photos   { count, from }: how many photos its own website gives, and the site
 *   GET    /api/billing/plans             GymGO Pro's prices, and whether it's on sale
 *   GET    /api/billing                   your plan (Free or Pro) and subscription
 *   POST   /api/billing/checkout          { interval, currency, returnUrl, plan?, trial? } -> { url } of Stripe Checkout
 *   POST   /api/billing/wallet            { interval, currency, returnUrl, plan?, trial? } -> { clientSecret } for Apple Pay's or Google Pay's button
 *   POST   /api/billing/portal            { returnUrl } -> { url } of Stripe's page to manage or cancel
 *   POST   /api/billing/gift              { currency, returnUrl } -> { url } of Stripe Checkout for a year of Pro as a gift code
 *   GET    /api/billing/gifts             the gift codes you bought, and whether they've been used
 *   POST   /api/billing/redeem            { code } -> a year of Pro (after any gift still running); your plan
 *   GET    /api/gyms/:gymId/passes        day passes GymGO has agreed with the gym (none until the owner adds one)
 *   POST   /api/passes/:id/book           { forDate, returnUrl } -> { url } of Stripe Checkout: the pass and GymGO's fee
 *   GET    /api/passes/mine               your paid day passes, with the code to show
 *   POST   /api/admin/passes              admins: { gymId, label, priceMinor, feeMinor, currency } -> a partner day pass
 *   DELETE /api/admin/passes/:id          admins: take a pass off sale
 *   GET    /api/admin/accounts            admins: every account (email, name, role, plan, blocked, made, last signed in) and totals
 *   POST   /api/billing/sync              re-read your subscription from Stripe
 *   GET    /api/billing/return            where Stripe sends people back to; forwards them into the app
 *   POST   /api/billing/webhook           Stripe's events (signature checked)
 *   POST   /api/billing/paypal/checkout   { interval, currency, returnUrl, plan?, trial? } -> { url } of PayPal's page to approve
 *   GET    /api/billing/paypal/return     where PayPal sends people back to; records the subscription, forwards into the app
 *   POST   /api/billing/paypal/webhook    PayPal's events (signature checked by PayPal)
 *   GET    /api/workouts                  your saved workouts
 *   POST   /api/workouts                  Pro: { name, gymId?, plan } -> saved
 *   DELETE /api/workouts/:id
 *   PATCH  /api/workouts/:id              Pro: { name, plan } -> the saved workout, changed; { folder } alone: anyone
 *   PATCH  /api/workouts/folders          { from, to } -> renames a folder (to null: its workouts leave it)
 *   PUT    /api/workouts/order            { ids } -> { ordered }: My workouts in that order (anyone: it's tidying)
 *   GET    /api/own-exercises             { exercises }: the exercises you made, archived ones too (for your history's names)
 *   POST   /api/own-exercises             Pro: { name, primary, secondary, kit, timed, distance?, cue, drawnAs } -> { exercise }
 *   PATCH  /api/own-exercises/:id         Pro: the same -> { exercise }
 *   DELETE /api/own-exercises/:id         archived: no longer offered, still named in what you logged
 *   GET    /api/splits                    { splits }: the splits you made
 *   POST   /api/splits                    Pro: { name, days: [{ name, items: [{ exerciseId, sets, reps, restSeconds, group? }] }] } -> { split }
 *   PATCH  /api/splits/:id                Pro: the same -> { split }
 *   DELETE /api/splits/:id
 *   GET    /api/training                  the sessions you've logged, newest first
 *   POST   /api/training                  { name, unit, startedAt, finishedAt, workoutId?, gymId?, exercises, note? } -> logged (sent again: the one already logged)
 *   PATCH  /api/training/:id              { note: string | null } -> the session with its note (up to 500 characters; null or blank clears it); { hidden } keeps it from your friends' feed; { gymId } tags the gym it was at (null: none)
 *   DELETE /api/training/:id
 *   GET    /api/collection                your gym collection (gyms checked in at, and the days) and when it was last reset
 *   PUT    /api/collection                { gyms, resetAt } -> merged into the account's (never overwritten); 409 when reset elsewhere since
 *   DELETE /api/collection                reset: every gym and visit removed, and the reset remembered
 *   GET    /api/feed?after=&person=       your friends' shared workouts (and yours, while you share), newest first: { sharing, items, next, activity (first page) }; person= one friend's (or your own) with their count
 *   GET    /api/feed/:id                  one workout in the feed, with its comments
 *   GET    /api/feed/compare/:friendId    Pro: head to head, your best and a sharing friend's on the exercises you've both done
 *   PUT    /api/feed/:id/like             like it (DELETE: take the like back) -> { likes, liked }
 *   POST   /api/feed/:id/comments         { body } -> a comment (up to 300 characters)
 *   DELETE /api/feed/comments/:id         your comment, one on your workout, or (moderators) any
 *   POST   /api/feed/comments/:id/report  report a comment to the team
 *   PUT    /api/me/sharing                { workouts } -> whether your friends see the workouts you log
 *   GET    /api/friends                   your friend code, friends (with totals), requests both ways, invites to train, whether you're on the leaderboard
 *   POST   /api/friends                   { code } -> asks them (or, if they'd asked you, you're friends)
 *   POST   /api/friends/:id/accept        accept their request
 *   DELETE /api/friends/:id               unfriend, turn down, or take back a request (their invites go too)
 *   GET    /api/friends/:id/collection    a friend's cards (look and visit count, no days) and totals
 *   POST   /api/friends/:id/invites       { gymId, gymName, at, note? } -> an invite to train
 *   POST   /api/invites/:id               { answer: 'yes' | 'no' } -> your answer to an invite
 *   DELETE /api/invites/:id               take back an invite you sent
 *   PUT    /api/me/leaderboard            { join } -> on or off the public leaderboard
 *   GET    /api/challenges?tz=            this month's challenge: your target and count, and friends who joined (counts and targets only)
 *   PUT    /api/challenges/:month         { target, timeZone } -> join it, or change your target
 *   DELETE /api/challenges/:month         leave it
 *   GET    /api/leaderboard?scope=everyone|friends&city=&country=   ranked by gyms, then visits
 *   GET    /api/moderation/reviews        moderators: the queue
 *   POST   /api/moderation/reviews/:id    moderators: { decision, reason? }
 *   GET    /api/moderation/photos         moderators: photos waiting
 *   POST   /api/moderation/photos/:id     moderators: { decision, reason? }
 *   GET    /api/moderation/member-reports moderators: the latest price and visit reports, with who sent them
 *   GET    /api/moderation/counts         moderators: how many of each are waiting
 *   GET    /api/moderation/claims         admins: gym claims waiting, with their evidence
 *   POST   /api/moderation/claims/:id     admins: { decision: 'approve' | 'reject', reason? }
 *   GET    /api/moderation/owner-updates  moderators: owners' submissions waiting
 *   POST   /api/moderation/owner-updates/:id  moderators: { decision: 'approve' | 'reject', reason? }
 *   GET    /api/legal                     who runs GymGO, the terms' version, and the copyright agent once registered
 *   GET    /terms /privacy /refunds /community /legal   the legal documents, as public pages
 *   GET    /.well-known/security.txt      where to report a security problem (once GYMGO_CONTACT_EMAIL is set)
 *   POST   /api/me/terms                  signed in: { version } -> agree to the terms as they are now
 *   POST   /api/auth/forgot               { email } -> emails a link to choose a new password (same answer for any address)
 *   GET    /reset-password?token=         the page that link opens; POST it to set the new password
 *   POST   /api/bug-reports               anyone: { description, topic?: 'bug' | 'copyright', replyTo?, context? } -> kept, and emailed to the team
 *   GET    /api/moderation/bug-reports    moderators: the latest bug reports, and whether each was emailed
 *   GET    /api/weather?south=&west=      { weather }: MET Norway's forecast for the middle of that block's own map square (weather.ts), the next 12 hours
 *   POST   /api/gympal/workout            Pro: { request, exercises: [{ id, name, measure }], useLog? } -> { workout: { name, note, items } }, built by GymPal from those exercises only
 *   POST   /api/gympal/note               Pro: { sessionId } -> { note }: GymPal's coach's note on a workout you logged, beside your recent ones
 *   POST   /api/gympal/starter            signed in, once per account: { answers: { goal, level, place, kit, minutes, focus, days }, exercises } -> { workout }: GymPal's one free workout, from the welcome tour's answers (gymPalStarter.ts)
 *   GET    /api/gympal                    { on, pro, max, perDay, service, actions, starter }: whether GymPal, the chat, can answer you on this server, your plan's questions a day, the AI service your chats go to, whether it can build workouts for you, and whether it can still build your one free workout
 *   POST   /api/gympal                    { messages: [{ role, content, sig? }], context?, useLog?, exercises? } -> { reply, sig, refused?, action? }: Pro from the paid service (with actions: a workout built from `exercises`), Free from the free models; behind the guard (gymPalGuard.ts)
 *   DELETE /api/moderation/member-reports/:kind/:gymId/:userId   moderators: remove one
 *
 * Every route that changes something re-checks permission here with the
 * shared domain rules. The app hiding a button is not access control.
 */

import { ChallengeError, Challenges } from './challenges';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import { gunzipSync, gzipSync } from 'node:zlib';
import {
  applyOwnerUpdates,
  BUSY_MINIMUM,
  BUSY_WINDOW_MINUTES,
  busyNow,
  isBusyLevel,
  type BusyLevel,
  ANONYMOUS,
  DEFAULT_OPERATOR,
  LEGAL_UPDATED,
  LEGAL_VERSION,
  isLegalDocId,
  type LegalDocId,
  type LegalOperator,
  EQUIPMENT_TYPES,
  LIMITS,
  can,
  priceLabel,
  publishedReviews,
  reportCurrency,
  visitPriceRange,
  type BillingCurrency,
  type BillingInterval,
  type GymRecord,
  type Permission,
  type Review,
  type User,
  chainSiteFor,
  COLLECTION_MAX_GYMS,
  cleanCollectedGym,
  mergeCollectedGym,
  isDoneSet,
  cleanPlanWeight,
  cleanSetReps,
  cleanSetWeights,
  PLAN_WEIGHT_MAX,
  type CollectedGym,
} from '@gymgo/domain';
import {
  AttemptLimiter,
  AuthInputError,
  TermsNeededError,
  TooYoungError,
  accountForToken,
  checkTermsAccepted,
  RESET_MINUTES,
  accountForResetToken,
  findByEmail,
  finishPasswordReset,
  forgetExpired,
  startPasswordReset,
  checkAge,
  checkLogin,
  createAccount,
  endOtherSessions,
  endSession,
  hasPassword,
  hashPassword,
  publicAccount,
  startSession,
  toUser,
  validateDisplayName,
  validateNewPassword,
  validateSignup,
  verifyPassword,
  type AccountRow,
} from './auth';
import { DEV_PRO_EMAIL, matchesDevPassword } from './devAccount';
import { legalIndexPage, legalPage, resetEmail, resetPasswordPage, securityTxt } from './legalPages';
import { Billing, BillingError, moneyEventEmail, returnPage, safeReturnUrl, withQuery, type StripeApi } from './billing';
import { PayPalError, PayPalPro, type PayPalApi } from './paypal';
import { AreaError, AreaSearch, parseBox, whereIs } from './area';
import { CountryPacks } from './countryPack';
import { PlaceError, PlaceSearch } from './places';
import { SiteIcons, SitePhotos, chainWebsites, iconColour, ownPhotoSites, type ChosenPhoto, type SafeGet } from './siteicons';
import { MELBOURNE_PHOTOS } from '@gymgo/melbourne-data';
import { AppleMaps, type AppleMapsOptions } from './appleMaps';
import { WeatherError, WeatherService, parseBlock, weatherUserAgent, type WeatherOptions } from './weather';
import { GymWatch } from './gymWatch';
import { allGyms, gymCountry, gymExists, gymIsDemo, gymRecord, type Db } from './db';
import { accountsOverview } from './accounts';
import { GoogleError, GooglePlaces } from './google';
import { MAX_AVATAR_BYTES, MAX_PHOTO_BYTES, PhotoStore, cleanPhoto, type PhotoType } from './photos';
import { IdentityError, IdentityVerifier, label, type Provider, type VerifiedIdentity } from './identity';
import { BugReportError, BugReports, cleanBugReport } from './bugReports';
import { serveWeb } from './web';
import { GYMPAL_PLANS, GymPal, GymPalError, cleanChat, cleanContext, trainingSummary, type LoggedSession } from './gymPal';
import { REFUSAL, GymPalGuard, refusalFor, screen } from './gymPalGuard';
import { GYMPAL_RULES } from './gymPalGuide';
import { PAID_TOOLS, workoutBrief } from './gymPalTools';
import { NOTE_TASK, cleanCatalogue, cleanNote, cleanRequest, readWorkout, workoutTask, type BuiltWorkout } from './gymPalPro';
import { readStarterAnswers, starterRequest } from './gymPalStarter';
import { Social, SocialError } from './social';
import { OwnerError, Owners } from './owners';
import { PerkError, Perks } from './perks';
import { OwnTraining, OwnTrainingError } from './ownTraining';
import { Feed, FeedError, readCursor } from './feed';
import type { SendMail } from './mail';

export interface AppOptions {
  db: Db;
  /** Extra browser origins to allow, beyond localhost and the local network. */
  allowedOrigins?: string[];
  attribution: string;
  now?: () => Date;
  /** New accounts allowed per address per hour. */
  signupsPerHour?: number;
  /**
   * Behind a reverse proxy (Caddy, in the hosting setup), every request
   * comes from the proxy; when true, the caller's own address is taken from
   * the X-Forwarded-For header the proxy sets. Only turn this on behind a
   * proxy, or anyone could claim any address (GYMGO_TRUST_PROXY).
   */
  trustProxy?: boolean;
  /** Sends account emails (password reset links); without it, passwords can't be reset by email. */
  mail?: SendMail | null;
  /** Where photo files are kept; null keeps them in memory (tests). */
  photoDir?: string | null;
  /** The owner's Google Places key, if they chose to set one. */
  googleKey?: string | null;
  /** Swappable for tests, so no test ever calls Google. */
  fetchImpl?: typeof fetch;
  /**
   * Stripe, for GymGO Pro. Without a client, Pro isn't on sale. Its payment
   * method setting (pmc_…), when checkouts shouldn't use the account's default.
   */
  billing?: { stripe: StripeApi | null; webhookSecret: string | null; paymentMethodConfiguration?: string | null; publishableKey?: string | null };
  /** PayPal, for Pro paid with GymGO's own PayPal account (paypal.ts). Without a client, no PayPal button. */
  paypal?: { api: PayPalApi | null; webhookId: string | null };
  /** This server's public address, once hosted. */
  publicUrl?: string | null;
  /** "Search this area": which Overpass API server to ask, and a stand-in fetch for tests. */
  area?: { endpoints?: string[]; fetchImpl?: typeof fetch; retryDelayMs?: number; log?: (line: string) => void };
  /** Country packs: the same Overpass settings as area searches, unless set. */
  packs?: { endpoints?: string[]; fetchImpl?: typeof fetch; retryDelayMs?: number; log?: (line: string) => void };
  /** Keep the gyms up to date with the map, all the time (gymWatch.ts): these are the ones in code. Off unless given. */
  watch?: { records: readonly GymRecord[]; begin?: unknown; onReady?: (watch: GymWatch) => void };
  /** Finding a town by name: which geocoder to ask, and a stand-in fetch for tests. */
  places?: { endpoint?: string; fetchImpl?: typeof fetch };
  /** Gyms' own website icons: on unless switched off; `get` stands in for the web in tests. */
  siteIcons?: { enabled?: boolean; get?: SafeGet; chosen?: Readonly<Record<string, readonly ChosenPhoto[]>> };
  /** Sign in with Google and Apple: the client ids each accepts, and a stand-in fetch for their keys in tests. */
  signIn?: {
    google?: { web: string | null; ios: string | null; android: string | null };
    apple?: string[];
    fetchImpl?: typeof fetch;
  };
  /** Bug reports: how to email them (none: kept here only), who to, and how many a day at most. */
  bugReports?: {
    send?: SendMail | null;
    to?: string[];
    perDay?: number;
    log?: (line: string) => void;
    /** How often to retry reports that didn't go (and send any kept before email was set up); off unless set. */
    retryEveryMs?: number;
  };
  /**
   * The web app's exported files (GYMGO_WEB_DIR), served for every address
   * that isn't the server's own: GymGO online from one computer, with no
   * Caddy in front (web.ts, scripts/online.mjs). None: the API only.
   */
  webDir?: string | null;
  /** GymPal, the chat: the owner's OpenRouter key (none: off), the free models to ask, and a stand-in fetch for tests. */
  gymPal?: {
    key: string | null;
    models?: string[];
    checkModels?: boolean;
    groq?: { key: string | null; models?: string[] };
    /** The paid service for Pro (GYMPAL_PAID_API_KEY and the rest). */
    paid?: { key: string | null; url?: string | null; model?: string | null; name?: string | null };
    /** Tests only: a fixed signing secret and marker for the guard. */
    guard?: { secret?: Buffer; canary?: string };
    fetchImpl?: typeof fetch;
    log?: (line: string) => void;
  };
  /** Gyms' Apple Maps listings through SerpApi (appleMaps.ts): off without a key. */
  appleMaps?: AppleMapsOptions;
  /** The weather on Home and the map, from MET Norway (weather.ts): on unless `on: false`. */
  weather?: Partial<WeatherOptions>;
  /** Legal contacts the app shows: the designated copyright (DMCA) agent, once registered. */
  legal?: {
    copyrightAgent?: { name: string; address: string | null; email: string | null } | null;
    /** Who runs GymGO, for the legal pages; by default "the GymGO team", with no contact address. */
    operator?: LegalOperator;
  };
  /**
   * True when this server made the dev Pro account (GYMGO_DEV_PRO=on, on a
   * computer, never a hosted server; see devAccount.ts). That account, and
   * only it, is then marked `devTools` for the app's testing shortcuts.
   */
  devAccount?: boolean;
}

/**
 * The routes open without an account. GymGO needs one for everything else:
 * a request without a signed-in session gets 401 "Sign in first", so a route
 * added later is closed unless it's listed here.
 *
 * Open: the health check; signing in, signing up and resetting a password;
 * the legal pages (the terms are read before an account is made); Stripe's
 * webhook and the page it sends people back to; Pro's price list; bug
 * reports, so someone who can't get in can still say so; and image files
 * (a photo, a profile picture, a gym's logo), which phones and browsers load
 * without the app's sign-in. Each of those images is reached only from a
 * signed-in page, and a profile picture's address is random.
 */
export function isPublicRoute(method: string, path: string): boolean {
  if (path === '/api/health' || path === '/api/legal' || path.startsWith('/api/auth/') || path === '/reset-password') return true;
  if (method === 'GET' && (path === '/legal' || isLegalDocId(path.slice(1)) || path === '/.well-known/security.txt')) return true;
  if ((method === 'POST' && path === '/api/billing/webhook') || (method === 'GET' && (path === '/api/billing/return' || path === '/api/billing/plans'))) return true;
  if ((method === 'POST' && path === '/api/billing/paypal/webhook') || (method === 'GET' && path === '/api/billing/paypal/return')) return true;
  if (method === 'POST' && path === '/api/bug-reports') return true;
  if (method === 'GET' && (/^\/api\/avatars\/[^/]+$/.test(path) || (/^\/api\/photos\/[^/]+$/.test(path) && path !== '/api/photos/covers'))) return true;
  if (method === 'GET' && /^\/api\/gyms\/[^/]+\/(icon|icon-colour|photo|photo\/\d|site-photos)$/.test(path)) return true;
  return false;
}

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** For the app to act on, e.g. `pro_required` opens the Pro screen. */
    readonly code?: string,
    /** Anything else the app needs to act on it, e.g. which country an area is in. */
    readonly detail?: Record<string, string>,
  ) {
    super(message);
  }
}

const MAX_BODY_BYTES = 16 * 1024;

/** GymGO's website, which is the full GymGO while the server at app.gymgo.site answers it (apps/mobile/src/lib/website.ts). */
const WEBSITE = ['https://gymgo.site', 'https://www.gymgo.site'];

/**
 * The web addresses allowed to call this server besides your own computer's:
 * any you've named (GYMGO_ALLOWED_ORIGINS), its own, and gymgo.site when it
 * lives at a gymgo.site address. Someone else's GymGO doesn't trust gymgo.site.
 */
export function originsFor(publicUrl: string | null, named: string[] = []): string[] {
  if (!publicUrl) return [...named];
  const own = new URL(publicUrl);
  const website = own.protocol === 'https:' && (own.hostname === 'gymgo.site' || own.hostname.endsWith('.gymgo.site')) ? WEBSITE : [];
  return [...new Set([...named, own.origin, ...website])];
}

/**
 * Browsers may call the API from localhost or from this machine's address on
 * the home network, which is where the app is served during development.
 * The phone app sends no Origin at all.
 */
export function isAllowedOrigin(origin: string, extra: string[] = []): boolean {
  if (extra.includes(origin)) return true;
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  const host = url.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') return true;
  return /^(10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(host);
}

/** Whether a part of a path decodes (decodeURIComponent throws on a broken %-escape). */
function decodes(part: string): boolean {
  try {
    decodeURIComponent(part);
    return true;
  } catch {
    return false;
  }
}

async function readJson(req: IncomingMessage, maxBytes = MAX_BODY_BYTES): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > maxBytes) throw new HttpError(413, 'That request is too large.');
    chunks.push(chunk as Buffer);
  }
  if (size === 0) return {};
  let body: unknown;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'The request body isn’t valid JSON.');
  }
  // Every route takes an object (or a list). A bare null, string, number or true/false would reach handlers that read
  // fields straight off it, and reading a field of null throws: a 500 where a 400 belongs.
  if (body === null || typeof body !== 'object') throw new HttpError(400, 'The request body should be a JSON object.');
  return body;
}

async function readRaw(req: IncomingMessage, maxBytes: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > maxBytes) throw new HttpError(413, 'That request is too large.');
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

/** A workout's exercises in order, with their sets, reps and rest: what makes two saved plans the same one. */
function planSteps(items: unknown): string {
  if (!Array.isArray(items)) return '';
  return JSON.stringify(
    items.map((raw) => {
      const item = (raw ?? {}) as Record<string, unknown>;
      return [item.exerciseId, item.sets, item.reps, item.restSeconds, ...(typeof item.group === 'string' ? [item.group] : [])];
    }),
  );
}

/**
 * A saved workout's folder: a name of 1 to 40 characters, its spaces
 * tidied, or null for none (blank counts as none).
 */
export function cleanFolder(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') throw new HttpError(400, 'A folder is a name, or none.');
  const name = value.trim().replace(/\s+/g, ' ');
  if (name.length === 0) return null;
  if (name.length > 40 || /[\u0000-\u001f\u007f]/.test(name)) throw new HttpError(400, 'Give the folder a name of up to 40 characters.');
  return name;
}

/** A saved workout, checked field by field: only what the app needs to show it again. */
function cleanWorkoutPlan(input: unknown) {
  const plan = (input ?? {}) as Record<string, unknown>;
  const text = (value: unknown, max: number) => (typeof value === 'string' && value.length <= max ? value : null);
  const texts = (value: unknown, maxItems: number, maxLength: number) =>
    Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && item.length <= maxLength).slice(0, maxItems) : [];
  const int = (value: unknown, min: number, max: number) =>
    typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : null;
  const items = Array.isArray(plan.items) ? plan.items : [];
  if (items.length === 0 || items.length > 12) throw new HttpError(400, 'A workout needs 1 to 12 exercises.');
  const cleanItems = items.map((raw) => {
    const item = (raw ?? {}) as Record<string, unknown>;
    const exerciseId = text(item.exerciseId, 60);
    const sets = int(item.sets, 1, 10);
    const reps = text(item.reps, 20);
    const restSeconds = int(item.restSeconds, 0, 600);
    if (!exerciseId || sets === null || !reps || restSeconds === null) throw new HttpError(400, 'Some details in this workout aren’t valid.');
    // Its superset or circuit: a letter shared with its neighbours (the app's lib/supersets.ts).
    const group = typeof item.group === 'string' && /^[A-L]$/.test(item.group) ? item.group : null;
    // A note on this exercise in this workout ("seat on 4", "slow down"), on one line. Blank is none.
    let itemNote: string | null = null;
    if (item.note !== undefined && item.note !== null) {
      if (typeof item.note !== 'string') throw new HttpError(400, 'An exercise’s note is text.');
      itemNote = item.note.replace(/\s+/g, ' ').trim() || null;
      if (itemNote && itemNote.length > MAX_ITEM_NOTE) throw new HttpError(400, `Keep a note on an exercise to ${MAX_ITEM_NOTE} characters.`);
    }
    // The weight to lift, in kilograms (the app's lib/planEdit.ts): what its weight boxes start from.
    const weight = cleanPlanWeight(item.weight);
    if (weight === 'bad') throw new HttpError(400, `Give an exercise’s weight as up to ${PLAN_WEIGHT_MAX.toLocaleString('en')} kg.`);
    // A target for each set (a pyramid: 12, 10, 8), as the app's editor writes them; none when they're all the same.
    const setReps = cleanSetReps(item.setReps, sets);
    if (setReps === 'bad') throw new HttpError(400, 'Give each set a target of reps, a range or a time, one for each set.');
    const setWeights = cleanSetWeights(item.setWeights, sets);
    if (setWeights === 'bad') throw new HttpError(400, 'Give each set a weight of up to 1,000 kg, or none, one for each set.');
    return { exerciseId, sets, reps, restSeconds, uses: texts(item.uses, 4, 40), confirmed: item.confirmed === true, ...(group ? { group } : {}), ...(itemNote ? { note: itemNote } : {}), ...(weight !== null ? { weight } : {}), ...(setReps ? { setReps } : {}), ...(setWeights ? { setWeights } : {}) };
  });
  // Your notes on it (seat heights, cues, how to progress): shown when you train it. Blank is none.
  let note: string | null = null;
  if (plan.note !== undefined && plan.note !== null) {
    if (typeof plan.note !== 'string') throw new HttpError(400, 'A workout’s notes are text.');
    note = plan.note.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim() || null;
    if (note && note.length > MAX_WORKOUT_NOTE) throw new HttpError(400, `Keep a workout’s notes to ${MAX_WORKOUT_NOTE} characters.`);
  }
  return {
    version: 1,
    muscles: texts(plan.muscles, 15, 30),
    goal: text(plan.goal, 20),
    gymName: text(plan.gymName, 120),
    items: cleanItems,
    uncovered: texts(plan.uncovered, 15, 30),
    ...(note ? { note } : {}),
  };
}

/** Longest note on a saved workout. */
export const MAX_WORKOUT_NOTE = 500;

/** Longest note on one exercise in a saved workout. */
export const MAX_ITEM_NOTE = 200;

/** Sessions kept per account: years of training; the cap only stops a runaway script. */
export const MAX_TRAINING_SESSIONS = 5000;

/** Collected gyms sent in one request (the app sends a big collection in batches), and the room they may take. */
export const COLLECTION_BATCH = 200;
const BUSY_KEEP_MS = 24 * 60 * 60_000;
const COLLECTION_BODY_BYTES = 2 * 1024 * 1024;

/** Longest note on a logged session. */
export const MAX_TRAINING_NOTE = 500;

/** A session's note: trimmed, at most MAX_TRAINING_NOTE characters; blank is no note. */
export function cleanTrainingNote(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') throw new HttpError(400, 'The note must be text.');
  // Line breaks kept (a list of how it went), runs of spaces and tabs folded.
  const note = value.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (note.length > MAX_TRAINING_NOTE) throw new HttpError(400, `Keep the note to ${MAX_TRAINING_NOTE} characters.`);
  return note || null;
}

const SET_KINDS = new Set(['warmup', 'drop', 'failure']);

/**
 * A logged session, checked field by field. A weight left blank is body
 * weight (null), never zero; reps of 0 are a set planned but not done,
 * unless it has a time (a plank, in whole seconds up to six hours) or a
 * distance (a carry, in whole metres up to 100 km).
 */
export function cleanTrainingSession(input: unknown, now: Date) {
  const body = (input ?? {}) as Record<string, unknown>;
  const bad = () => new HttpError(400, 'Some details in this workout aren’t valid.');
  const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
  if (name.length < 1 || name.length > 80) throw new HttpError(400, 'Give it a name of up to 80 characters.');
  const unit = body.unit === 'kg' || body.unit === 'lb' ? body.unit : null;
  if (!unit) throw bad();
  const time = (value: unknown) => (typeof value === 'string' && value.length <= 40 && !Number.isNaN(Date.parse(value)) ? new Date(value) : null);
  const started = time(body.startedAt);
  const finished = time(body.finishedAt);
  if (!started || !finished || finished < started) throw bad();
  if (finished.getTime() > now.getTime() + 5 * 60_000) throw new HttpError(400, 'That session finishes in the future.');
  if (finished.getTime() - started.getTime() > 24 * 3_600_000) throw new HttpError(400, 'A session can last up to a day.');
  const id = (value: unknown, max: number) => (typeof value === 'string' && value.length >= 1 && value.length <= max ? value : null);
  const exercises = Array.isArray(body.exercises) ? body.exercises : [];
  if (exercises.length < 1 || exercises.length > 40) throw bad();
  const clean = exercises.map((raw) => {
    const item = (raw ?? {}) as Record<string, unknown>;
    const exerciseId = typeof item.exerciseId === 'string' && /^[a-z0-9-]{1,60}$/.test(item.exerciseId) ? item.exerciseId : null;
    const sets = Array.isArray(item.sets) ? item.sets : null;
    if (!exerciseId || !sets || sets.length > 30) throw bad();
    return {
      exerciseId,
      sets: sets.map((rawSet) => {
        const set = (rawSet ?? {}) as Record<string, unknown>;
        // Blank (null) is body weight; below zero, help from an assisted machine (an assisted pull-up: -20 is 20 kg of help).
        const weight =
          set.weight === null
            ? null
            : typeof set.weight === 'number' && Number.isFinite(set.weight) && set.weight !== 0 && Math.abs(set.weight) <= 1500
              ? Math.round(set.weight * 100) / 100
              : undefined;
        if (weight === 0) throw bad();
        const reps = typeof set.reps === 'number' && Number.isInteger(set.reps) && set.reps >= 0 && set.reps <= 200 ? set.reps : undefined;
        if (weight === undefined || reps === undefined) throw bad();
        // A warm-up, drop set or set to failure (the app's lib/training.ts); none for an ordinary set.
        if (set.kind !== undefined && set.kind !== null && !SET_KINDS.has(set.kind as string)) throw bad();
        // How hard it was (RPE), 6 to 10 in half steps, when given.
        if (set.rpe !== undefined && set.rpe !== null && !(typeof set.rpe === 'number' && set.rpe >= 6 && set.rpe <= 10 && Number.isInteger(set.rpe * 2))) throw bad();
        // By the clock or the tape, when given: whole seconds (six hours at most) or whole metres (100 km at most).
        const whole = (value: unknown, max: number) => (value === undefined || value === null ? null : typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= max ? value : undefined);
        const seconds = whole(set.seconds, 6 * 3600);
        const metres = whole(set.metres, 100_000);
        if (seconds === undefined || metres === undefined) throw bad();
        return {
          weight,
          reps,
          ...(typeof set.kind === 'string' ? { kind: set.kind as 'warmup' | 'drop' | 'failure' } : {}),
          ...(typeof set.rpe === 'number' ? { rpe: set.rpe } : {}),
          ...(seconds !== null ? { seconds } : {}),
          ...(metres !== null ? { metres } : {}),
        };
      }),
    };
  });
  if (!clean.some((item) => item.sets.some((set) => isDoneSet(set) && set.kind !== 'warmup'))) throw new HttpError(400, 'Log at least one set before finishing (warm-ups on their own don’t count).');
  return {
    name,
    unit,
    startedAt: started.toISOString(),
    finishedAt: finished.toISOString(),
    workoutId: id(body.workoutId, 60),
    gymId: id(body.gymId, 120),
    exercises: clean,
    note: cleanTrainingNote(body.note),
  };
}

type TrainingRow = {
  id: string;
  name: string;
  unit: string;
  started_at: string;
  finished_at: string;
  workout_id: string | null;
  gym_id: string | null;
  exercises_json: string;
  note: string | null;
  hidden: number;
  gym_name: string | null;
};

const trainingView = (row: TrainingRow) => ({
  id: row.id,
  name: row.name,
  unit: row.unit,
  startedAt: row.started_at,
  finishedAt: row.finished_at,
  workoutId: row.workout_id,
  gymId: row.gym_id,
  // The gym's name as GymGO knows it, when one was tagged.
  gymName: row.gym_name ?? null,
  exercises: JSON.parse(row.exercises_json),
  note: row.note ?? null,
  // Kept from your friends' feed (feed.ts), when you share your workouts.
  hidden: row.hidden === 1,
});

const TRAINING_COLUMNS = 'id, name, unit, started_at, finished_at, workout_id, gym_id, exercises_json, note, hidden, gym_name';

/** The middle of sorted amounts (the mean of the middle two for an even count). */
function median(sorted: number[]): number {
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : Math.round((sorted[middle - 1]! + sorted[middle]!) / 2);
}

type AccessOutcome = 'walked_in' | 'booked_first' | 'turned_away';

/** How long a member's report that a gym has closed (or is open) keeps counting. */
const STATUS_REPORT_DAYS = 183;

/** How long a member's report of getting in keeps counting. */
const ACCESS_REPORT_DAYS = 365;

/** How long a member's price report keeps counting. */
const PRICE_REPORT_DAYS = 730;

/** Below this, compressing costs more than it saves. */
const GZIP_FROM_BYTES = 2048;

function send(res: ServerResponse, status: number, body?: unknown, cacheControl = 'no-store'): void {
  res.statusCode = status;
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', cacheControl);
  if (body === undefined) {
    res.end();
    return;
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const json = Buffer.from(JSON.stringify(body));
  // The gym list is about 1.5 MB of JSON and a tenth of that gzipped; phones
  // and browsers unzip it themselves.
  const accepts = /\bgzip\b/.test(String(res.req?.headers['accept-encoding'] ?? ''));
  res.setHeader('Vary', 'Accept-Encoding');
  if (accepts && json.length >= GZIP_FROM_BYTES) {
    res.setHeader('Content-Encoding', 'gzip');
    res.end(gzipSync(json));
    return;
  }
  res.end(json);
}

function bearer(req: IncomingMessage): string | null {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 && token.length < 200 ? token : null;
}

interface ReviewRow {
  id: string;
  gym_id: string;
  user_id: string;
  overall: number;
  body: string;
  visited_on: string | null;
  equipment: number | null;
  cleanliness: number | null;
  atmosphere: number | null;
  value: number | null;
  status: Review['status'];
  moderation_reason: string | null;
  created_at: string;
  display_name: string;
}

function toReview(row: ReviewRow): Review {
  return {
    id: row.id,
    gymId: row.gym_id,
    authorId: row.user_id,
    authorDisplayName: row.display_name,
    overall: row.overall,
    equipment: row.equipment ?? null,
    cleanliness: row.cleanliness ?? null,
    atmosphere: row.atmosphere ?? null,
    value: row.value ?? null,
    body: row.body,
    visitedOn: row.visited_on,
    createdAt: row.created_at,
    status: row.status,
    moderationReason: row.moderation_reason,
    // No mechanism verifies a visit, so none is ever marked verified.
    verifiedVisit: false,
    ownerReply: null,
  };
}

const REVIEW_SELECT = `select reviews.*, users.display_name from reviews join users on users.id = reviews.user_id`;
/** The aspects a review may also rate, each optional (Review in @gymgo/domain). */
const REVIEW_ASPECTS = ['equipment', 'cleanliness', 'atmosphere', 'value'] as const;

export function createApp(options: AppOptions) {
  const { db } = options;
  const now = options.now ?? (() => new Date());
  const operator = options.legal?.operator ?? DEFAULT_OPERATOR;
  /** The caller's address, for rate limits: the socket's, or behind a trusted proxy the one it passes on. */
  const clientAddress = (req: IncomingMessage): string => {
    const socket = req.socket.remoteAddress ?? 'unknown';
    if (!options.trustProxy) return socket;
    const header = req.headers['x-forwarded-for'];
    // The proxy adds the address it saw last, so that's the one to believe.
    const last = (Array.isArray(header) ? header.join(',') : (header ?? '')).split(',').map((part) => part.trim()).filter(Boolean).pop();
    return last && isIP(last) ? last : socket;
  };
  const hsts = options.publicUrl?.startsWith('https://') ?? false;
  const accountJson = (row: Parameters<typeof publicAccount>[0]) =>
    options.devAccount && row.email === DEV_PRO_EMAIL ? { ...publicAccount(row), devTools: true } : publicAccount(row);
  // Wrong passwords: 10 per address and email per 15 minutes, and 30 an hour
  // for one email from anywhere, against guessing spread over many addresses.
  const loginLimiter = new AttemptLimiter(10, 15 * 60_000);
  const accountLoginLimiter = new AttemptLimiter(30, 60 * 60_000);
  // Password reset emails: 5 an hour from one address, 3 an hour to one account.
  const forgotLimiter = new AttemptLimiter(5, 60 * 60_000);
  const forgotEmailLimiter = new AttemptLimiter(3, 60 * 60_000);
  // New passwords set from reset links: 10 per address per 15 minutes.
  const resetLimiter = new AttemptLimiter(10, 15 * 60_000);
  const signupLimiter = new AttemptLimiter(options.signupsPerHour ?? 20, 60 * 60_000);
  const photoLimiter = new AttemptLimiter(20, 24 * 60 * 60_000);
  const avatarLimiter = new AttemptLimiter(20, 24 * 60 * 60_000);
  const equipmentLimiter = new AttemptLimiter(30, 24 * 60 * 60_000);
  // Adding friends by code: plenty for real use, far too few to guess codes with.
  const friendLimiter = new AttemptLimiter(20, 24 * 60 * 60_000);
  // The friends' feed: comments, likes and reports, generous for real use, short of a script.
  const commentLimiter = new AttemptLimiter(60, 60 * 60_000);
  const likeLimiter = new AttemptLimiter(300, 60 * 60_000);
  const commentReportLimiter = new AttemptLimiter(10, 24 * 60 * 60_000);
  // Apple Pay and Google Pay buttons: a checkout per plan the Pro page shows.
  const walletLimiter = new AttemptLimiter(60, 60 * 60_000);
  // How busy a gym is: a few gyms a day, a few times each.
  const busyLimiter = new AttemptLimiter(30, 24 * 60 * 60_000);
  // Gift codes: enough for real use, too few to guess one.
  const redeemLimiter = new AttemptLimiter(10, 24 * 60 * 60_000);
  const priceLimiter = new AttemptLimiter(10, 24 * 60 * 60_000);
  const accessLimiter = new AttemptLimiter(10, 24 * 60 * 60_000);
  const statusLimiter = new AttemptLimiter(10, 24 * 60 * 60_000);
  // Area searches that need a live map read: 30 per address per hour.
  const areaLimiter = new AttemptLimiter(30, 60 * 60_000);
  // Website icons not yet kept: 300 per address per hour (a results list asks for about 40).
  const iconLimiter = new AttemptLimiter(300, 60 * 60_000);
  const siteIcons = new SiteIcons(db, { get: options.siteIcons?.get, now });
  /** Each website icon's colour once read, by where it's from and its size (a changed icon is read again). */
  const iconColours = new Map<string, string | null>();
  const sitePhotos = new SitePhotos(db, { get: options.siteIcons?.get, now });
  // Website photos not yet kept: fewer than icons, as a page shows one.
  const sitePhotoLimiter = new AttemptLimiter(120, 60 * 60_000);
  // A chain's shared website, for branches the map gives none (worked out once, from the bundled gyms).
  let chainSite: ((record: GymRecord) => string | null) | null = null;
  // The site a gym's photo may come from: its very own, never one other gyms share.
  let photoSite: ((record: GymRecord) => string | null) | null = null;
  // New place questions (not already answered): 60 per address per hour.
  const placeLimiter = new AttemptLimiter(60, 60 * 60_000);
  const places = new PlaceSearch(db, { endpoint: options.places?.endpoint, fetchImpl: options.places?.fetchImpl, now });
  const area = new AreaSearch(db, { ...options.area, now, known: () => allGyms(db) });
  // Apple Maps listings fill gaps in a gym's phone, website and hours, cited (appleMaps.ts).
  const apple = new AppleMaps(db, { key: null, ...options.appleMaps, now: options.appleMaps?.now ?? now });
  const packs = new CountryPacks(db, { ...options.area, ...options.packs, now, known: () => allGyms(db), apple: (id) => apple.listing(id) });
  // Reads the cities GymGO carries on the map again and again, so new gyms appear by themselves (gymWatch.ts).
  if (options.watch) {
    const watch = new GymWatch(db, { ...options.area, now, records: options.watch.records, packs, area });
    watch.begin(options.watch.begin);
    watch.apply();
    options.watch.onReady?.(watch);
    watch.start();
  }
  const photos = new PhotoStore(options.photoDir ?? null);
  const social = new Social(db, now);
  const challenges = new Challenges(db, social, now);
  const owners = new Owners(db, now);
  /** A gym as the server sends it: with its verified owner's approved updates laid over (domain owner.ts). */
  // A gym as served: what its Apple Maps listing adds where GymGO has nothing, then its verified owner's updates, which win.
  const withOwner = (record: GymRecord): GymRecord => applyOwnerUpdates(apple.decorate(record), owners.approved());
  const bugReports = new BugReports(db, {
    send: options.bugReports?.send ?? null,
    to: options.bugReports?.to ?? [],
    perDay: options.bugReports?.perDay,
    log: options.bugReports?.log ?? ((line) => console.warn(line)),
    now,
  });
  // Bug reports: 5 an hour from one account, or from one address when signed out.
  const bugLimiter = new AttemptLimiter(5, 60 * 60_000);
  // The weather: a forecast asked of MET Norway is shared by a whole square, so this only stops one account asking for square after square.
  const weatherLimiter = new AttemptLimiter(60, 60 * 60_000);
  const weather = new WeatherService({
    userAgent: weatherUserAgent(options.publicUrl, options.legal?.operator?.email ?? null),
    now,
    ...options.weather,
  });
  const gymPalLog = options.gymPal?.log ?? ((line: string) => console.warn(line));
  const gymPal = new GymPal({
    key: options.gymPal?.key ?? null,
    models: options.gymPal?.models,
    checkModels: options.gymPal?.checkModels,
    groq: options.gymPal?.groq,
    paid: options.gymPal?.paid,
    fetchImpl: options.gymPal?.fetchImpl,
    referer: options.publicUrl ?? null,
    log: gymPalLog,
  });
  // Signs GymPal's answers and checks questions and answers (gymPalGuard.ts): one secret per run of the server.
  const guard = new GymPalGuard({ ...options.gymPal?.guard, rules: GYMPAL_RULES });
  // GymPal: plenty for real questions, and few enough that one person can't use up the free models' day for
  // everyone; more with Pro (gymPal.ts, GYMPAL_PLANS).
  const gymPalLimiters = {
    free: { minute: new AttemptLimiter(GYMPAL_PLANS.free.perMinute, 60_000), day: new AttemptLimiter(GYMPAL_PLANS.free.perDay, 24 * 60 * 60_000) },
    pro: { minute: new AttemptLimiter(GYMPAL_PLANS.pro.perMinute, 60_000), day: new AttemptLimiter(GYMPAL_PLANS.pro.perDay, 24 * 60 * 60_000) },
    max: { minute: new AttemptLimiter(GYMPAL_PLANS.max.perMinute, 60_000), day: new AttemptLimiter(GYMPAL_PLANS.max.perDay, 24 * 60 * 60_000) },
  };
  const retryEvery = options.bugReports?.retryEveryMs ?? 0;
  if (bugReports.emailing && retryEvery > 0) {
    void bugReports.deliverWaiting();
    setInterval(() => void bugReports.deliverWaiting(), retryEvery).unref();
  }
  // Every few minutes: forget expired sign-ins and reset links, and the
  // rate-limit keys (addresses among them) whose window has passed.
  const limiters = [
    loginLimiter, accountLoginLimiter, forgotLimiter, forgotEmailLimiter, resetLimiter, signupLimiter, photoLimiter, avatarLimiter,
    equipmentLimiter, friendLimiter, walletLimiter, commentLimiter, likeLimiter, commentReportLimiter, busyLimiter, redeemLimiter, priceLimiter, accessLimiter, statusLimiter, areaLimiter, iconLimiter, sitePhotoLimiter, placeLimiter, bugLimiter, weatherLimiter,
    gymPalLimiters.free.minute, gymPalLimiters.free.day, gymPalLimiters.pro.minute, gymPalLimiters.pro.day,
  ];
  /** How busy a gym is matters for an hour; a member's report is kept a day at most. */
  const forgetOldBusy = (at: Date) => db.prepare('delete from busy_reports where reported_at < ?').run(new Date(at.getTime() - BUSY_KEEP_MS).toISOString());
  setInterval(() => {
    const at = now();
    forgetExpired(db, at);
    forgetOldBusy(at);
    for (const limiter of limiters) limiter.sweep(at.getTime());
  }, 5 * 60_000).unref();
  const google = new GooglePlaces(db, options.googleKey ?? null, options.fetchImpl);
  const identities = new IdentityVerifier({ fetchImpl: options.signIn?.fetchImpl, now });
  const googleIds = options.signIn?.google ?? { web: null, ios: null, android: null };
  const audiences: Record<Provider, string[]> = {
    google: [googleIds.web, googleIds.ios, googleIds.android].filter((id): id is string => Boolean(id)),
    apple: options.signIn?.apple ?? [],
  };

  /** Check a Google or Apple ID token from the request body, or say why not. */
  const identityFrom = async (provider: Provider, body: Record<string, unknown>): Promise<VerifiedIdentity> => {
    const idToken = typeof body.idToken === 'string' && body.idToken.length < 8000 ? body.idToken : '';
    const nonce = typeof body.nonce === 'string' && body.nonce.length <= 200 ? body.nonce : null;
    if (!idToken) throw new HttpError(400, `Sign in with ${label(provider)} didn’t finish. Try again.`);
    try {
      return await identities.verify(provider, idToken, audiences[provider], nonce);
    } catch (error) {
      if (error instanceof IdentityError) throw new HttpError(audiences[provider].length ? 401 : 404, error.message);
      throw error;
    }
  };

  const identityRows = (userId: string) =>
    db.prepare('select provider, email, created_at from identities where user_id = ? order by created_at').all(userId) as Array<{
      provider: Provider;
      email: string | null;
      created_at: string;
    }>;

  const perks = new Perks(db, now);
  const own = new OwnTraining(db, now);
  const feed = new Feed(db, now);
  // PayPal reads who's Pro and who may have the free trial from Billing, which keeps PayPal's subscriptions too.
  const billingFor: { current: Billing | null } = { current: null };
  const paypal = new PayPalPro(db, {
    api: options.paypal?.api ?? null,
    webhookId: options.paypal?.webhookId ?? null,
    now,
    subscribedPro: (userId) => billingFor.current?.subscribed(userId).pro ?? false,
    trialFor: (userId) => billingFor.current?.trialFor(userId) ?? null,
  });
  const billing = new Billing(db, {
    stripe: options.billing?.stripe ?? null,
    webhookSecret: options.billing?.webhookSecret ?? null,
    paymentMethodConfiguration: options.billing?.paymentMethodConfiguration ?? null,
    publishableKey: options.billing?.publishableKey ?? null,
    paypal,
    now,
    grantFor: (userId) => perks.grantFor(userId),
    onPaid: (session) => perks.fulfil(session),
    // Refunds and disputes: emailed to whoever gets bug reports. Kept in the database either way.
    onMoneyEvent: (event) => {
      const send = options.bugReports?.send;
      const to = options.bugReports?.to ?? [];
      if (!send || to.length === 0) return;
      void send({ to, ...moneyEventEmail(event) })
        .then(() => billingFor.current?.markMoneyEmailed(event.eventId))
        .catch((error: unknown) =>
          (options.bugReports?.log ?? ((line: string) => console.warn(line)))(
            `[server] Couldn't email the owner about Stripe event ${event.eventId}: ${error instanceof Error ? error.message : String(error)}`,
          ),
        );
    },
  });
  billingFor.current = billing;
  perks.attach(billing);

  /**
   * How the caller reached this server, for the page Stripe sends people
   * back to. Locally that can be through the app's bundler, which forwards
   * /_gymgo/… here and says so in X-Forwarded-Prefix (apps/mobile/metro.config.js).
   */
  function publicBase(req: IncomingMessage): string {
    if (options.publicUrl) return options.publicUrl;
    const host = req.headers.host ?? '';
    if (!/^[a-z0-9.\-]+(:\d{1,5})?$|^\[[0-9a-f:]+\](:\d{1,5})?$/i.test(host)) throw new HttpError(400, 'Unexpected Host header.');
    const prefix = req.headers['x-forwarded-prefix'];
    return `http://${host}${typeof prefix === 'string' && /^\/[A-Za-z0-9_-]{1,40}$/.test(prefix) ? prefix : ''}`;
  }

  /** A dearer plan was once sold beside Pro. An app from before then may still ask for it: told, never charged for something else. */
  function onlyPro(plan: unknown): void {
    if (plan === 'max') throw new HttpError(400, 'That plan isn’t sold any more. Reload GymGO and choose Pro.', 'plan_not_sold');
  }

  function returnUrlFrom(value: unknown): string {
    const url = safeReturnUrl(value, (origin) => isAllowedOrigin(origin, options.allowedOrigins));
    if (!url) throw new HttpError(400, 'That return address isn’t allowed.');
    return url;
  }

  function caller(req: IncomingMessage): { account: AccountRow | null; user: User; token: string | null } {
    const token = bearer(req);
    const account = token ? accountForToken(db, token, now()) : null;
    return { account, user: account ? { ...toUser(account), ownedGymIds: owners.ownedGyms(account.id) } : ANONYMOUS, token };
  }

  function requireAccount(req: IncomingMessage) {
    const found = caller(req);
    if (!found.account || !found.token) throw new HttpError(401, 'Sign in first.');
    return { ...found, account: found.account, token: found.token };
  }

  /** When the account's collection was last reset, or null. */
  function collectionResetAt(userId: string): string | null {
    const row = db.prepare('select reset_at from collection_resets where user_id = ?').get(userId) as { reset_at: string } | undefined;
    return row?.reset_at ?? null;
  }

  function collectionView(userId: string): { gyms: CollectedGym[]; resetAt: string | null } {
    const rows = db.prepare('select entry_json from collection_gyms where user_id = ? order by gym_id').all(userId) as Array<{ entry_json: string }>;
    return { gyms: rows.map((row) => JSON.parse(row.entry_json) as CollectedGym), resetAt: collectionResetAt(userId) };
  }

  function requirePermission(user: User, permission: Permission, gymId?: string) {
    if (!can(user, permission, gymId ? { gymId } : {})) throw new HttpError(403, 'You don’t have permission to do that.');
  }

  async function route(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const method = req.method ?? 'GET';
    const parts = path.split('/').filter(Boolean);
    // Routes read their ids with decodeURIComponent, which throws on a broken %-escape ("%E0%A4%A"): a 500 where a 400 belongs.
    if (path.startsWith('/api/') && !parts.every(decodes)) throw new HttpError(400, 'That address isn’t valid.');

    // GymGO needs an account: everything but the public routes (isPublicRoute) answers only a signed-in session.
    if (!isPublicRoute(method, path)) requireAccount(req);

    // --- Public ---------------------------------------------------------
    if (method === 'GET' && path === '/api/health') return send(res, 200, { ok: true });

    // Who runs GymGO (for the legal documents), the terms' version, and
    // where to send a copyright (DMCA) notice once the owner has registered an agent.
    if (method === 'GET' && path === '/api/legal') {
      return send(res, 200, { copyrightAgent: options.legal?.copyrightAgent ?? null, operator, version: LEGAL_VERSION, updated: LEGAL_UPDATED });
    }

    // The legal documents as public pages, for Stripe, the app stores and anyone with a link.
    if (method === 'GET' && (path === '/legal' || isLegalDocId(parts[0]) && parts.length === 1)) {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.end(path === '/legal' ? legalIndexPage(operator) : legalPage(parts[0] as LegalDocId, operator));
      return;
    }

    if (method === 'GET' && path === '/.well-known/security.txt') {
      const body = securityTxt(operator, options.publicUrl ?? null, now());
      if (!body) throw new HttpError(404, 'Not found.');
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.end(body);
      return;
    }

    if (method === 'GET' && path === '/api/gyms') {
      return send(res, 200, { gyms: allGyms(db).map(withOwner), attribution: options.attribution, generatedAt: now().toISOString() });
    }

    if (method === 'GET' && path === '/api/area') {
      try {
        const box = parseBox(url.searchParams);
        // GymGO Free covers the country you chose; Pro, every country (see
        // packages/domain/src/plans.ts). The app says which is yours, and an
        // area whose middle is elsewhere needs Pro, before anything is read.
        const home = (url.searchParams.get('home') ?? '').trim().toUpperCase();
        if (!/^[A-Z]{2}$/.test(home)) throw new HttpError(400, 'Say which country is yours (home=AU, for one).');
        const middle = whereIs((box.south + box.north) / 2, (box.west + box.east) / 2);
        if (middle && middle.countryCode !== home) {
          const { account } = caller(req);
          if (!account || !billing.isPro(account.id)) {
            throw new HttpError(403, 'Gyms in other countries are part of GymGO Pro.', 'pro_required', { countryCode: middle.countryCode });
          }
        }
        if (area.needsFetch(box) && !areaLimiter.allow(clientAddress(req), now().getTime())) {
          throw new AreaError(429, 'That’s a lot of searching. Try again in a little while.', 'rate_limited');
        }
        const answer = await area.search(box);
        // A few of these gyms' Apple Maps listings looked up in the background, for next time (within the day's searches).
        if (apple.configured()) void apple.enrich(answer.gyms, 3).catch(() => undefined);
        return send(res, 200, { ...answer, gyms: answer.gyms.map(withOwner), attribution: '© OpenStreetMap contributors (ODbL)' });
      } catch (error) {
        if (error instanceof AreaError) throw new HttpError(error.status, error.message, error.code);
        throw error;
      }
    }

    if (method === 'GET' && parts[0] === 'api' && parts[1] === 'country' && parts[3] === 'pack' && (parts.length === 4 || (parts.length === 5 && parts[4] === 'status'))) {
      const country = decodeURIComponent(parts[2]!).toUpperCase();
      if (!/^[A-Z]{2}$/.test(country)) throw new HttpError(400, 'Not a country code.');
      // Your own country is free; any other is Pro, as for searching an area.
      const home = (url.searchParams.get('home') ?? '').trim().toUpperCase();
      if (country !== home) {
        const { account } = caller(req);
        if (!account || !billing.isPro(account.id)) {
          throw new HttpError(403, 'Gyms in other countries are part of GymGO Pro.', 'pro_required', { countryCode: country });
        }
      }
      const status = packs.status(country);
      if (parts.length === 5) return send(res, 200, status);
      const pack = packs.pack(country);
      if (!pack) {
        if (status.state === 'failed') throw new HttpError(503, 'The map service isn’t responding. Try again later.', 'upstream');
        return send(res, 202, status);
      }
      const etag = `"${pack.builtAt}"`;
      res.setHeader('ETag', etag);
      if (req.headers['if-none-match'] === etag) return send(res, 304, undefined, 'no-cache');
      res.statusCode = 200;
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Vary', 'Accept-Encoding');
      if (/\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''))) {
        res.setHeader('Content-Encoding', 'gzip');
        res.end(pack.gzipped);
      } else {
        res.end(gunzipSync(pack.gzipped));
      }
      return;
    }

    if (method === 'GET' && path === '/api/places') {
      const query = url.searchParams.get('q') ?? '';
      try {
        if (places.cached(query) === undefined && !placeLimiter.allow(clientAddress(req), now().getTime())) {
          throw new HttpError(429, 'Too many searches. Try again in a few minutes.');
        }
        return send(res, 200, { places: await places.search(query), attribution: '© OpenStreetMap contributors (ODbL), via Photon by komoot' });
      } catch (error) {
        if (error instanceof PlaceError) throw new HttpError(error.status, error.message);
        throw error;
      }
    }

    if (method === 'GET' && parts[0] === 'api' && parts[1] === 'gyms' && parts.length === 3) {
      const record = gymRecord(db, decodeURIComponent(parts[2]!));
      if (!record) throw new HttpError(404, 'Couldn’t find that gym.');
      return send(res, 200, { gym: withOwner(record) });
    }

    // --- GymGO Pro ----------------------------------------------------------
    if (method === 'POST' && path === '/api/billing/webhook') {
      await billing.handleWebhook(await readRaw(req, 1024 * 1024), req.headers['stripe-signature'] as string | undefined);
      return send(res, 200, { received: true });
    }

    if (method === 'GET' && path === '/api/billing/plans') {
      const { available, prices, gifts } = await billing.prices();
      // The ways to pay checkout will really offer (card, Apple Pay, Google Pay, PayPal), from the payment settings.
      // And Apple Pay's and Google Pay's own buttons, when the publishable key is set.
      return send(res, 200, { available, prices, gifts, limits: LIMITS, payWith: await billing.payWith(), wallets: await billing.wallets() });
    }

    // --- Pro with PayPal (paypal.ts) ----------------------------------------------------
    if (method === 'POST' && path === '/api/billing/paypal/webhook') {
      const headers: Record<string, string | undefined> = {};
      for (const name of ['paypal-auth-algo', 'paypal-cert-url', 'paypal-transmission-id', 'paypal-transmission-sig', 'paypal-transmission-time']) {
        const value = req.headers[name];
        headers[name] = Array.isArray(value) ? value[0] : value;
      }
      await paypal.handleWebhook(await readRaw(req, 1024 * 1024), headers);
      return send(res, 200, { received: true });
    }

    if (method === 'GET' && path === '/api/billing/paypal/return') {
      const kind = url.searchParams.get('result') === 'success' ? 'success' : 'cancelled';
      const to = safeReturnUrl(url.searchParams.get('to'), (origin) => isAllowedOrigin(origin, options.allowedOrigins));
      const subscriptionId = url.searchParams.get('subscription_id');
      if (kind === 'success' && subscriptionId && paypal.connected) {
        // Turn Pro on now, without waiting for a webhook that may never come.
        await paypal.confirm(subscriptionId).catch((error: unknown) => console.error('[paypal] return sync failed', error));
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'");
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.end(returnPage(kind, to ? withQuery(to, { checkout: kind }) : null));
      return;
    }

    if (method === 'POST' && path === '/api/billing/paypal/checkout') {
      const { account } = requireAccount(req);
      const body = (await readJson(req)) as Record<string, unknown>;
      const interval = body.interval;
      const currency = body.currency;
      if (interval !== 'month' && interval !== 'year') throw new HttpError(400, 'Choose monthly or yearly.');
      if (currency !== 'aud' && currency !== 'usd') throw new HttpError(400, 'Choose A$ or US$.');
      onlyPro(body.plan);
      const returnUrl = returnUrlFrom(body.returnUrl);
      const back = `${publicBase(req)}/api/billing/paypal/return?to=${encodeURIComponent(returnUrl)}`;
      // PayPal adds the subscription's id (subscription_id) to the success address itself.
      const approveUrl = await paypal.checkout(
        account,
        { interval: interval as BillingInterval, currency: currency as BillingCurrency, trial: body.trial === true },
        { success: `${back}&result=success`, cancel: `${back}&result=cancelled` },
      );
      return send(res, 200, { url: approveUrl });
    }

    if (method === 'GET' && path === '/api/billing/return') {
      const result = url.searchParams.get('result');
      const kind = result === 'success' || result === 'cancelled' || result === 'portal' ? result : 'portal';
      const to = safeReturnUrl(url.searchParams.get('to'), (origin) => isAllowedOrigin(origin, options.allowedOrigins));
      const sessionId = url.searchParams.get('session_id');
      if (kind === 'success' && sessionId && /^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(sessionId) && billing.enabled) {
        // Turn Pro on now, without waiting for a webhook that may never come.
        await billing.syncCheckoutSession(sessionId).catch((error: unknown) => console.error('[billing] return sync failed', error));
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'");
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.end(returnPage(kind, to ? withQuery(to, { checkout: kind }) : null));
      return;
    }

    if (path === '/api/billing' && method === 'GET') {
      const { account } = requireAccount(req);
      return send(res, 200, { ...(await billing.planForFresh(account.id)), available: billing.enabled });
    }

    if (method === 'POST' && path === '/api/billing/sync') {
      const { account } = requireAccount(req);
      return send(res, 200, { ...(await billing.syncAccount(account.id)), available: billing.enabled });
    }

    if (method === 'POST' && path === '/api/billing/checkout') {
      const { account } = requireAccount(req);
      const body = (await readJson(req)) as Record<string, unknown>;
      const interval = body.interval;
      const currency = body.currency;
      if (interval !== 'month' && interval !== 'year') throw new HttpError(400, 'Choose monthly or yearly.');
      if (currency !== 'aud' && currency !== 'usd') throw new HttpError(400, 'Choose A$ or US$.');
      onlyPro(body.plan);
      const returnUrl = returnUrlFrom(body.returnUrl);
      const back = `${publicBase(req)}/api/billing/return?to=${encodeURIComponent(returnUrl)}`;
      const checkoutUrl = await billing.checkout(
        account,
        { interval: interval as BillingInterval, currency: currency as BillingCurrency, trial: body.trial === true },
        // Stripe fills in {CHECKOUT_SESSION_ID} itself; it must stay unencoded.
        {
          success: `${back}&result=success&session_id={CHECKOUT_SESSION_ID}`,
          cancel: `${back}&result=cancelled`,
          terms: `${publicBase(req)}/terms`,
          refunds: `${publicBase(req)}/refunds`,
        },
      );
      return send(res, 200, { url: checkoutUrl });
    }

    if (method === 'POST' && path === '/api/billing/wallet') {
      const { account } = requireAccount(req);
      // Made each time the Pro page shows the button for a plan, so a limit well above any real browsing.
      if (!walletLimiter.allow(account.id, now().getTime())) throw new HttpError(429, 'Too many checkout attempts. Try again in an hour.');
      const body = (await readJson(req)) as Record<string, unknown>;
      const interval = body.interval;
      const currency = body.currency;
      if (interval !== 'month' && interval !== 'year') throw new HttpError(400, 'Choose monthly or yearly.');
      if (currency !== 'aud' && currency !== 'usd') throw new HttpError(400, 'Choose A$ or US$.');
      onlyPro(body.plan);
      const back = `${publicBase(req)}/api/billing/return?to=${encodeURIComponent(returnUrlFrom(body.returnUrl))}`;
      const checkout = await billing.walletCheckout(
        account,
        { interval: interval as BillingInterval, currency: currency as BillingCurrency, trial: body.trial === true },
        // Where Stripe.js sends the browser once the wallet has paid; {CHECKOUT_SESSION_ID} as for Stripe's page.
        `${back}&result=success&session_id={CHECKOUT_SESSION_ID}`,
      );
      return send(res, 200, checkout);
    }

    // --- Gift Pro and day passes (perks.ts) ------------------------------------
    if ((parts[0] === 'api' && parts[1] === 'billing' && (parts[2] === 'gift' || parts[2] === 'gifts' || parts[2] === 'redeem')) || (parts[0] === 'api' && (parts[1] === 'passes' || (parts[1] === 'admin' && parts[2] === 'passes')))) {
      const { account, user } = requireAccount(req);
      const payBack = (returnUrl: string) => {
        const back = `${publicBase(req)}/api/billing/return?to=${encodeURIComponent(returnUrl)}`;
        return { success: `${back}&result=success&session_id={CHECKOUT_SESSION_ID}`, cancel: `${back}&result=cancelled`, terms: `${publicBase(req)}/terms`, refunds: `${publicBase(req)}/refunds` };
      };
      try {
        if (path === '/api/billing/gift' && method === 'POST') {
          const body = (await readJson(req)) as Record<string, unknown>;
          const currency = body.currency;
          if (currency !== 'aud' && currency !== 'usd') throw new HttpError(400, 'Choose A$ or US$.');
          const price = await billing.giftPriceId(currency);
          const checkout = await billing.payOnce(account, [{ price: price.id }], { gymgo_kind: 'gift', gymgo_currency: currency }, payBack(returnUrlFrom(body.returnUrl)));
          return send(res, 200, { url: checkout.url });
        }
        if (path === '/api/billing/gifts' && method === 'GET') return send(res, 200, { gifts: perks.giftsBoughtBy(account.id) });
        if (path === '/api/billing/redeem' && method === 'POST') {
          if (!redeemLimiter.allow(account.id, now().getTime())) throw new HttpError(429, 'You’ve reached today’s limit for codes. Try again tomorrow.');
          const body = (await readJson(req)) as Record<string, unknown>;
          perks.redeem(account.id, typeof body.code === 'string' ? body.code : '');
          return send(res, 200, { ...billing.planFor(account.id), available: billing.enabled });
        }
        if (path === '/api/passes/mine' && method === 'GET') return send(res, 200, { bookings: perks.bookingsFor(account.id) });
        if (parts[1] === 'passes' && parts[3] === 'book' && parts.length === 4 && method === 'POST') {
          const body = (await readJson(req)) as Record<string, unknown>;
          const passId = decodeURIComponent(parts[2]!);
          const gymId = (db.prepare('select gym_id from partner_passes where id = ?').get(passId) as { gym_id: string } | undefined)?.gym_id;
          const gym = gymId ? gymRecord(db, gymId) : null;
          return send(res, 200, await perks.bookPass(account, passId, body.forDate, gym?.location.name ?? 'the gym', payBack(returnUrlFrom(body.returnUrl))));
        }
        if (parts[1] === 'admin' && parts[2] === 'passes') {
          // Partner passes are GymGO's agreements with gyms: admins only.
          if (user.role !== 'admin' || user.blocked) throw new HttpError(403, 'Admins only.');
          if (parts.length === 3 && method === 'POST') {
            const body = (await readJson(req)) as Record<string, unknown>;
            const gymId = typeof body.gymId === 'string' ? body.gymId : '';
            if (!gymExists(db, gymId)) throw new HttpError(404, 'Couldn’t find that gym.');
            return send(res, 201, perks.addPass(account.id, gymId, body));
          }
          if (parts.length === 4 && method === 'DELETE') {
            perks.removePass(decodeURIComponent(parts[3]!));
            return send(res, 204);
          }
        }
      } catch (error) {
        if (error instanceof PerkError) throw new HttpError(error.status, error.message);
        throw error;
      }
      throw new HttpError(404, 'Not found.');
    }

    if (method === 'POST' && path === '/api/billing/portal') {
      const { account } = requireAccount(req);
      const body = (await readJson(req)) as Record<string, unknown>;
      const returnUrl = returnUrlFrom(body.returnUrl);
      const back = `${publicBase(req)}/api/billing/return?to=${encodeURIComponent(returnUrl)}&result=portal`;
      return send(res, 200, { url: await billing.portal(account, back) });
    }

    // --- Saved workouts (Pro) ---------------------------------------------
    if (path === '/api/workouts' && method === 'GET') {
      const { account } = requireAccount(req);
      const rows = db
        // In the order you put them; any saved since, newest first, above them.
        .prepare('select id, name, gym_id, plan_json, created_at, folder from workouts where user_id = ? order by position is not null, position, created_at desc')
        .all(account.id) as Array<{ id: string; name: string; gym_id: string | null; plan_json: string; created_at: string; folder: string | null }>;
      return send(res, 200, {
        workouts: rows.map((row) => ({ id: row.id, name: row.name, gymId: row.gym_id, createdAt: row.created_at, folder: row.folder, plan: JSON.parse(row.plan_json) })),
      });
    }

    if (path === '/api/workouts' && method === 'POST') {
      const { account } = requireAccount(req);
      if (!billing.isPro(account.id)) throw new HttpError(403, 'Saving workouts is part of GymGO Pro.', 'pro_required');
      const body = (await readJson(req)) as Record<string, unknown>;
      const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
      if (name.length < 1 || name.length > 80) throw new HttpError(400, 'Give it a name of up to 80 characters.');
      const gymId = typeof body.gymId === 'string' && body.gymId.length <= 120 ? body.gymId : null;
      const plan = cleanWorkoutPlan(body.plan);
      const folder = 'folder' in body ? cleanFolder(body.folder) : null;
      // The same plan for the same gym under the same name again (a second
      // tap on Save, or a retry after a dropped reply) is the workout already
      // kept, not a copy. A copy under a new name (Duplicate) is kept as well.
      const same = (db.prepare('select id, name, gym_id, plan_json, created_at, folder from workouts where user_id = ? and gym_id is ?').all(account.id, gymId) as Array<{
        id: string;
        name: string;
        gym_id: string | null;
        plan_json: string;
        created_at: string;
        folder: string | null;
      }>).find((row) => row.name === name && planSteps((JSON.parse(row.plan_json) as { items?: unknown }).items) === planSteps(plan.items));
      if (same) {
        return send(res, 200, { workout: { id: same.id, name: same.name, gymId: same.gym_id, createdAt: same.created_at, folder: same.folder, plan: JSON.parse(same.plan_json) } });
      }
      const count = (db.prepare('select count(*) as n from workouts where user_id = ?').get(account.id) as { n: number }).n;
      if (count >= LIMITS.pro.savedWorkouts) throw new HttpError(409, `You’ve reached the limit of ${count} saved workouts. Delete one to save another.`);
      const id = randomUUID();
      const createdAt = now().toISOString();
      db.prepare('insert into workouts (id, user_id, name, gym_id, plan_json, created_at, folder) values (?, ?, ?, ?, ?, ?, ?)').run(
        id,
        account.id,
        name,
        gymId,
        JSON.stringify(plan),
        createdAt,
        folder,
      );
      return send(res, 201, { workout: { id, name, gymId, createdAt, folder, plan } });
    }

    if (method === 'DELETE' && parts[0] === 'api' && parts[1] === 'workouts' && parts.length === 3) {
      const { account } = requireAccount(req);
      // Allowed on Free too: nobody loses the right to tidy what they kept.
      const removed = db.prepare('delete from workouts where id = ? and user_id = ?').run(decodeURIComponent(parts[2]!), account.id);
      if (removed.changes === 0) throw new HttpError(404, 'No saved workout with that id.');
      return send(res, 204);
    }

    // My workouts in the order you put them: their ids, first to last. Any of
    // yours left out keep the place they had after these; ids that aren't
    // yours are ignored. Tidying, so anyone may, as with folders.
    if (method === 'PUT' && path === '/api/workouts/order') {
      const { account } = requireAccount(req);
      const body = (await readJson(req)) as Record<string, unknown>;
      const ids = body.ids;
      if (!Array.isArray(ids) || ids.length > 1000 || !ids.every((id) => typeof id === 'string' && id.length > 0 && id.length <= 100)) {
        throw new HttpError(400, 'Send your workouts’ ids in the order you want them.');
      }
      const order = [...new Set(ids as string[])];
      const rest = (db.prepare('select id from workouts where user_id = ? order by position is not null, position, created_at desc').all(account.id) as Array<{ id: string }>)
        .map((row) => row.id)
        .filter((id) => !order.includes(id));
      const place = db.prepare('update workouts set position = ? where id = ? and user_id = ?');
      let ordered = 0;
      db.exec('begin');
      try {
        order.forEach((id, index) => {
          ordered += Number(place.run(index, id, account.id).changes);
        });
        rest.forEach((id, index) => place.run(order.length + index, id, account.id));
        db.exec('commit');
      } catch (error) {
        db.exec('rollback');
        throw error;
      }
      return send(res, 200, { ordered });
    }

    // A folder renamed, for all its workouts at once; renamed to null, its
    // workouts leave it (the folder is gone, the workouts stay). Tidying, so
    // anyone may, as with deleting.
    if (method === 'PATCH' && path === '/api/workouts/folders') {
      const { account } = requireAccount(req);
      const body = (await readJson(req)) as Record<string, unknown>;
      const from = cleanFolder(body.from);
      if (from === null) throw new HttpError(400, 'Say which folder to rename.');
      const to = cleanFolder(body.to);
      const moved = db.prepare('update workouts set folder = ? where user_id = ? and folder = ?').run(to, account.id, from);
      if (moved.changes === 0) throw new HttpError(404, 'No folder with that name.');
      return send(res, 200, { moved: Number(moved.changes) });
    }

    // A saved workout changed in place (Pro): its name and plan; its gym and the
    // day it was saved stay. Its folder alone may be changed by anyone (tidying).
    if (method === 'PATCH' && parts[0] === 'api' && parts[1] === 'workouts' && parts.length === 3) {
      const { account } = requireAccount(req);
      const id = decodeURIComponent(parts[2]!);
      const body = (await readJson(req)) as Record<string, unknown>;
      const onlyFolder = 'folder' in body && !('name' in body) && !('plan' in body);
      if (!onlyFolder && !billing.isPro(account.id)) throw new HttpError(403, 'Changing saved workouts is part of GymGO Pro.', 'pro_required');
      const row = db.prepare('select id, name, gym_id, plan_json, created_at, folder from workouts where id = ? and user_id = ?').get(id, account.id) as
        | { id: string; name: string; gym_id: string | null; plan_json: string; created_at: string; folder: string | null }
        | undefined;
      if (!row) throw new HttpError(404, 'No saved workout with that id.');
      const folder = 'folder' in body ? cleanFolder(body.folder) : row.folder;
      if (onlyFolder) {
        db.prepare('update workouts set folder = ? where id = ?').run(folder, id);
        return send(res, 200, { workout: { id, name: row.name, gymId: row.gym_id, createdAt: row.created_at, folder, plan: JSON.parse(row.plan_json) } });
      }
      const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
      if (name.length < 1 || name.length > 80) throw new HttpError(400, 'Give it a name of up to 80 characters.');
      const plan = cleanWorkoutPlan(body.plan);
      db.prepare('update workouts set name = ?, plan_json = ?, folder = ? where id = ?').run(name, JSON.stringify(plan), folder, id);
      return send(res, 200, { workout: { id, name, gymId: row.gym_id, createdAt: row.created_at, folder, plan } });
    }

    // --- Exercises and splits of your own (ownTraining.ts): making or changing them is Pro ---
    if (parts[0] === 'api' && (parts[1] === 'own-exercises' || parts[1] === 'splits') && parts.length <= 3) {
      const { account } = requireAccount(req);
      const id = parts[2] ? decodeURIComponent(parts[2]) : null;
      const proOnly = (what: string) => {
        if (!billing.isPro(account.id)) throw new HttpError(403, `${what} is part of GymGO Pro.`, 'pro_required');
      };
      try {
        if (parts[1] === 'own-exercises') {
          if (!id && method === 'GET') return send(res, 200, { exercises: own.exercises(account.id) });
          if (!id && method === 'POST') {
            proOnly('Making your own exercises');
            return send(res, 201, { exercise: own.addExercise(account.id, await readJson(req)) });
          }
          if (id && method === 'PATCH') {
            proOnly('Changing your own exercises');
            return send(res, 200, { exercise: own.changeExercise(account.id, id, await readJson(req)) });
          }
          if (id && method === 'DELETE') {
            own.archiveExercise(account.id, id);
            return send(res, 204);
          }
        } else {
          if (!id && method === 'GET') return send(res, 200, { splits: own.splits(account.id) });
          if (!id && method === 'POST') {
            proOnly('Making your own splits');
            return send(res, 201, { split: own.addSplit(account.id, await readJson(req)) });
          }
          if (id && method === 'PATCH') {
            proOnly('Changing your own splits');
            return send(res, 200, { split: own.changeSplit(account.id, id, await readJson(req)) });
          }
          if (id && method === 'DELETE') {
            own.removeSplit(account.id, id);
            return send(res, 204);
          }
        }
      } catch (error) {
        if (error instanceof OwnTrainingError) throw new HttpError(error.status, error.message);
        throw error;
      }
      throw new HttpError(404, 'Not found.');
    }

    // --- Training log (free: it's your own numbers) ---------------------------
    if (path === '/api/training' && method === 'GET') {
      const { account } = requireAccount(req);
      const rows = db
        .prepare(
          `select ${TRAINING_COLUMNS} from training_sessions where user_id = ? order by finished_at desc limit ?`,
        )
        .all(account.id, MAX_TRAINING_SESSIONS) as TrainingRow[];
      return send(res, 200, { sessions: rows.map(trainingView) });
    }

    if (path === '/api/training' && method === 'POST') {
      const { account } = requireAccount(req);
      const session = cleanTrainingSession(await readJson(req), now());
      // The same workout sent again (the answer lost on the gym's Wi-Fi, and
      // Finish tapped again): each starts at its own moment, so it's the one
      // already logged, not a second copy doubling the volume and the streak.
      const again = db
        .prepare(`select ${TRAINING_COLUMNS} from training_sessions where user_id = ? and started_at = ?`)
        .get(account.id, session.startedAt) as TrainingRow | undefined;
      if (again) return send(res, 200, { session: trainingView(again) });
      const count = (db.prepare('select count(*) as n from training_sessions where user_id = ?').get(account.id) as { n: number }).n;
      if (count >= MAX_TRAINING_SESSIONS) throw new HttpError(409, `You’ve reached the limit of ${count} logged workouts. Delete some old ones to log more.`);
      const id = randomUUID();
      // The gym it was at, named as GymGO knows it (never words sent with it), when GymGO knows the gym.
      const gymName = session.gymId ? (gymRecord(db, session.gymId)?.location.name ?? null) : null;
      db.prepare(
        `insert into training_sessions (id, user_id, name, unit, started_at, finished_at, workout_id, gym_id, exercises_json, note, gym_name, created_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        id,
        account.id,
        session.name,
        session.unit,
        session.startedAt,
        session.finishedAt,
        session.workoutId,
        session.gymId,
        JSON.stringify(session.exercises),
        session.note,
        gymName,
        now().toISOString(),
      );
      // A workout logged after the fact changes the records of any that came after it.
      feed.forgetRecordsFrom(account.id, session.finishedAt);
      return send(res, 201, { session: { id, ...session, gymName, hidden: false } });
    }

    // A session you logged, changed afterwards: its note (added after Finish,
    // changed or cleared later), or what it was: its name, unit, times and
    // sets (a typo fixed, a set forgotten). What's sent is checked as a new
    // session is, merged over what's kept; the gym and saved workout stay.
    if (method === 'PATCH' && parts[0] === 'api' && parts[1] === 'training' && parts.length === 3) {
      const { account } = requireAccount(req);
      const body = (await readJson(req)) as Record<string, unknown>;
      const editable = ['name', 'unit', 'startedAt', 'finishedAt', 'exercises'] as const;
      const edits = editable.filter((key) => key in body);
      if (!('note' in body) && !('hidden' in body) && !('gymId' in body) && edits.length === 0) throw new HttpError(400, 'Send the note (or null to clear it), or what to change.');
      if ('hidden' in body && typeof body.hidden !== 'boolean') throw new HttpError(400, 'Hidden is true or false.');
      // The gym it was at: one GymGO knows, or null for none.
      let gymTag: { id: string; name: string } | null | undefined;
      if ('gymId' in body) {
        if (body.gymId === null) gymTag = null;
        else {
          const record = typeof body.gymId === 'string' && body.gymId.length <= 120 ? gymRecord(db, body.gymId) : null;
          if (!record) throw new HttpError(400, 'GymGO doesn’t know that gym.');
          gymTag = { id: record.location.id, name: record.location.name };
        }
      }
      const sessionId = decodeURIComponent(parts[2]!);
      const kept = db.prepare(`select ${TRAINING_COLUMNS} from training_sessions where id = ? and user_id = ?`).get(sessionId, account.id) as TrainingRow | undefined;
      if (!kept) throw new HttpError(404, 'No logged session with that id.');
      // Checked before anything's saved, so a bad note can't leave half an edit.
      const note = 'note' in body ? cleanTrainingNote(body.note) : undefined;
      if (edits.length > 0) {
        const before = trainingView(kept);
        const merged = { ...before, ...Object.fromEntries(edits.map((key) => [key, body[key]])), note: null };
        // Checked against the time it was logged, as well as now: an edit can't move it into the future either.
        const clean = cleanTrainingSession(merged, now());
        db.prepare('update training_sessions set name = ?, unit = ?, started_at = ?, finished_at = ?, exercises_json = ? where id = ? and user_id = ?').run(
          clean.name,
          clean.unit,
          clean.startedAt,
          clean.finishedAt,
          JSON.stringify(clean.exercises),
          sessionId,
          account.id,
        );
        // Its records, and those of the workouts after it, are worked out again.
        feed.forgetRecordsFrom(account.id, clean.finishedAt < before.finishedAt ? clean.finishedAt : before.finishedAt);
      }
      if (typeof body.hidden === 'boolean') db.prepare('update training_sessions set hidden = ? where id = ? and user_id = ?').run(body.hidden ? 1 : 0, sessionId, account.id);
      if (gymTag !== undefined) db.prepare('update training_sessions set gym_id = ?, gym_name = ? where id = ? and user_id = ?').run(gymTag?.id ?? null, gymTag?.name ?? null, sessionId, account.id);
      if (note !== undefined) db.prepare('update training_sessions set note = ? where id = ? and user_id = ?').run(note, sessionId, account.id);
      const row = db.prepare(`select ${TRAINING_COLUMNS} from training_sessions where id = ? and user_id = ?`).get(sessionId, account.id) as TrainingRow;
      return send(res, 200, { session: trainingView(row) });
    }

    if (method === 'DELETE' && parts[0] === 'api' && parts[1] === 'training' && parts.length === 3) {
      const { account } = requireAccount(req);
      const sessionId = decodeURIComponent(parts[2]!);
      const gone = db.prepare('select finished_at from training_sessions where id = ? and user_id = ?').get(sessionId, account.id) as { finished_at: string } | undefined;
      const removed = db.prepare('delete from training_sessions where id = ? and user_id = ?').run(sessionId, account.id);
      if (removed.changes === 0 || !gone) throw new HttpError(404, 'No logged session with that id.');
      // The workouts after it may have broken records only against it.
      feed.forgetRecordsFrom(account.id, gone.finished_at);
      return send(res, 204);
    }

    // --- Gym collection (free: your own check-ins) ------------------------------
    // Check-ins are decided on the phone, where your position is compared with
    // the gym's and never sent; the account keeps what they add up to, so the
    // collection follows you between devices.
    if (path === '/api/collection' && method === 'GET') {
      const { account } = requireAccount(req);
      return send(res, 200, collectionView(account.id));
    }

    if (path === '/api/collection' && method === 'PUT') {
      const { account } = requireAccount(req);
      const body = (await readJson(req, COLLECTION_BODY_BYTES)) as Record<string, unknown>;
      if (!Array.isArray(body.gyms) || body.gyms.length > COLLECTION_BATCH) throw new HttpError(400, `Send up to ${COLLECTION_BATCH} gyms at a time.`);
      // A reset on another device since this one last heard wins: it drops its
      // older visits (lib/useCollection.ts) and sends what's left.
      const resetAt = collectionResetAt(account.id);
      if (resetAt && body.resetAt !== resetAt) throw new HttpError(409, 'Your collection was reset on another device.', 'collection_reset', { resetAt });
      const incoming = body.gyms.map((entry) => cleanCollectedGym(entry, now())).filter((entry): entry is CollectedGym => entry !== null);
      const stored = new Map(
        (db.prepare('select gym_id, entry_json from collection_gyms where user_id = ?').all(account.id) as Array<{ gym_id: string; entry_json: string }>).map(
          (row) => [row.gym_id, JSON.parse(row.entry_json) as CollectedGym],
        ),
      );
      const fresh = new Set(incoming.map((entry) => entry.id).filter((id) => !stored.has(id)));
      if (stored.size + fresh.size > COLLECTION_MAX_GYMS) throw new HttpError(409, `A collection holds up to ${COLLECTION_MAX_GYMS} gyms.`);
      const at = now().toISOString();
      const upsert = db.prepare(
        `insert into collection_gyms (user_id, gym_id, entry_json, updated_at) values (?, ?, ?, ?)
         on conflict (user_id, gym_id) do update set entry_json = excluded.entry_json, updated_at = excluded.updated_at`,
      );
      db.exec('begin');
      try {
        for (const entry of incoming) {
          const kept = stored.get(entry.id);
          // The account's copy first, so its card (its seed) stays the same everywhere.
          upsert.run(account.id, entry.id, JSON.stringify(kept ? mergeCollectedGym(kept, entry) : entry), at);
        }
        db.exec('commit');
      } catch (error) {
        db.exec('rollback');
        throw error;
      }
      return send(res, 200, collectionView(account.id));
    }

    if (path === '/api/collection' && method === 'DELETE') {
      const { account } = requireAccount(req);
      const resetAt = now().toISOString();
      db.exec('begin');
      try {
        db.prepare('delete from collection_gyms where user_id = ?').run(account.id);
        db.prepare('insert into collection_resets (user_id, reset_at) values (?, ?) on conflict (user_id) do update set reset_at = excluded.reset_at').run(
          account.id,
          resetAt,
        );
        db.exec('commit');
      } catch (error) {
        db.exec('rollback');
        throw error;
      }
      return send(res, 200, { gyms: [], resetAt });
    }

    // --- Monthly challenges with friends (challenges.ts) ---------------------
    if (parts[0] === 'api' && parts[1] === 'challenges') {
      const { account } = requireAccount(req);
      try {
        if (path === '/api/challenges' && method === 'GET') return send(res, 200, challenges.view(account.id, url.searchParams.get('tz')));
        if (parts.length === 3 && method === 'PUT') {
          const body = (await readJson(req)) as Record<string, unknown>;
          challenges.join(account.id, parts[2], body);
          return send(res, 200, challenges.view(account.id, body.timeZone));
        }
        if (parts.length === 3 && method === 'DELETE') {
          challenges.leave(account.id, parts[2]);
          return send(res, 204);
        }
      } catch (error) {
        if (error instanceof ChallengeError) throw new HttpError(error.status, error.message);
        throw error;
      }
      throw new HttpError(404, 'Not found.');
    }

    // --- The friends' feed (feed.ts) ------------------------------------------
    if ((parts[0] === 'api' && parts[1] === 'feed') || path === '/api/me/sharing') {
      const { account, user } = requireAccount(req);
      const me = account.id;
      try {
        if (path === '/api/me/sharing' && method === 'PUT') {
          const body = (await readJson(req)) as Record<string, unknown>;
          if (typeof body.workouts !== 'boolean') throw new HttpError(400, 'Say whether to share your workouts: true or false.');
          return send(res, 200, { workouts: feed.setSharing(me, body.workouts) });
        }
        if (path === '/api/feed' && method === 'GET') {
          const person = url.searchParams.get('person');
          return send(res, 200, feed.page(me, readCursor(url.searchParams.get('after')), undefined, person && person.length <= 60 ? person : null));
        }
        if (parts[2] === 'compare' && parts.length === 4 && method === 'GET') {
          if (!billing.isPro(me)) throw new HttpError(403, 'Head to head is part of GymGO Pro.', 'pro_required');
          return send(res, 200, feed.headToHead(me, decodeURIComponent(parts[3]!)));
        }
        if (parts[2] === 'comments' && parts.length >= 4) {
          const commentId = decodeURIComponent(parts[3]!);
          if (parts.length === 4 && method === 'DELETE') {
            feed.removeComment(me, commentId, can(user, 'moderation.view_queue'));
            return send(res, 204);
          }
          if (parts.length === 5 && parts[4] === 'report' && method === 'POST') {
            if (!commentReportLimiter.allow(me, now().getTime())) throw new HttpError(429, 'You’ve reached today’s limit for reports. Try again tomorrow.');
            const reported = feed.report(me, commentId);
            if (reported) {
              const id = bugReports.create(
                {
                  topic: 'bug',
                  description: `A comment in the friends’ feed was reported.\n\nComment ${commentId} on workout ${reported.sessionId}, by ${reported.author.displayName} (account ${reported.author.id}):\n\n${reported.body}\n\nA moderator can delete it: DELETE /api/feed/comments/${commentId}.`,
                  replyTo: null,
                  context: [{ label: 'Kind', value: 'Reported feed comment' }],
                },
                { id: account.id, email: account.email, displayName: account.display_name },
              );
              await bugReports.deliverWithin(id, 8000);
            }
            return send(res, 200, { reported: true });
          }
        }
        if (parts.length >= 3 && parts[2] !== 'comments' && parts[2] !== 'compare') {
          const sessionId = decodeURIComponent(parts[2]!);
          if (parts.length === 3 && method === 'GET') return send(res, 200, feed.item(me, sessionId));
          if (parts.length === 4 && parts[3] === 'like' && (method === 'PUT' || method === 'DELETE')) {
            if (!likeLimiter.allow(me, now().getTime())) throw new HttpError(429, 'You’ve reached the hourly limit for likes. Try again later.');
            return send(res, 200, feed.like(me, sessionId, method === 'PUT'));
          }
          if (parts.length === 4 && parts[3] === 'comments' && method === 'POST') {
            if (!commentLimiter.allow(me, now().getTime())) throw new HttpError(429, 'You’ve reached the hourly limit for comments. Try again later.');
            const body = (await readJson(req)) as Record<string, unknown>;
            return send(res, 201, { comment: feed.comment(me, sessionId, body.body) });
          }
        }
      } catch (error) {
        if (error instanceof FeedError) throw new HttpError(error.status, error.message);
        throw error;
      }
      throw new HttpError(404, 'Not found.');
    }

    // --- Friends, invites to train, leaderboards (social.ts) -----------------
    if (parts[0] === 'api' && (parts[1] === 'friends' || parts[1] === 'invites' || parts[1] === 'leaderboard' || path === '/api/me/leaderboard')) {
      const { account } = requireAccount(req);
      const me = account.id;
      try {
        if (path === '/api/friends' && method === 'GET') return send(res, 200, social.overview(me));
        if (path === '/api/friends' && method === 'POST') {
          if (!friendLimiter.allow(me, now().getTime())) throw new HttpError(429, 'You’ve reached today’s limit for friend codes. Try again tomorrow.');
          const body = (await readJson(req)) as Record<string, unknown>;
          return send(res, 200, social.add(me, typeof body.code === 'string' ? body.code : ''));
        }
        if (parts[1] === 'friends' && parts.length >= 3) {
          const other = decodeURIComponent(parts[2]!);
          if (parts.length === 3 && method === 'DELETE') {
            social.remove(me, other);
            // Their likes and comments on each other's workouts go with the friendship.
            feed.forgetBetween(me, other);
            return send(res, 204);
          }
          if (parts[3] === 'accept' && parts.length === 4 && method === 'POST') {
            social.accept(me, other);
            return send(res, 200, social.overview(me));
          }
          if (parts[3] === 'collection' && parts.length === 4 && method === 'GET') return send(res, 200, social.friendCollection(me, other));
          if (parts[3] === 'invites' && parts.length === 4 && method === 'POST') {
            return send(res, 201, social.invite(me, other, (await readJson(req)) as Record<string, unknown>));
          }
        }
        if (parts[1] === 'invites' && parts.length === 3) {
          const id = decodeURIComponent(parts[2]!);
          if (method === 'POST') return send(res, 200, social.answerInvite(me, id, ((await readJson(req)) as Record<string, unknown>).answer));
          if (method === 'DELETE') {
            social.cancelInvite(me, id);
            return send(res, 204);
          }
        }
        if (path === '/api/me/leaderboard' && method === 'PUT') {
          return send(res, 200, { leaderboard: social.setLeaderboard(me, ((await readJson(req)) as Record<string, unknown>).join) });
        }
        if (path === '/api/leaderboard' && method === 'GET') {
          const scope = url.searchParams.get('scope') === 'friends' ? 'friends' : 'everyone';
          const city = (url.searchParams.get('city') ?? '').trim().slice(0, 200);
          const country = (url.searchParams.get('country') ?? '').trim().toUpperCase();
          if (city && !/^[A-Z]{2}$/.test(country)) throw new HttpError(400, 'Say which country the city is in.');
          return send(res, 200, social.board(me, scope, city ? { city, countryCode: country } : null));
        }
      } catch (error) {
        if (error instanceof SocialError) throw new HttpError(error.status, error.message);
        throw error;
      }
      throw new HttpError(404, 'Not found.');
    }

    // --- Accounts --------------------------------------------------------
    if (method === 'POST' && path === '/api/auth/signup') {
      const body = (await readJson(req)) as Record<string, unknown>;
      const input = validateSignup(body);
      if (!signupLimiter.allow(clientAddress(req), now().getTime())) {
        throw new HttpError(429, 'Too many attempts. Wait a few minutes and try again.');
      }
      // Nothing is kept about someone too young for an account, not even that they tried.
      checkAge(body.birthMonth, now());
      checkTermsAccepted(body.acceptTerms);
      const account = createAccount(db, { ...input, ageCheckedAt: now().toISOString(), termsVersion: LEGAL_VERSION }, now());
      if (!account) throw new HttpError(409, 'There’s already an account with that email. Try signing in.');
      return send(res, 201, { token: startSession(db, account.id, now()), account: accountJson(account) });
    }

    // --- Forgotten passwords -------------------------------------------------
    if (method === 'POST' && path === '/api/auth/forgot') {
      const body = (await readJson(req)) as Record<string, unknown>;
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new HttpError(400, 'That email address doesn’t look right.');
      // The emailed link must point at this server's own address, set by its
      // owner, never one taken from the request, which anyone can change.
      const mail = options.mail;
      if (!mail || !options.publicUrl) {
        throw new HttpError(503, 'Password reset by email isn’t available on this server. Contact its admin for help.', 'reset_off');
      }
      if (!forgotLimiter.allow(clientAddress(req), now().getTime()) || !forgotEmailLimiter.allow(email, now().getTime())) {
        throw new HttpError(429, 'Too many reset emails. Wait an hour and try again.');
      }
      const account = findByEmail(db, email);
      if (account && !account.blocked) {
        const token = startPasswordReset(db, account.id, now());
        const link = `${options.publicUrl}/reset-password?token=${token}`;
        // Sent without waiting, so the answer takes as long whether or not there's an account.
        void mail({ to: [account.email], subject: 'Choose a new GymGO password', text: resetEmail(account.display_name, link, RESET_MINUTES) }).catch(
          (error: unknown) => console.error('[auth] password reset email failed', error),
        );
      }
      // The same answer either way, so nobody can find out who has an account.
      return send(res, 200, { sent: true, minutes: RESET_MINUTES });
    }

    if (path === '/reset-password' && (method === 'GET' || method === 'POST')) {
      const page = (html: string, status = 200) => {
        res.statusCode = status;
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
        res.setHeader('Referrer-Policy', 'no-referrer');
        res.end(html);
      };
      if (method === 'GET') {
        const token = url.searchParams.get('token') ?? '';
        return page(resetPasswordPage({ token: accountForResetToken(db, token, now()) ? token : null }));
      }
      if (!resetLimiter.allow(clientAddress(req), now().getTime())) {
        return page(resetPasswordPage({ token: null, problem: 'Too many tries. Wait a few minutes, then open the link again.' }), 429);
      }
      const form = new URLSearchParams((await readRaw(req, 4096)).toString('utf8'));
      const token = form.get('token') ?? '';
      const account = accountForResetToken(db, token, now());
      if (!account) return page(resetPasswordPage({ token: null }), 400);
      const password = form.get('password') ?? '';
      if (password !== (form.get('confirm') ?? '')) return page(resetPasswordPage({ token, problem: 'The two passwords don’t match.' }), 400);
      let next: string;
      try {
        next = validateNewPassword(password, account.email);
      } catch (error) {
        if (error instanceof AuthInputError) return page(resetPasswordPage({ token, problem: error.message }), 400);
        throw error;
      }
      finishPasswordReset(db, token, next, now());
      return page(resetPasswordPage({ token: null, done: true }));
    }

    if (method === 'POST' && path === '/api/auth/login') {
      const body = (await readJson(req)) as Record<string, unknown>;
      // No email has spaces in it; a phone keyboard or autofill can leave one (or an invisible one) behind.
      const email = typeof body.email === 'string' ? body.email.replace(/[\s\u200B-\u200D\uFEFF]+/g, '').toLowerCase() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      if (!email || !password) throw new HttpError(400, 'Enter your email and password.');
      if (!loginLimiter.allow(`${clientAddress(req)}|${email}`, now().getTime())) {
        throw new HttpError(429, 'Too many attempts. Wait a few minutes and try again.');
      }
      if (!accountLoginLimiter.allow(email, now().getTime())) {
        throw new HttpError(429, 'Too many attempts for this account. Wait a while, or reset your password.');
      }
      const trimmed = password.trim();
      const account =
        checkLogin(db, email, password) ??
        // A space a phone keyboard or password manager added at either end.
        (trimmed && trimmed !== password ? checkLogin(db, email, trimmed) : null) ??
        // The local dev account's password, however a phone keyboard typed its dashes and capitals.
        (options.devAccount && email === DEV_PRO_EMAIL && matchesDevPassword(password) ? (findByEmail(db, email) ?? null) : null);
      if (!account) throw new HttpError(401, 'That email and password don’t match.');
      if (account.blocked) throw new HttpError(403, 'This account has been blocked.');
      return send(res, 200, { token: startSession(db, account.id, now()), account: accountJson(account) });
    }

    // --- Sign in with Google or Apple --------------------------------------
    if (method === 'GET' && path === '/api/auth/providers') {
      return send(res, 200, {
        google: audiences.google.length ? { web: googleIds.web, ios: googleIds.ios, android: googleIds.android } : null,
        apple: audiences.apple.length > 0,
      });
    }

    if (method === 'POST' && (path === '/api/auth/google' || path === '/api/auth/apple')) {
      const provider: Provider = path.endsWith('google') ? 'google' : 'apple';
      if (!loginLimiter.allow(`${clientAddress(req)}|${provider}`, now().getTime())) {
        throw new HttpError(429, 'Too many attempts. Wait a few minutes and try again.');
      }
      const body = (await readJson(req)) as Record<string, unknown>;
      const who = await identityFrom(provider, body);
      const linked = db.prepare('select user_id from identities where provider = ? and subject = ?').get(provider, who.subject) as
        | { user_id: string }
        | undefined;
      let account = linked ? (db.prepare('select * from users where id = ?').get(linked.user_id) as AccountRow | undefined) : undefined;
      let created = false;
      if (!account) {
        if (!who.email || !who.emailVerified) {
          throw new HttpError(400, `${label(provider)} didn’t share a verified email address. GymGO needs one to create your account.`);
        }
        const existing = db.prepare('select * from users where email = ?').get(who.email) as AccountRow | undefined;
        if (existing && hasPassword(existing)) {
          // Never joined on email alone: GymGO doesn't check the emails people
          // sign up with, so a password account with this address could be
          // someone else's. Its owner connects Google or Apple from Settings.
          throw new HttpError(
            409,
            `There’s already a GymGO account with ${who.email}. Sign in with its password, then connect ${label(provider)} in Settings → Account.`,
            'connect_from_settings',
          );
        }
        if (existing) {
          // Made with the other provider, which verified the same address.
          account = existing;
        } else {
          // A new account: the same age check as signing up with an email.
          // The app asks, then sends the same sign-in again with the answer.
          if (body.birthMonth === undefined || body.birthMonth === null || body.birthMonth === '') {
            throw new HttpError(400, 'Enter your birth month and year to create your account.', 'age_needed');
          }
          checkAge(body.birthMonth, now());
          checkTermsAccepted(body.acceptTerms);
          const fromEmail = who.email.split('@')[0]!.replace(/[._-]+/g, ' ').trim();
          const offered = provider === 'apple' && typeof body.name === 'string' ? body.name : who.name;
          const displayName = (offered ?? '').trim().replace(/\s+/g, ' ').slice(0, 40) || fromEmail.slice(0, 40) || 'GymGO member';
          account = createAccount(
            db,
            { email: who.email, password: null, displayName, ageCheckedAt: now().toISOString(), termsVersion: LEGAL_VERSION },
            now(),
          )!;
          created = true;
        }
        db.prepare('insert into identities (provider, subject, user_id, email, created_at) values (?, ?, ?, ?, ?)').run(
          provider,
          who.subject,
          account.id,
          who.email,
          now().toISOString(),
        );
      }
      if (account.blocked) throw new HttpError(403, 'This account has been blocked.');
      return send(res, created ? 201 : 200, { token: startSession(db, account.id, now()), account: accountJson(account), created });
    }

    if (method === 'GET' && path === '/api/me/identities') {
      const { account } = requireAccount(req);
      return send(res, 200, {
        password: hasPassword(account),
        identities: identityRows(account.id).map((row) => ({ provider: row.provider, email: row.email, connectedAt: row.created_at })),
      });
    }

    if (parts[0] === 'api' && parts[1] === 'me' && parts[2] === 'identities' && parts.length === 4 && (method === 'POST' || method === 'DELETE')) {
      const { account } = requireAccount(req);
      const provider = parts[3] === 'google' || parts[3] === 'apple' ? parts[3] : null;
      if (!provider) throw new HttpError(404, 'Only Google and Apple can be connected.');
      if (method === 'POST') {
        const who = await identityFrom(provider, (await readJson(req)) as Record<string, unknown>);
        const taken = db.prepare('select user_id from identities where provider = ? and subject = ?').get(provider, who.subject) as
          | { user_id: string }
          | undefined;
        if (taken && taken.user_id !== account.id) {
          throw new HttpError(409, `That ${label(provider)} account is already linked to another GymGO account.`);
        }
        if (!taken) {
          db.prepare('delete from identities where user_id = ? and provider = ?').run(account.id, provider);
          db.prepare('insert into identities (provider, subject, user_id, email, created_at) values (?, ?, ?, ?, ?)').run(
            provider,
            who.subject,
            account.id,
            who.email,
            now().toISOString(),
          );
        }
        return send(res, 200, { connected: provider, email: who.email });
      }
      const others = identityRows(account.id).filter((row) => row.provider !== provider).length;
      if (!hasPassword(account) && others === 0) {
        throw new HttpError(409, `${label(provider)} is your only way to sign in. Set a password first, then disconnect it.`);
      }
      db.prepare('delete from identities where user_id = ? and provider = ?').run(account.id, provider);
      return send(res, 204);
    }

    if (method === 'POST' && path === '/api/auth/logout') {
      const token = bearer(req);
      if (token) endSession(db, token);
      return send(res, 204);
    }

    // Everything GymGO holds about you, as one file. Never the password hash
    // or session tokens; the photo images themselves stay on the server.
    if (method === 'GET' && path === '/api/me/export') {
      const { account } = requireAccount(req);
      const id = account.id;
      const rows = (sql: string) => db.prepare(sql).all(id) as Array<Record<string, unknown>>;
      const today = now().toISOString().slice(0, 10);
      res.setHeader('Content-Disposition', `attachment; filename="gymgo-my-data-${today}.json"`);
      return send(res, 200, {
        exportedAt: now().toISOString(),
        note: 'Everything GymGO holds about you. Your password is stored only as a salted hash, which is left out; so are sign-in tokens.',
        account: rows(
          `select id, email, display_name as displayName, role, blocked, created_at as createdAt,
                  avatar_id as profilePictureId, avatar_type as profilePictureType from users where id = ?`,
        )[0],
        signIns: rows('select created_at as signedInAt, expires_at as expiresAt from sessions where user_id = ? order by created_at'),
        connectedSignIns: rows('select provider, email, created_at as connectedAt from identities where user_id = ? order by created_at'),
        savedGyms: rows('select gym_id as gymId, created_at as savedAt from saved_gyms where user_id = ? order by created_at'),
        reviews: rows(
          `select id, gym_id as gymId, overall, equipment, cleanliness, atmosphere, value, body, visited_on as visitedOn, status,
                  moderation_reason as moderationReason, created_at as createdAt, moderated_at as moderatedAt from reviews where user_id = ? order by created_at`,
        ),
        photos: rows(
          `select id, gym_id as gymId, type, bytes, status, moderation_reason as moderationReason, created_at as createdAt,
                  moderated_at as moderatedAt from photos where user_id = ? order by created_at`,
        ),
        equipmentReports: rows(
          `select gym_id as gymId, equipment_type_id as equipmentTypeId, presence, max_weight_kg as maxWeightKg, reported_at as reportedAt
           from equipment_reports where user_id = ? order by reported_at`,
        ),
        priceReports: rows(
          `select gym_id as gymId, amount_minor as amountMinor, currency, paid_on as paidOn, reported_at as reportedAt
           from price_reports where user_id = ? order by reported_at`,
        ),
        gymStatusReports: rows(
          `select gym_id as gymId, status, seen_on as seenOn, reported_at as reportedAt from status_reports where user_id = ? order by reported_at`,
        ),
        busyReports: rows(`select gym_id as gymId, level, reported_at as reportedAt from busy_reports where user_id = ? order by reported_at`),
        visitReports: rows(
          `select gym_id as gymId, outcome, visited_on as visitedOn, reported_at as reportedAt from access_reports where user_id = ? order by reported_at`,
        ),
        workouts: rows('select id, name, gym_id as gymId, plan_json, created_at as createdAt, folder from workouts where user_id = ? order by created_at').map(
          ({ plan_json, ...workout }) => ({ ...workout, plan: JSON.parse(String(plan_json)) }),
        ),
        collection: rows('select entry_json from collection_gyms where user_id = ? order by gym_id').map(({ entry_json }) => JSON.parse(String(entry_json))),
        collectionResetAt: rows('select reset_at from collection_resets where user_id = ?')[0]?.reset_at ?? null,
        trainingSessions: rows(
          `select id, name, unit, started_at as startedAt, finished_at as finishedAt, workout_id as workoutId, gym_id as gymId, gym_name as gymName, exercises_json, note
           from training_sessions where user_id = ? order by finished_at`,
        ).map(({ exercises_json, ...session }) => ({ ...session, exercises: JSON.parse(String(exercises_json)) })),
        subscriptions: rows(
          `select status, interval, currency, amount_minor as amountMinor, current_period_end as currentPeriodEnd, cancel_at as cancelAt,
                  cancel_at_period_end as cancelAtPeriodEnd, updated_at as updatedAt from subscriptions where user_id = ? order by updated_at`,
        ),
        refundsAndDisputes: rows(
          `select kind, charge_id as chargeId, dispute_id as disputeId, amount_minor as amountMinor, currency, reason, status,
                  respond_by as respondBy, created_at as receivedAt from stripe_money_events where user_id = ? order by created_at`,
        ),
        bugReports: rows(
          `select id, topic, description, reply_to as replyTo, context_json, status, created_at as createdAt, sent_at as emailedAt
           from bug_reports where user_id = ? order by created_at`,
        ).map(({ context_json, ...report }) => ({ ...report, device: JSON.parse(String(context_json)) })),
        ...social.exportFor(id),
        challenges: challenges.exportFor(id),
        ...owners.exportFor(id),
        ...perks.exportFor(id),
        ...own.exportFor(id),
        ...feed.exportFor(id),
      });
    }

    if (method === 'POST' && path === '/api/me/password') {
      const { account } = requireAccount(req);
      const body = (await readJson(req)) as Record<string, unknown>;
      const current = typeof body.currentPassword === 'string' ? body.currentPassword : '';
      const next = validateNewPassword(body.newPassword, account.email);
      // Guessing the current password is as limited as guessing at sign-in.
      if (!loginLimiter.allow(`password|${account.id}`, now().getTime())) {
        throw new HttpError(429, 'Too many attempts. Wait a few minutes and try again.');
      }
      // An account made with Google or Apple sets its first password without one.
      if (hasPassword(account) && !verifyPassword(current, account.password_hash)) throw new HttpError(403, 'Your current password isn\u2019t right.');
      db.prepare('update users set password_hash = ? where id = ?').run(hashPassword(next), account.id);
      // Anyone else signed in as you is signed out; this device stays in.
      endOtherSessions(db, account.id, bearer(req)!);
      return send(res, 204);
    }

    // Your profile picture. It's shown only to you, in your own Profile and
    // tab bar, never beside your reviews or photos, so it needs no moderator.
    // Like a gym photo, its metadata (a phone photo's GPS location) is removed
    // before it's kept, and the old picture's file goes when it's replaced.
    if (path === '/api/me/avatar' && (method === 'PUT' || method === 'DELETE')) {
      const { account } = requireAccount(req);
      let next: { id: string; type: PhotoType } | null = null;
      if (method === 'PUT') {
        const body = (await readJson(req, Math.ceil(MAX_AVATAR_BYTES * 1.4) + 1024)) as Record<string, unknown>;
        if (typeof body.data !== 'string' || body.data.length === 0) throw new HttpError(400, 'No picture was attached.');
        const raw = Buffer.from(body.data.replace(/^data:image\/[a-z]+;base64,/, ''), 'base64');
        if (raw.length > MAX_AVATAR_BYTES) throw new HttpError(413, 'Profile pictures can be up to 2 MB.');
        const clean = cleanPhoto(raw);
        if (!clean) throw new HttpError(400, 'That isn\u2019t a JPEG or PNG picture we can read.');
        if (!avatarLimiter.allow(account.id, now().getTime())) throw new HttpError(429, 'You\u2019ve reached today\u2019s limit for new pictures. Try again tomorrow.');
        next = { id: `avatar-${randomUUID()}`, type: clean.type };
        photos.save(next.id, next.type, clean.bytes);
      }
      db.prepare('update users set avatar_id = ?, avatar_type = ? where id = ?').run(next?.id ?? null, next?.type ?? null, account.id);
      if (account.avatar_id && account.avatar_type) photos.remove(account.avatar_id, account.avatar_type);
      return send(res, 200, { account: accountJson({ ...account, avatar_id: next?.id ?? null, avatar_type: next?.type ?? null }) });
    }

    if (method === 'GET' && parts[0] === 'api' && parts[1] === 'avatars' && parts.length === 3) {
      const id = decodeURIComponent(parts[2]!);
      const row = db.prepare('select avatar_id, avatar_type from users where avatar_id = ?').get(id) as { avatar_id: string; avatar_type: PhotoType } | undefined;
      const bytes = row ? photos.read(row.avatar_id, row.avatar_type) : null;
      if (!row || !bytes) throw new HttpError(404, 'No such picture.');
      res.statusCode = 200;
      res.setHeader('Content-Type', row.avatar_type === 'jpeg' ? 'image/jpeg' : 'image/png');
      // A new picture gets a new id, so this one never changes.
      res.setHeader('Cache-Control', 'private, max-age=86400');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.end(bytes);
      return;
    }

    // Agreeing to the terms as they are now, after they've changed.
    if (method === 'POST' && path === '/api/me/terms') {
      const { account } = requireAccount(req);
      const body = (await readJson(req)) as Record<string, unknown>;
      if (body.version !== LEGAL_VERSION) throw new HttpError(409, 'The terms have been updated. Reopen GymGO to see them.');
      db.prepare('update users set terms_version = ?, terms_accepted_at = ? where id = ?').run(LEGAL_VERSION, now().toISOString(), account.id);
      return send(res, 200, { account: accountJson({ ...account, terms_version: LEGAL_VERSION }) });
    }

    if (path === '/api/me') {
      const { account } = requireAccount(req);
      if (method === 'GET') return send(res, 200, { account: accountJson(account), plan: billing.planFor(account.id).plan });
      if (method === 'PATCH') {
        const body = (await readJson(req)) as Record<string, unknown>;
        const displayName = validateDisplayName(body.displayName);
        db.prepare('update users set display_name = ? where id = ?').run(displayName, account.id);
        return send(res, 200, { account: accountJson({ ...account, display_name: displayName }) });
      }
      if (method === 'DELETE') {
        // A running subscription is cancelled first, so nobody keeps paying
        // for an account that's gone. If that can't happen, nothing is deleted.
        await billing.cancelAllFor(account.id);
        // Sessions, saved gyms, reviews and photo records go with it (foreign
        // keys cascade); the photo files are removed here.
        const owned = db.prepare('select id, type from photos where user_id = ?').all(account.id) as Array<{ id: string; type: PhotoType }>;
        for (const photo of owned) photos.remove(photo.id, photo.type);
        if (account.avatar_id && account.avatar_type) photos.remove(account.avatar_id, account.avatar_type);
        db.prepare('delete from users where id = ?').run(account.id);
        owners.forget();
        return send(res, 204);
      }
    }

    // --- Saved gyms ------------------------------------------------------
    if (method === 'GET' && path === '/api/saved') {
      const { account } = requireAccount(req);
      const rows = db.prepare('select gym_id from saved_gyms where user_id = ? order by created_at').all(account.id) as Array<{
        gym_id: string;
      }>;
      return send(res, 200, { gymIds: rows.map((row) => row.gym_id) });
    }

    if (parts[0] === 'api' && parts[1] === 'saved' && parts.length === 3 && (method === 'PUT' || method === 'DELETE')) {
      const { account } = requireAccount(req);
      const gymId = decodeURIComponent(parts[2]!);
      if (method === 'PUT') {
        if (!gymExists(db, gymId)) throw new HttpError(404, 'Couldn’t find that gym.');
        const limit = billing.planFor(account.id).limits.savedGyms;
        const already = db.prepare('select 1 from saved_gyms where user_id = ? and gym_id = ?').get(account.id, gymId);
        const count = (db.prepare('select count(*) as n from saved_gyms where user_id = ?').get(account.id) as { n: number }).n;
        if (!already && count >= limit) {
          throw new HttpError(403, `Free accounts can save up to ${limit} gyms. Pro has no limit.`, 'pro_required');
        }
        db.prepare('insert or ignore into saved_gyms (user_id, gym_id, created_at) values (?, ?, ?)').run(
          account.id,
          gymId,
          now().toISOString(),
        );
      } else {
        db.prepare('delete from saved_gyms where user_id = ? and gym_id = ?').run(account.id, gymId);
      }
      return send(res, 204);
    }

    // --- Reviews ---------------------------------------------------------
    if (parts[0] === 'api' && parts[1] === 'gyms' && parts[3] === 'reviews' && parts.length === 4) {
      const gymId = decodeURIComponent(parts[2]!);
      if (!gymExists(db, gymId)) throw new HttpError(404, 'Couldn’t find that gym.');

      if (method === 'GET') {
        const { account } = caller(req);
        const rows = db.prepare(`${REVIEW_SELECT} where reviews.gym_id = ? order by reviews.created_at desc`).all(gymId) as unknown as ReviewRow[];
        const reviews = rows.map(toReview);
        return send(res, 200, {
          reviews: publishedReviews(reviews),
          mine: account ? reviews.filter((review) => review.authorId === account.id && review.status !== 'published') : [],
        });
      }

      if (method === 'POST') {
        const { account, user } = requireAccount(req);
        requirePermission(user, 'review.create', gymId);
        const body = (await readJson(req)) as Record<string, unknown>;
        const overall = Number(body.overall);
        const text = typeof body.body === 'string' ? body.body.trim() : '';
        const visitedOn = typeof body.visitedOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.visitedOn) ? body.visitedOn : null;
        if (!Number.isInteger(overall) || overall < 1 || overall > 5) throw new HttpError(400, 'Pick a rating from 1 to 5 stars.');
        // Each aspect is optional: left out (or null), it's simply not rated.
        const aspects = REVIEW_ASPECTS.map((aspect) => {
          const given = body[aspect];
          if (given === undefined || given === null) return null;
          const stars = Number(given);
          if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new HttpError(400, `Rate ${aspect} from 1 to 5 stars, or leave it out.`);
          return stars;
        });
        if (text.length < 10) throw new HttpError(400, 'Write at least 10 characters.');
        if (text.length > 2000) throw new HttpError(400, 'Keep it under 2,000 characters.');
        const existing = db
          .prepare(`select 1 from reviews where gym_id = ? and user_id = ? and status in ('pending', 'published')`)
          .get(gymId, account.id);
        if (existing) throw new HttpError(409, 'You’ve already reviewed this gym.');
        const id = randomUUID();
        db.prepare(
          `insert into reviews (id, gym_id, user_id, overall, equipment, cleanliness, atmosphere, value, body, visited_on, status, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
        ).run(id, gymId, account.id, overall, ...aspects, text, visitedOn, now().toISOString());
        const row = db.prepare(`${REVIEW_SELECT} where reviews.id = ?`).get(id) as unknown as ReviewRow;
        return send(res, 201, { review: toReview(row) });
      }
    }

    // --- Photos ------------------------------------------------------------
    if (parts[0] === 'api' && parts[1] === 'gyms' && parts[3] === 'photos' && parts.length === 4) {
      const gymId = decodeURIComponent(parts[2]!);
      if (!gymExists(db, gymId)) throw new HttpError(404, 'Couldn’t find that gym.');

      if (method === 'GET') {
        const { account } = caller(req);
        const rows = db
          .prepare(
            `select photos.id, photos.status, photos.created_at, photos.user_id, users.display_name
             from photos join users on users.id = photos.user_id
             where photos.gym_id = ? order by photos.created_at desc`,
          )
          .all(gymId) as Array<{ id: string; status: string; created_at: string; user_id: string; display_name: string }>;
        return send(res, 200, {
          photos: rows
            .filter((row) => row.status === 'published')
            .map((row) => ({ id: row.id, url: `/api/photos/${row.id}`, credit: row.display_name, createdAt: row.created_at })),
          mine: account
            ? rows
                .filter((row) => row.user_id === account.id && row.status !== 'published')
                .map((row) => ({ id: row.id, status: row.status, createdAt: row.created_at }))
            : [],
        });
      }

      if (method === 'POST') {
        const { account, user } = requireAccount(req);
        requirePermission(user, 'review.create', gymId);
        if (gymIsDemo(db, gymId)) throw new HttpError(400, 'This is a demo gym, so photos can\u2019t be added.');
        // Base64 inflates by a third; allow for that plus the JSON around it.
        const body = (await readJson(req, Math.ceil(MAX_PHOTO_BYTES * 1.4) + 1024)) as Record<string, unknown>;
        if (body.consent !== true) {
          throw new HttpError(400, 'Confirm you took this photo and are happy for GymGO to show it.');
        }
        if (typeof body.data !== 'string' || body.data.length === 0) throw new HttpError(400, 'No photo was attached.');
        const raw = Buffer.from(body.data.replace(/^data:image\/[a-z]+;base64,/, ''), 'base64');
        if (raw.length > MAX_PHOTO_BYTES) throw new HttpError(413, 'Photos can be up to 4 MB.');
        const clean = cleanPhoto(raw);
        if (!clean) throw new HttpError(400, 'That isn\u2019t a JPEG or PNG photo we can read.');
        if (!photoLimiter.allow(account.id, now().getTime())) throw new HttpError(429, 'You\u2019ve reached today\u2019s limit for photos. Try again tomorrow.');
        const id = randomUUID();
        photos.save(id, clean.type, clean.bytes);
        db.prepare(`insert into photos (id, gym_id, user_id, type, bytes, status, created_at) values (?, ?, ?, ?, ?, 'pending', ?)`).run(
          id,
          gymId,
          account.id,
          clean.type,
          clean.bytes.length,
          now().toISOString(),
        );
        return send(res, 201, { photo: { id, status: 'pending' } });
      }
    }

    if (method === 'GET' && path === '/api/photos/covers') {
      // The newest published photo of each gym, for the list's thumbnails.
      const rows = db
        .prepare(
          `select gym_id, id from photos p where status = 'published'
           and created_at = (select max(created_at) from photos where gym_id = p.gym_id and status = 'published')`,
        )
        .all() as Array<{ gym_id: string; id: string }>;
      return send(res, 200, { covers: Object.fromEntries(rows.map((row) => [row.gym_id, `/api/photos/${row.id}`])) });
    }

    if (method === 'GET' && parts[0] === 'api' && parts[1] === 'photos' && parts.length === 3) {
      const row = db.prepare(`select id, type from photos where id = ? and status = 'published'`).get(decodeURIComponent(parts[2]!)) as
        | { id: string; type: PhotoType }
        | undefined;
      const bytes = row ? photos.read(row.id, row.type) : null;
      if (!row || !bytes) throw new HttpError(404, 'No such photo.');
      res.statusCode = 200;
      res.setHeader('Content-Type', row.type === 'jpeg' ? 'image/jpeg' : 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.end(bytes);
      return;
    }

    // --- What members say a gym has ------------------------------------------
    // Gyms rarely publish their equipment, so members who train there tick
    // what they saw. Each member has one report per gym, which they can
    // change. These are shown as tallies ("3 members say yes"), apart from
    // what the gym itself publishes, and never decide a search result.
    if (parts[0] === 'api' && parts[1] === 'gyms' && parts[3] === 'equipment' && parts.length === 4) {
      const gymId = decodeURIComponent(parts[2]!);
      if (!gymExists(db, gymId)) throw new HttpError(404, 'Couldn’t find that gym.');

      if (method === 'GET') {
        const { account } = caller(req);
        const items = db
          .prepare(
            `select equipment_type_id,
                    sum(presence = 'yes') as yes,
                    sum(presence = 'no') as no,
                    max(case when presence = 'yes' then max_weight_kg end) as max_weight_kg,
                    max(reported_at) as last_reported_at
             from equipment_reports where gym_id = ? group by equipment_type_id`,
          )
          .all(gymId) as Array<{ equipment_type_id: string; yes: number; no: number; max_weight_kg: number | null; last_reported_at: string }>;
        const reporters = (db.prepare('select count(distinct user_id) as n from equipment_reports where gym_id = ?').get(gymId) as { n: number }).n;
        const mine = account
          ? (db
              .prepare('select equipment_type_id, presence, max_weight_kg from equipment_reports where gym_id = ? and user_id = ?')
              .all(gymId, account.id) as Array<{ equipment_type_id: string; presence: 'yes' | 'no'; max_weight_kg: number | null }>)
          : [];
        return send(res, 200, {
          reporters,
          items: items.map((row) => ({
            equipmentTypeId: row.equipment_type_id,
            yes: row.yes,
            no: row.no,
            maxWeightKg: row.max_weight_kg,
            lastReportedAt: row.last_reported_at,
          })),
          mine: mine.map((row) => ({ equipmentTypeId: row.equipment_type_id, presence: row.presence, maxWeightKg: row.max_weight_kg })),
        });
      }

      if (method === 'PUT') {
        const { account, user } = requireAccount(req);
        requirePermission(user, 'correction.create', gymId);
        if (gymIsDemo(db, gymId)) throw new HttpError(400, 'This is a demo gym, so reports can\u2019t be added.');
        const body = (await readJson(req)) as Record<string, unknown>;
        if (!Array.isArray(body.items)) throw new HttpError(400, 'Choose what you saw.');
        const seen = new Set<string>();
        const items = body.items.map((raw) => {
          const item = (raw ?? {}) as Record<string, unknown>;
          const type = EQUIPMENT_TYPES.find((candidate) => candidate.id === item.equipmentTypeId);
          if (!type) throw new HttpError(400, 'That isn\u2019t equipment we track.');
          if (seen.has(type.id)) throw new HttpError(400, `${type.label} is listed twice.`);
          seen.add(type.id);
          if (item.presence !== 'yes' && item.presence !== 'no') throw new HttpError(400, `Choose yes or no for ${type.label}.`);
          let maxWeightKg: number | null = null;
          if (item.maxWeightKg !== undefined && item.maxWeightKg !== null) {
            const kg = Number(item.maxWeightKg);
            if (!type.usesMaxWeight || item.presence !== 'yes' || !Number.isInteger(kg) || kg < 1 || kg > 200) {
              throw new HttpError(400, `The heaviest ${type.label.toLowerCase()} should be a whole number of kg, up to 200.`);
            }
            maxWeightKg = kg;
          }
          return { typeId: type.id, presence: item.presence, maxWeightKg };
        });
        if (!equipmentLimiter.allow(account.id, now().getTime())) throw new HttpError(429, 'You\u2019ve reached today\u2019s limit for updates. Try again tomorrow.');

        const at = now().toISOString();
        const insert = db.prepare(
          `insert into equipment_reports (gym_id, user_id, equipment_type_id, presence, max_weight_kg, reported_at) values (?, ?, ?, ?, ?, ?)`,
        );
        db.exec('begin');
        try {
          // A report replaces your last one for this gym, so "not sure" clears a tick.
          db.prepare('delete from equipment_reports where gym_id = ? and user_id = ?').run(gymId, account.id);
          for (const item of items) insert.run(gymId, account.id, item.typeId, item.presence, item.maxWeightKg, at);
          db.exec('commit');
        } catch (error) {
          db.exec('rollback');
          throw error;
        }
        return send(res, 204);
      }
    }

    // The typical price members paid at each gym, for lists: one request, not one per gym.
    if (method === 'GET' && path === '/api/prices/typical') {
      const since = new Date(now().getTime() - PRICE_REPORT_DAYS * 86_400_000).toISOString().slice(0, 10);
      const rows = db
        .prepare('select gym_id, amount_minor from price_reports where paid_on >= ? order by gym_id, amount_minor')
        .all(since) as Array<{ gym_id: string; amount_minor: number }>;
      const byGym = new Map<string, number[]>();
      for (const row of rows) byGym.set(row.gym_id, [...(byGym.get(row.gym_id) ?? []), row.amount_minor]);
      const typical: Record<string, { typicalMinor: number; count: number }> = {};
      for (const [gymId, amounts] of byGym) typical[gymId] = { typicalMinor: median(amounts), count: amounts.length };
      return send(res, 200, { typical });
    }

    // Machine search: which gyms members say have the machines asked for, in
    // one request. No position is sent: the app keeps the gyms near the
    // search itself, as it does with every list.
    if (method === 'GET' && path === '/api/equipment/reported') {
      const types = [...new Set((url.searchParams.get('types') ?? '').split(',').map((type) => type.trim()).filter(Boolean))];
      if (types.length === 0) throw new HttpError(400, 'Choose equipment to look for.');
      if (types.length > 8) throw new HttpError(400, 'Pick up to 8 at once.');
      for (const type of types) {
        if (!EQUIPMENT_TYPES.some((candidate) => candidate.id === type)) throw new HttpError(400, 'That isn\u2019t equipment we track.');
      }
      const rows = db
        .prepare(
          `select gym_id, equipment_type_id,
                  sum(presence = 'yes') as yes,
                  sum(presence = 'no') as no,
                  max(case when presence = 'yes' then max_weight_kg end) as max_weight_kg
           from equipment_reports where equipment_type_id in (${types.map(() => '?').join(', ')})
           group by gym_id, equipment_type_id having yes > 0`,
        )
        .all(...types) as Array<{ gym_id: string; equipment_type_id: string; yes: number; no: number; max_weight_kg: number | null }>;
      const gyms: Record<string, Record<string, { yes: number; no: number; maxWeightKg: number | null }>> = {};
      for (const row of rows) {
        (gyms[row.gym_id] ??= {})[row.equipment_type_id] = { yes: row.yes, no: row.no, maxWeightKg: row.max_weight_kg };
      }
      return send(res, 200, { gyms });
    }

    // --- Ratings from published reviews, for every gym that has any ----------
    // Lists and cards show a gym's rating without fetching its reviews. Only
    // published reviews count; the average is to one decimal, as a gym's own
    // review section shows it.
    if (method === 'GET' && path === '/api/reviews/ratings') {
      const rows = db
        .prepare(`select gym_id, count(*) as count, avg(overall) as average from reviews where status = 'published' group by gym_id`)
        .all() as Array<{ gym_id: string; count: number; average: number }>;
      const ratings: Record<string, { average: number; count: number }> = {};
      for (const row of rows) ratings[row.gym_id] = { average: Math.round(row.average * 10) / 10, count: row.count };
      return send(res, 200, { ratings });
    }

    // --- What members paid for a casual visit ---------------------------------
    // Members' reports, shown as theirs next to (never instead of) what the gym
    // publishes. The typical figure is the median, so one odd report can't
    // move it far; reports over two years old stop counting.
    if (parts[0] === 'api' && parts[1] === 'gyms' && parts[3] === 'prices' && parts.length === 4) {
      const gymId = decodeURIComponent(parts[2]!);
      if (!gymExists(db, gymId)) throw new HttpError(404, 'Couldn’t find that gym.');
      // Reports are kept in the gym's country's own currency, never converted;
      // none where the exchange rate is too unsettled to check a price against.
      const country = gymCountry(db, gymId);
      const currency = country ? reportCurrency(country) : null;
      const since = new Date(now().getTime() - PRICE_REPORT_DAYS * 86_400_000).toISOString().slice(0, 10);

      if (method === 'GET' && currency === null) {
        return send(res, 200, { currency: null, count: 0, typicalMinor: null, lowMinor: null, highMinor: null, latestPaidOn: null, mine: null });
      }
      if (method === 'GET') {
        const { account } = caller(req);
        const rows = db
          .prepare('select amount_minor, paid_on from price_reports where gym_id = ? and currency = ? and paid_on >= ? order by amount_minor')
          .all(gymId, currency, since) as Array<{ amount_minor: number; paid_on: string }>;
        const amounts = rows.map((row) => row.amount_minor);
        const mine = account
          ? (db.prepare('select amount_minor, paid_on from price_reports where gym_id = ? and user_id = ?').get(gymId, account.id) as
              | { amount_minor: number; paid_on: string }
              | undefined)
          : undefined;
        return send(res, 200, {
          currency,
          count: amounts.length,
          typicalMinor: amounts.length ? median(amounts) : null,
          lowMinor: amounts[0] ?? null,
          highMinor: amounts.at(-1) ?? null,
          latestPaidOn: rows.reduce<string | null>((latest, row) => (latest && latest > row.paid_on ? latest : row.paid_on), null),
          mine: mine ? { amountMinor: mine.amount_minor, paidOn: mine.paid_on } : null,
        });
      }

      if (method === 'PUT' || method === 'DELETE') {
        const { account, user } = requireAccount(req);
        requirePermission(user, 'correction.create', gymId);
        if (method === 'DELETE') {
          db.prepare('delete from price_reports where gym_id = ? and user_id = ?').run(gymId, account.id);
          return send(res, 204);
        }
        if (gymIsDemo(db, gymId)) throw new HttpError(400, 'This is a demo gym, so reports can\u2019t be added.');
        if (currency === null) {
          throw new HttpError(400, 'Visit prices aren\u2019t available here because exchange rates change too often.');
        }
        const body = (await readJson(req)) as Record<string, unknown>;
        const amount = Number(body.amountMinor);
        // A$1 to A$500, or the same in the currency's own sizes (¥100 to ¥50,000): typos, not dear gyms.
        const range = visitPriceRange(currency);
        if (!Number.isInteger(amount) || amount < range.minMinor || amount > range.maxMinor) {
          throw new HttpError(400, `Enter what one casual visit cost, between ${priceLabel(range.minMinor, currency)} and ${priceLabel(range.maxMinor, currency)}.`);
        }
        const paidOn = typeof body.paidOn === 'string' ? body.paidOn : '';
        const tomorrow = new Date(now().getTime() + 86_400_000).toISOString().slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(paidOn) || Number.isNaN(Date.parse(paidOn)) || paidOn > tomorrow) {
          throw new HttpError(400, 'Enter the date you paid. It can\u2019t be in the future.');
        }
        if (paidOn < since) throw new HttpError(400, 'Prices from more than two years ago are too old to help others.');
        if (!priceLimiter.allow(account.id, now().getTime())) throw new HttpError(429, 'You\u2019ve reached today\u2019s limit for updates. Try again tomorrow.');
        db.prepare(
          `insert into price_reports (gym_id, user_id, amount_minor, currency, paid_on, reported_at) values (?, ?, ?, ?, ?, ?)
           on conflict (gym_id, user_id) do update set amount_minor = excluded.amount_minor, currency = excluded.currency,
             paid_on = excluded.paid_on, reported_at = excluded.reported_at`,
        ).run(gymId, account.id, amount, currency, paidOn, now().toISOString());
        return send(res, 204);
      }
    }

    // --- How getting in went for visiting members -------------------------------
    // Members' reports of their own visits, shown as theirs next to (never
    // instead of) what the gym publishes about guests. Door policies change,
    // so only the last year counts.
    if (parts[0] === 'api' && parts[1] === 'gyms' && parts[3] === 'access' && parts.length === 4) {
      const gymId = decodeURIComponent(parts[2]!);
      if (!gymExists(db, gymId)) throw new HttpError(404, 'Couldn’t find that gym.');
      const since = new Date(now().getTime() - ACCESS_REPORT_DAYS * 86_400_000).toISOString().slice(0, 10);

      if (method === 'GET') {
        const { account } = caller(req);
        const rows = db
          .prepare('select outcome, visited_on from access_reports where gym_id = ? and visited_on >= ?')
          .all(gymId, since) as Array<{ outcome: AccessOutcome; visited_on: string }>;
        const counts = { walked_in: 0, booked_first: 0, turned_away: 0 };
        for (const row of rows) counts[row.outcome] += 1;
        const mine = account
          ? (db.prepare('select outcome, visited_on from access_reports where gym_id = ? and user_id = ?').get(gymId, account.id) as
              | { outcome: AccessOutcome; visited_on: string }
              | undefined)
          : undefined;
        return send(res, 200, {
          count: rows.length,
          walkedIn: counts.walked_in,
          bookedFirst: counts.booked_first,
          turnedAway: counts.turned_away,
          latestVisitOn: rows.reduce<string | null>((latest, row) => (latest && latest > row.visited_on ? latest : row.visited_on), null),
          mine: mine ? { outcome: mine.outcome, visitedOn: mine.visited_on } : null,
        });
      }

      if (method === 'PUT' || method === 'DELETE') {
        const { account, user } = requireAccount(req);
        requirePermission(user, 'correction.create', gymId);
        if (method === 'DELETE') {
          db.prepare('delete from access_reports where gym_id = ? and user_id = ?').run(gymId, account.id);
          return send(res, 204);
        }
        if (gymIsDemo(db, gymId)) throw new HttpError(400, 'This is a demo gym, so reports can\u2019t be added.');
        const body = (await readJson(req)) as Record<string, unknown>;
        const outcome = body.outcome;
        if (outcome !== 'walked_in' && outcome !== 'booked_first' && outcome !== 'turned_away') {
          throw new HttpError(400, 'Choose whether you walked in, had to book or were turned away.');
        }
        const visitedOn = typeof body.visitedOn === 'string' ? body.visitedOn : '';
        const tomorrow = new Date(now().getTime() + 86_400_000).toISOString().slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(visitedOn) || Number.isNaN(Date.parse(visitedOn)) || visitedOn > tomorrow) {
          throw new HttpError(400, 'Enter the date you went. It can\u2019t be in the future.');
        }
        if (visitedOn < since) throw new HttpError(400, 'Visits from more than a year ago are too old to help others.');
        if (!accessLimiter.allow(account.id, now().getTime())) throw new HttpError(429, 'You\u2019ve reached today\u2019s limit for updates. Try again tomorrow.');
        db.prepare(
          `insert into access_reports (gym_id, user_id, outcome, visited_on, reported_at) values (?, ?, ?, ?, ?)
           on conflict (gym_id, user_id) do update set outcome = excluded.outcome, visited_on = excluded.visited_on, reported_at = excluded.reported_at`,
        ).run(gymId, account.id, outcome, visitedOn, now().toISOString());
        return send(res, 204);
      }
    }

    // --- Whether the gym is still there, from members -------------------------
    // Map data can be years old. Members who went by say it has closed, or
    // that it's still open; the card warns only on their word, labelled as
    // theirs. Six months of reports count.
    if (method === 'GET' && parts[0] === 'api' && parts[1] === 'gyms' && parts[3] === 'passes' && parts.length === 4) {
      const gymId = decodeURIComponent(parts[2]!);
      if (!gymExists(db, gymId)) throw new HttpError(404, 'Couldn’t find that gym.');
      return send(res, 200, { passes: perks.passesAt(gymId), available: billing.enabled });
    }

    // --- Verified owners (owners.ts) ---------------------------------------------
    if (parts[0] === 'api' && parts[1] === 'gyms' && (parts[3] === 'owner' || parts[3] === 'claim' || parts[3] === 'owner-updates') && parts.length === 4) {
      const gymId = decodeURIComponent(parts[2]!);
      const record = gymRecord(db, gymId);
      if (!record) throw new HttpError(404, 'Couldn’t find that gym.');
      try {
        if (parts[3] === 'owner' && method === 'GET') {
          const { account, user } = caller(req);
          const owned = owners.isOwned(gymId);
          return send(res, 200, {
            verified: owned !== null,
            since: owned?.since ?? null,
            updates: owners.approved().filter((update) => update.gymId === gymId).map((update) => ({ kind: update.payload.kind, approvedAt: update.approvedAt })),
            you: account
              ? { owner: user.ownedGymIds.includes(gymId), claim: owners.claimFor(account.id, gymId), submissions: user.ownedGymIds.includes(gymId) ? owners.updatesBy(account.id, gymId) : [] }
              : null,
          });
        }
        if (parts[3] === 'claim' && method === 'POST') {
          const { account, user } = requireAccount(req);
          requirePermission(user, 'claim.create', gymId);
          if (record.location.isDemoData) throw new HttpError(400, 'This is a demo gym, so it can’t be claimed.');
          return send(res, 201, owners.claim(account.id, gymId, (await readJson(req)) as Record<string, unknown>));
        }
        if (parts[3] === 'owner-updates' && method === 'POST') {
          const { account, user } = requireAccount(req);
          if (!user.ownedGymIds.includes(gymId)) throw new HttpError(403, 'Only this gym’s verified owner can update it.');
          requirePermission(user, 'gym.edit', gymId);
          return send(res, 201, owners.submitUpdate(account.id, gymId, record.location.address.countryCode, await readJson(req)));
        }
      } catch (error) {
        if (error instanceof OwnerError) throw new HttpError(error.status, error.message);
        throw error;
      }
    }

    if (parts[0] === 'api' && parts[1] === 'moderation' && (parts[2] === 'claims' || parts[2] === 'owner-updates' || parts[2] === 'counts')) {
      const { user } = requireAccount(req);
      try {
        if (path === '/api/moderation/counts' && method === 'GET') {
          requirePermission(user, 'moderation.view_queue');
          const waiting = owners.counts();
          const count = (sql: string) => (db.prepare(sql).get() as { n: number }).n;
          return send(res, 200, {
            reviews: count(`select count(*) as n from reviews where status = 'pending'`),
            photos: count(`select count(*) as n from photos where status = 'pending'`),
            ownerUpdates: waiting.ownerUpdates,
            // Claims hold personal details: admins only.
            claims: can(user, 'claim.moderate') ? waiting.claims : null,
          });
        }
        if (parts[2] === 'claims') {
          requirePermission(user, 'claim.moderate');
          if (parts.length === 3 && method === 'GET') return send(res, 200, { claims: owners.claimQueue() });
          if (parts.length === 4 && method === 'POST') {
            const body = (await readJson(req)) as Record<string, unknown>;
            owners.decideClaim(user.id, decodeURIComponent(parts[3]!), body.decision, body.reason);
            return send(res, 204);
          }
        }
        if (parts[2] === 'owner-updates') {
          requirePermission(user, 'correction.moderate');
          if (parts.length === 3 && method === 'GET') return send(res, 200, { updates: owners.updateQueue() });
          if (parts.length === 4 && method === 'POST') {
            const body = (await readJson(req)) as Record<string, unknown>;
            owners.decideUpdate(user.id, decodeURIComponent(parts[3]!), body.decision, body.reason);
            return send(res, 204);
          }
        }
      } catch (error) {
        if (error instanceof OwnerError) throw new HttpError(error.status, error.message);
        throw error;
      }
      throw new HttpError(404, 'Not found.');
    }

    // --- Is it busy? From members there now -----------------------------------
    // Each member has one report per gym, replaced by their next. A level is
    // shown only once 3 have said so in the last hour (domain busy.ts); the
    // app asks for it only from someone its location check puts at the gym.
    if (parts[0] === 'api' && parts[1] === 'gyms' && parts[3] === 'busy' && parts.length === 4) {
      const gymId = decodeURIComponent(parts[2]!);
      if (!gymExists(db, gymId)) throw new HttpError(404, 'Couldn’t find that gym.');
      if (method === 'GET') {
        const { account } = caller(req);
        forgetOldBusy(now());
        const since = new Date(now().getTime() - BUSY_WINDOW_MINUTES * 60_000).toISOString();
        const rows = db.prepare('select level, reported_at from busy_reports where gym_id = ? and reported_at >= ?').all(gymId, since) as Array<{
          level: BusyLevel;
          reported_at: string;
        }>;
        const mine = account
          ? (db.prepare('select level, reported_at from busy_reports where gym_id = ? and user_id = ? and reported_at >= ?').get(gymId, account.id, since) as
              | { level: BusyLevel; reported_at: string }
              | undefined)
          : undefined;
        return send(res, 200, {
          ...busyNow(rows.map((row) => ({ level: row.level, reportedAt: row.reported_at })), now()),
          windowMinutes: BUSY_WINDOW_MINUTES,
          minimum: BUSY_MINIMUM,
          mine: mine ? { level: mine.level, reportedAt: mine.reported_at } : null,
        });
      }
      if (method === 'PUT' || method === 'DELETE') {
        const { account, user } = requireAccount(req);
        requirePermission(user, 'correction.create', gymId);
        if (method === 'DELETE') {
          db.prepare('delete from busy_reports where gym_id = ? and user_id = ?').run(gymId, account.id);
          return send(res, 204);
        }
        if (gymIsDemo(db, gymId)) throw new HttpError(400, 'This is a demo gym, so reports can\u2019t be added.');
        const level = ((await readJson(req)) as Record<string, unknown>).level;
        if (!isBusyLevel(level)) throw new HttpError(400, 'Choose how busy it is.');
        if (!busyLimiter.allow(account.id, now().getTime())) throw new HttpError(429, 'You\u2019ve reached today\u2019s limit for updates. Try again tomorrow.');
        db.prepare(
          `insert into busy_reports (gym_id, user_id, level, reported_at) values (?, ?, ?, ?)
           on conflict (gym_id, user_id) do update set level = excluded.level, reported_at = excluded.reported_at`,
        ).run(gymId, account.id, level, now().toISOString());
        return send(res, 204);
      }
    }

    if (parts[0] === 'api' && parts[1] === 'gyms' && parts[3] === 'status' && parts.length === 4) {
      const gymId = decodeURIComponent(parts[2]!);
      if (!gymExists(db, gymId)) throw new HttpError(404, 'Couldn’t find that gym.');
      const since = new Date(now().getTime() - STATUS_REPORT_DAYS * 86_400_000).toISOString().slice(0, 10);

      if (method === 'GET') {
        const { account } = caller(req);
        const rows = db
          .prepare('select status, seen_on from status_reports where gym_id = ? and seen_on >= ?')
          .all(gymId, since) as Array<{ status: 'closed' | 'open'; seen_on: string }>;
        const latest = (status: 'closed' | 'open') =>
          rows.filter((row) => row.status === status).reduce<string | null>((max, row) => (max && max > row.seen_on ? max : row.seen_on), null);
        const mine = account
          ? (db.prepare('select status, seen_on from status_reports where gym_id = ? and user_id = ?').get(gymId, account.id) as
              | { status: 'closed' | 'open'; seen_on: string }
              | undefined)
          : undefined;
        return send(res, 200, {
          closed: rows.filter((row) => row.status === 'closed').length,
          open: rows.filter((row) => row.status === 'open').length,
          latestClosedOn: latest('closed'),
          latestOpenOn: latest('open'),
          mine: mine ? { status: mine.status, seenOn: mine.seen_on } : null,
        });
      }

      if (method === 'PUT' || method === 'DELETE') {
        const { account, user } = requireAccount(req);
        requirePermission(user, 'correction.create', gymId);
        if (method === 'DELETE') {
          db.prepare('delete from status_reports where gym_id = ? and user_id = ?').run(gymId, account.id);
          return send(res, 204);
        }
        if (gymIsDemo(db, gymId)) throw new HttpError(400, 'This is a demo gym, so reports can\u2019t be added.');
        const body = (await readJson(req)) as Record<string, unknown>;
        const status = body.status;
        if (status !== 'closed' && status !== 'open') throw new HttpError(400, 'Choose whether it has closed or is still open.');
        const seenOn = typeof body.seenOn === 'string' ? body.seenOn : '';
        const tomorrow = new Date(now().getTime() + 86_400_000).toISOString().slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(seenOn) || Number.isNaN(Date.parse(seenOn)) || seenOn > tomorrow) {
          throw new HttpError(400, 'Enter the date you saw it. It can\u2019t be in the future.');
        }
        if (seenOn < since) throw new HttpError(400, 'Reports from more than six months ago are too old. Share something more recent.');
        if (!statusLimiter.allow(account.id, now().getTime())) throw new HttpError(429, 'You\u2019ve reached today\u2019s limit for updates. Try again tomorrow.');
        db.prepare(
          `insert into status_reports (gym_id, user_id, status, seen_on, reported_at) values (?, ?, ?, ?, ?)
           on conflict (gym_id, user_id) do update set status = excluded.status, seen_on = excluded.seen_on, reported_at = excluded.reported_at`,
        ).run(gymId, account.id, status, seenOn, now().toISOString());
        return send(res, 204);
      }
    }

    // --- The gym's own website icon -------------------------------------------
    // /icon is the picture; /icon-colour its own colour, for the gym's collection card.
    if (method === 'GET' && parts[0] === 'api' && parts[1] === 'gyms' && (parts[3] === 'icon' || parts[3] === 'icon-colour') && parts.length === 4) {
      const record = gymRecord(db, decodeURIComponent(parts[2]!));
      if (!record) throw new HttpError(404, 'Couldn’t find that gym.');
      chainSite ??= chainWebsites(allGyms(db));
      // Its own site, else its chain's: named by other branches, or a chain GymGO knows.
      const website = record.location.website ?? chainSite(record) ?? chainSiteFor(record.location);
      if (options.siteIcons?.enabled === false) throw new HttpError(404, 'Website icons are switched off.', 'off');
      // A missing icon is kept by the browser too, so a list doesn't ask again
      // on every visit: a day when there's no website, an hour when the site had
      // no usable icon or didn't answer (the server asks such a site again after
      // an hour at the soonest).
      if (record.location.isDemoData || !website) {
        return send(res, 404, { error: 'This gym has no website to take an icon from.', code: 'none' }, 'public, max-age=86400');
      }
      let icon = siteIcons.cached(website);
      if (icon === undefined) {
        if (!iconLimiter.allow(clientAddress(req), now().getTime())) throw new HttpError(429, 'Too many icons at once. Try again soon.');
        icon = await siteIcons.icon(website);
      }
      if (!icon) return send(res, 404, { error: 'The gym’s website has no icon GymGO can show.', code: 'none' }, 'public, max-age=3600');
      if (parts[3] === 'icon-colour') {
        const key = `${icon.source} ${icon.bytes.length}`;
        let colour = iconColours.get(key);
        if (colour === undefined) {
          colour = await iconColour(icon.bytes);
          if (iconColours.size >= 5000) iconColours.delete(iconColours.keys().next().value!);
          iconColours.set(key, colour);
        }
        // Null for a black, white or grey icon: the card keeps its gem's colour.
        return send(res, 200, { colour, from: icon.source }, 'public, max-age=604800');
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', icon.mime);
      res.setHeader('Content-Length', String(icon.bytes.length));
      res.setHeader('Cache-Control', 'public, max-age=604800');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      res.setHeader('X-Icon-Source', encodeURI(icon.source));
      res.end(icon.bytes);
      return;
    }

    // --- Photos of the gym, from its own website -------------------------------
    // /photo is the cover, /photo/1 to /photo/3 the rest, /site-photos how many there are.
    if (
      method === 'GET' &&
      parts[0] === 'api' &&
      parts[1] === 'gyms' &&
      ((parts[3] === 'photo' && (parts.length === 4 || (parts.length === 5 && /^\d$/.test(parts[4]!)))) || (parts[3] === 'site-photos' && parts.length === 4))
    ) {
      const record = gymRecord(db, decodeURIComponent(parts[2]!));
      if (!record) throw new HttpError(404, 'Couldn’t find that gym.');
      if (options.siteIcons?.enabled === false) throw new HttpError(404, 'Website pictures are switched off.', 'off');
      // Photos checked by eye on the gym's own pages come first, and stand in for what its page shares.
      const chosen = (options.siteIcons?.chosen ?? MELBOURNE_PHOTOS)[record.location.id];
      photoSite ??= ownPhotoSites(allGyms(db));
      const website = chosen?.length ? chosen[0]!.page : photoSite(record);
      if (!website) {
        if (parts[3] === 'site-photos') return send(res, 200, { count: 0, from: null }, 'public, max-age=86400');
        return send(res, 404, { error: 'This gym has no website of its own to take a photo from.', code: 'none' }, 'public, max-age=86400');
      }
      let photos = chosen?.length ? sitePhotos.cachedChosen(record.location.id, chosen) : sitePhotos.cachedAll(website);
      if (photos === undefined) {
        if (!sitePhotoLimiter.allow(clientAddress(req), now().getTime())) throw new HttpError(429, 'Too many photos at once. Try again soon.');
        photos = chosen?.length ? await sitePhotos.chosen(record.location.id, chosen) : await sitePhotos.photos(website);
      }
      if (parts[3] === 'site-photos') return send(res, 200, { count: photos.length, from: website }, 'public, max-age=3600');
      const photo = photos[parts.length === 5 ? Number(parts[4]) : 0];
      if (!photo) return send(res, 404, { error: 'The gym’s website has no photo GymGO can show.', code: 'none' }, 'public, max-age=3600');
      // A chosen photo is credited to the page it's on.
      const credit = chosen?.find((item) => item.url === photo.source)?.page ?? website;
      res.statusCode = 200;
      res.setHeader('Content-Type', photo.mime);
      res.setHeader('Content-Length', String(photo.bytes.length));
      res.setHeader('Cache-Control', 'public, max-age=604800');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      res.setHeader('X-Photo-Source', encodeURI(credit));
      res.setHeader('Access-Control-Expose-Headers', 'X-Photo-Source, X-Icon-Source');
      res.end(photo.bytes);
      return;
    }

    // --- Google Maps (live, only with the owner's key) ----------------------
    if (method === 'GET' && parts[0] === 'api' && parts[1] === 'gyms' && parts[3] === 'google' && parts.length === 4) {
      const gymId = decodeURIComponent(parts[2]!);
      const record = gymRecord(db, gymId);
      if (!record) throw new HttpError(404, 'Couldn’t find that gym.');
      try {
        return send(res, 200, await google.lookup(record));
      } catch (error) {
        if (error instanceof GoogleError) throw new HttpError(error.status, error.message);
        throw new HttpError(502, 'Couldn\u2019t reach Google Maps.');
      }
    }

    // --- Moderation --------------------------------------------------------
    if (method === 'GET' && path === '/api/moderation/reviews') {
      const { user } = requireAccount(req);
      requirePermission(user, 'moderation.view_queue');
      const rows = db.prepare(`${REVIEW_SELECT} where reviews.status = 'pending' order by reviews.created_at`).all() as unknown as ReviewRow[];
      return send(res, 200, { reviews: rows.map(toReview) });
    }

    if (method === 'POST' && parts[0] === 'api' && parts[1] === 'moderation' && parts[2] === 'reviews' && parts.length === 4) {
      const { user } = requireAccount(req);
      requirePermission(user, 'review.moderate');
      const body = (await readJson(req)) as Record<string, unknown>;
      const decision = body.decision;
      if (decision !== 'publish' && decision !== 'reject') throw new HttpError(400, 'Choose publish or reject.');
      const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 300) : null;
      if (decision === 'reject' && !reason) throw new HttpError(400, 'Give a reason when rejecting.');
      const result = db
        .prepare(
          `update reviews set status = ?, moderation_reason = ?, moderated_at = ?, moderated_by = ? where id = ? and status = 'pending'`,
        )
        .run(decision === 'publish' ? 'published' : 'rejected', reason, now().toISOString(), user.id, decodeURIComponent(parts[3]!));
      if (result.changes === 0) throw new HttpError(404, 'No pending review with that id.');
      return send(res, 204);
    }

    // --- Bug reports ------------------------------------------------------------
    // Kept first, then emailed to the team; the answer says whether the email went.
    if (method === 'POST' && path === '/api/bug-reports') {
      const { account } = caller(req);
      const key = account ? `account:${account.id}` : `address:${clientAddress(req)}`;
      if (!bugLimiter.allow(key, now().getTime())) throw new HttpError(429, 'Too many reports. Try again in an hour.');
      let report;
      try {
        report = cleanBugReport(await readJson(req));
      } catch (error) {
        if (error instanceof BugReportError) throw new HttpError(error.status, error.message);
        throw error;
      }
      const id = bugReports.create(report, account ? { id: account.id, email: account.email, displayName: account.display_name } : null);
      // A slow mail server doesn't keep the app waiting: after a few seconds
      // the answer goes back and the email carries on.
      const emailed = await bugReports.deliverWithin(id, 8000);
      return send(res, 201, { id, emailed });
    }

    // --- Weather ----------------------------------------------------------------
    // By map square, never a position (weather.ts); asked of MET Norway at most once per square per forecast.
    if (method === 'GET' && path === '/api/weather') {
      const { account } = requireAccount(req);
      try {
        const { south, west } = parseBlock(url.searchParams);
        if (weather.on && weather.needsFetch(south, west) && !weatherLimiter.allow(account.id, now().getTime())) {
          throw new HttpError(429, 'Too many weather requests. Try again in a few minutes.', 'rate_limited');
        }
        return send(res, 200, { weather: await weather.forBlock(south, west) });
      } catch (error) {
        if (error instanceof WeatherError) throw new HttpError(error.status, error.message, error.code);
        throw error;
      }
    }

    // --- GymPal -----------------------------------------------------------------
    // The chat in the app's corner (gymPal.ts): nothing said is kept here.
    if (method === 'GET' && path === '/api/gympal') {
      const { account } = requireAccount(req);
      const pro = billing.isPro(account.id);
      const max = pro && billing.isMax(account.id);
      return send(res, 200, {
        on: gymPal.onFor(pro),
        pro,
        max,
        perDay: GYMPAL_PLANS[max ? 'max' : pro ? 'pro' : 'free'].perDay,
        service: gymPal.serviceFor(pro),
        // Building workouts in the chat: Pro, once the paid service is set up.
        actions: pro && gymPal.paidOn,
        // Whether GymPal can still build this account's one free workout (POST /api/gympal/starter).
        starter: !(db.prepare('select starter_workout_at from users where id = ?').get(account.id) as { starter_workout_at: string | null } | undefined)?.starter_workout_at,
      });
    }

    // GymPal's Pro features (gymPalPro.ts): each asked for, each one of the day's questions.
    if (method === 'POST' && (path === '/api/gympal/workout' || path === '/api/gympal/note')) {
      const { account } = requireAccount(req);
      const building = path === '/api/gympal/workout';
      if (!gymPal.onFor(true)) throw new HttpError(503, 'GymPal isn’t available on this server yet.', 'gympal_off');
      if (!billing.isPro(account.id)) throw new HttpError(403, `${building ? 'Workouts built by GymPal are' : 'GymPal’s coach’s notes are'} part of GymGO Pro.`, 'pro_required');
      const at = now().getTime();
      const tier = billing.isMax(account.id) ? 'max' : 'pro';
      const limits = gymPalLimiters[tier];
      if (!limits.minute.allow(account.id, at)) throw new HttpError(429, 'Too many questions at once. Wait a minute and try again.');
      if (!limits.day.allow(account.id, at)) throw new HttpError(429, `You’ve used all ${GYMPAL_PLANS[tier].perDay} questions for today. Try again tomorrow.`);
      const names = () => new Map(own.exercises(account.id).map((exercise) => [exercise.id, exercise.name]));
      const recent = (except: string | null) =>
        (db.prepare(`select ${TRAINING_COLUMNS} from training_sessions where user_id = ? order by finished_at desc limit 13`).all(account.id) as TrainingRow[])
          .filter((row) => row.id !== except)
          .slice(0, 12)
          .map((row) => trainingView(row) as LoggedSession);
      try {
        const body = (await readJson(req, 64 * 1024)) as Record<string, unknown> | null;
        if (building) {
          const request = cleanRequest(body?.request);
          const catalogue = cleanCatalogue(body?.exercises);
          // Their log only when they've said GymPal may see it, as in the chat.
          const log = body?.useLog === true ? trainingSummary(recent(null), now(), names()) : null;
          const answer = await gymPal.ask([{ role: 'user', content: request }], { log, task: workoutTask(catalogue), replyTokens: 900, paid: true, canary: guard.canary });
          const workout = readWorkout(answer, catalogue);
          if (!workout) throw new HttpError(502, 'GymPal couldn’t build that workout. Try rewording your request.', 'gympal_unreadable');
          return send(res, 200, { workout });
        }
        const sessionId = typeof body?.sessionId === 'string' ? body.sessionId : '';
        const row = db.prepare(`select ${TRAINING_COLUMNS} from training_sessions where id = ? and user_id = ?`).get(sessionId, account.id) as TrainingRow | undefined;
        if (!row) throw new HttpError(404, 'No logged workout with that id.');
        // The workout itself, then the ones before it: asked for by the person, about their own training.
        const just = trainingSummary([trainingView(row) as LoggedSession], new Date(Date.parse(row.finished_at) + 60_000), names());
        const answer = await gymPal.ask([{ role: 'user', content: 'Write my coach’s note on the workout I just finished.' }], {
          context: `The workout they just finished:\n${just}`,
          log: trainingSummary(recent(row.id), now(), names()),
          task: NOTE_TASK,
          replyTokens: 500,
          paid: true,
          canary: guard.canary,
        });
        return send(res, 200, { note: cleanNote(answer) });
      } catch (error) {
        if (error instanceof GymPalError) throw new HttpError(error.status, error.message, error.code);
        throw error;
      }
    }

    // GymPal's one free workout (gymPalStarter.ts): once per account, from the welcome tour's answers. Free accounts get it
    // from the free models, Pro from the paid service when it's set up. It counts as one of the day's questions.
    if (method === 'POST' && path === '/api/gympal/starter') {
      const { account } = requireAccount(req);
      const pro = billing.isPro(account.id);
      if (!gymPal.onFor(pro)) throw new HttpError(503, 'GymPal isn’t available on this server yet.', 'gympal_off');
      const built = (db.prepare('select starter_workout_at from users where id = ?').get(account.id) as { starter_workout_at: string | null } | undefined)?.starter_workout_at;
      if (built) throw new HttpError(409, 'GymPal has already built your first workout.', 'starter_used');
      const tier = pro && billing.isMax(account.id) ? 'max' : pro ? 'pro' : 'free';
      const at = now().getTime();
      const limits = gymPalLimiters[tier];
      if (!limits.minute.allow(account.id, at)) throw new HttpError(429, 'Too many questions at once. Wait a minute and try again.');
      if (!limits.day.allow(account.id, at)) throw new HttpError(429, `You’ve used all ${GYMPAL_PLANS[tier].perDay} questions for today. Try again tomorrow.`, 'gympal_limit');
      // The app stopped waiting before the answer came: then it isn't their one.
      let gone = false;
      res.once('close', () => {
        if (!res.writableFinished) gone = true;
      });
      try {
        const body = (await readJson(req, 64 * 1024)) as Record<string, unknown> | null;
        const answers = readStarterAnswers(body?.answers);
        const catalogue = cleanCatalogue(body?.exercises);
        const answer = await gymPal.ask([{ role: 'user', content: starterRequest(answers) }], { task: workoutTask(catalogue), replyTokens: 900, paid: pro, canary: guard.canary });
        const workout = readWorkout(answer, catalogue);
        if (!workout || guard.checkReply(`${workout.name}\n${workout.note ?? ''}`) !== null) throw new HttpError(502, 'GymPal couldn’t build your workout this time.', 'gympal_unreadable');
        if (gone) return;
        // Theirs now, and only once (two at the same moment: the first to finish).
        const kept = db.prepare('update users set starter_workout_at = ? where id = ? and starter_workout_at is null').run(now().toISOString(), account.id);
        if (kept.changes === 0) throw new HttpError(409, 'GymPal has already built your first workout.', 'starter_used');
        return send(res, 200, { workout });
      } catch (error) {
        if (error instanceof GymPalError) throw new HttpError(error.status, error.message, error.code);
        throw error;
      }
    }

    if (method === 'POST' && path === '/api/gympal') {
      const { account } = requireAccount(req);
      const pro = billing.isPro(account.id);
      // Off for this plan, nothing is counted against anyone.
      if (!gymPal.onFor(pro)) throw new HttpError(503, 'GymPal isn’t available on this server yet.', 'gympal_off');
      const tier = pro && billing.isMax(account.id) ? 'max' : pro ? 'pro' : 'free';
      const plan = GYMPAL_PLANS[tier];
      try {
        // A conversation can be longer than most requests: as many as 60 messages, GymPal's answers among them, and the exercises.
        const body = (await readJson(req, 256 * 1024)) as Record<string, unknown> | null;
        // Only answers this server signed go back to the model; made-up ones are left out.
        const messages = cleanChat(body, plan, (content, sig) => guard.verifyReply(content, sig));
        let context = cleanContext(body);
        const useLog = body?.useLog === true;
        if (useLog && !pro) throw new HttpError(403, 'Answers based on your training are part of GymGO Pro.', 'pro_required');
        const at = now().getTime();
        const limits = gymPalLimiters[tier];
        if (!limits.minute.allow(account.id, at)) throw new HttpError(429, 'Too many questions at once. Wait a minute and try again.');
        if (!limits.day.allow(account.id, at)) {
          throw pro
            ? new HttpError(429, `You’ve used all ${plan.perDay} questions for today. Try again tomorrow.`)
            : new HttpError(429, `You’ve used all ${plan.perDay} questions for today. Pro includes ${GYMPAL_PLANS.pro.perDay} a day.`, 'gympal_limit');
        }
        // The guard, before any model is asked (counted all the same, so trying costs the day's questions).
        const verdict = screen(messages.at(-1)!.content);
        const answerWith = (reply: string, extra: Record<string, unknown> = {}) => send(res, 200, { reply, sig: guard.signReply(reply), ...extra });
        if (!verdict.ok) {
          gymPalLog(`[gympal] Turned a question down before asking (${verdict.threat}).`);
          return answerWith(refusalFor(verdict.threat), { refused: true });
        }
        if (context && !screen(context).ok) {
          gymPalLog('[gympal] Left out what a screen sent: it read like instructions.');
          context = null;
        }
        // The exercises the app offers, for building a workout: Pro, with the paid service.
        let catalogue: ReturnType<typeof cleanCatalogue> | null = null;
        if (pro && gymPal.paidOn && Array.isArray(body?.exercises)) {
          try {
            catalogue = cleanCatalogue(body.exercises);
          } catch {
            catalogue = null;
          }
        }
        // Their latest sessions, only when they've said GymPal may see them.
        const log = useLog
          ? trainingSummary(
              (db.prepare(`select ${TRAINING_COLUMNS} from training_sessions where user_id = ? order by finished_at desc limit 12`).all(account.id) as TrainingRow[]).map(
                (row) => trainingView(row) as LoggedSession,
              ),
              now(),
              new Map(own.exercises(account.id).map((exercise) => [exercise.id, exercise.name])),
            )
          : null;
        const answer = await gymPal.converse(messages, { context, log, replyTokens: plan.replyTokens, paid: pro, tools: catalogue ? PAID_TOOLS : undefined, canary: guard.canary });
        let reply = answer.text;
        let action: { type: 'workout'; workout: BuiltWorkout } | null = null;
        if (answer.paid && catalogue && answer.calls.length) {
          // It asked to build a workout: built from the app's exercises, checked, and shown as a card they tap.
          const brief = workoutBrief(answer.calls);
          if (brief) {
            try {
              const built = readWorkout(await gymPal.ask([{ role: 'user', content: brief }], { log, task: workoutTask(catalogue), replyTokens: 900, paid: true, canary: guard.canary }), catalogue);
              if (built && guard.checkReply(`${built.name}\n${built.note ?? ''}`) === null) action = { type: 'workout', workout: built };
            } catch (error) {
              if (!(error instanceof GymPalError)) throw error;
            }
          }
          reply = action ? (reply ?? 'Here’s your workout. Check it over, then save it or start it.') : 'I couldn’t build that one. Try telling me how long you have, and which muscles or kit.';
        }
        if (!reply) throw new HttpError(502, 'GymPal didn’t have an answer. Try asking another way.');
        // And after: an answer that gives away its instructions, or says a jailbreak worked, doesn't go back.
        const leak = guard.checkReply(reply);
        if (leak) {
          gymPalLog(`[gympal] Held back an answer (${leak}).`);
          return answerWith(REFUSAL, { refused: true });
        }
        return answerWith(reply, action ? { action } : {});
      } catch (error) {
        if (error instanceof GymPalError) throw new HttpError(error.status, error.message, error.code);
        throw error;
      }
    }

    // Every account, for an admin (emails and names are personal: admins only).
    if (method === 'GET' && path === '/api/admin/accounts') {
      const { user } = requireAccount(req);
      requirePermission(user, 'account.view_all');
      return send(
        res,
        200,
        accountsOverview(db, now(), (userId) => {
          return billing.planFor(userId).plan;
        }),
      );
    }

    if (method === 'GET' && path === '/api/moderation/bug-reports') {
      const { user } = requireAccount(req);
      requirePermission(user, 'moderation.view_queue');
      return send(res, 200, { emailing: bugReports.emailing, reports: bugReports.latest() });
    }

    // Price and visit reports show at once, unmoderated, so moderators can
    // look over the latest and take out any that are wrong or abusive.
    if (method === 'GET' && path === '/api/moderation/member-reports') {
      const { user } = requireAccount(req);
      requirePermission(user, 'moderation.view_queue');
      const rows = db
        .prepare(
          `select 'price' as kind, price_reports.gym_id, price_reports.user_id, users.display_name,
                  price_reports.amount_minor, price_reports.currency, null as outcome, price_reports.paid_on as on_date, price_reports.reported_at
           from price_reports join users on users.id = price_reports.user_id
           union all
           select 'access', access_reports.gym_id, access_reports.user_id, users.display_name,
                  null, null, access_reports.outcome, access_reports.visited_on, access_reports.reported_at
           from access_reports join users on users.id = access_reports.user_id
           union all
           select 'status', status_reports.gym_id, status_reports.user_id, users.display_name,
                  null, null, status_reports.status, status_reports.seen_on, status_reports.reported_at
           from status_reports join users on users.id = status_reports.user_id
           order by reported_at desc limit 50`,
        )
        .all() as Array<{
        kind: 'price' | 'access' | 'status';
        gym_id: string;
        user_id: string;
        display_name: string;
        amount_minor: number | null;
        currency: string | null;
        outcome: string | null;
        on_date: string;
        reported_at: string;
      }>;
      return send(res, 200, {
        reports: rows.map((row) => ({
          kind: row.kind,
          gymId: row.gym_id,
          userId: row.user_id,
          author: row.display_name,
          amountMinor: row.amount_minor,
          currency: row.currency,
          outcome: row.outcome,
          on: row.on_date,
          reportedAt: row.reported_at,
        })),
      });
    }

    if (method === 'DELETE' && parts[0] === 'api' && parts[1] === 'moderation' && parts[2] === 'member-reports' && parts.length === 6) {
      const { user } = requireAccount(req);
      requirePermission(user, 'correction.moderate');
      const table = { price: 'price_reports', access: 'access_reports', status: 'status_reports' }[parts[3] ?? ''] ?? null;
      if (!table) throw new HttpError(400, 'Say which kind of report: price, access or status.');
      const result = db
        .prepare(`delete from ${table} where gym_id = ? and user_id = ?`)
        .run(decodeURIComponent(parts[4]!), decodeURIComponent(parts[5]!));
      if (result.changes === 0) throw new HttpError(404, 'No report like that.');
      return send(res, 204);
    }

    if (method === 'GET' && path === '/api/moderation/photos') {
      const { user } = requireAccount(req);
      requirePermission(user, 'moderation.view_queue');
      const rows = db
        .prepare(
          `select photos.id, photos.gym_id, photos.type, photos.created_at, users.display_name
           from photos join users on users.id = photos.user_id
           where photos.status = 'pending' order by photos.created_at limit 20`,
        )
        .all() as Array<{ id: string; gym_id: string; type: PhotoType; created_at: string; display_name: string }>;
      return send(res, 200, {
        // Waiting photos aren't public, so the moderator gets them inline.
        photos: rows.map((row) => {
          const bytes = photos.read(row.id, row.type);
          return {
            id: row.id,
            gymId: row.gym_id,
            credit: row.display_name,
            createdAt: row.created_at,
            dataUrl: bytes ? `data:image/${row.type};base64,${bytes.toString('base64')}` : null,
          };
        }),
      });
    }

    if (method === 'POST' && parts[0] === 'api' && parts[1] === 'moderation' && parts[2] === 'photos' && parts.length === 4) {
      const { user } = requireAccount(req);
      requirePermission(user, 'review.moderate');
      const body = (await readJson(req)) as Record<string, unknown>;
      const decision = body.decision;
      if (decision !== 'publish' && decision !== 'reject') throw new HttpError(400, 'Choose publish or reject.');
      const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 300) : null;
      if (decision === 'reject' && !reason) throw new HttpError(400, 'Give a reason when rejecting.');
      const photoId = decodeURIComponent(parts[3]!);
      const pending = db.prepare(`select type from photos where id = ? and status = 'pending'`).get(photoId) as { type: PhotoType } | undefined;
      if (!pending) throw new HttpError(404, 'No pending photo with that id.');
      db.prepare(`update photos set status = ?, moderation_reason = ?, moderated_at = ?, moderated_by = ? where id = ?`).run(
        decision === 'publish' ? 'published' : 'rejected',
        reason,
        now().toISOString(),
        user.id,
        photoId,
      );
      // A rejected photo is never shown, so its file isn't kept. The record
      // stays, with the reason, so the uploader can see what happened.
      if (decision === 'reject') photos.remove(photoId, pending.type);
      return send(res, 204);
    }

    throw new HttpError(404, 'Not found.');
  }

  return async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    // Safe defaults for every answer; the HTML pages set their own CSP.
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    if (hsts) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    const origin = req.headers.origin;
    if (origin && isAllowedOrigin(origin, options.allowedOrigins)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader('Access-Control-Max-Age', '600');
    }
    if (req.method === 'OPTIONS') return send(res, 204);
    // The web app itself, where this server is all there is (online from one computer).
    if (options.webDir && serveWeb(options.webDir, req, res, hsts)) return;

    try {
      await route(req, res);
    } catch (error) {
      if (error instanceof HttpError || error instanceof BillingError || error instanceof PayPalError) {
        const detail = error instanceof HttpError ? error.detail : undefined;
        return send(res, error.status, { error: error.message, ...(error.code ? { code: error.code } : {}), ...detail });
      }
      if (error instanceof AuthInputError) {
        const code = error instanceof TooYoungError || error instanceof TermsNeededError ? error.code : undefined;
        return send(res, error.status, { error: error.message, ...(code ? { code } : {}) });
      }
      console.error(error);
      send(res, 500, { error: 'Something went wrong on the server.' });
    }
  };
}
