import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { DEFAULT_DAILY_LIMIT } from './appleMaps';
import { networkInterfaces } from 'node:os';
import { createApp } from './app';
import { createStripe } from './billing';
import { createPayPal } from './paypal';
import {
  ALLOWED_ORIGINS,
  ATTRIBUTION,
  DB_PATH,
  GEOCODER_URL,
  GOOGLE_PLACES_API_KEY,
  GYM_RECORDS,
  GYM_UPDATES_FILE,
  GYM_WATCH,
  HOST,
  OVERPASS_URLS,
  PHOTO_DIR,
  PORT,
  PUBLIC_URL,
  SITE_ICONS,
  STRIPE_PAYMENT_METHOD_CONFIGURATION,
  STRIPE_PUBLISHABLE_KEY,
  PAYPAL_CLIENT_ID,
  PAYPAL_CLIENT_SECRET,
  PAYPAL_MODE,
  PAYPAL_WEBHOOK_ID,
  STRIPE_SECRET_KEY,
  STRIPE_WEBHOOK_SECRET,
  DEV_PRO_ACCOUNT,
  APPLE_SIGN_IN_IDS,
  GOOGLE_SIGN_IN,
  BUG_REPORT_TO,
  COPYRIGHT_AGENT,
  LEGAL_OPERATOR,
  TRUST_PROXY,
  BACKUP_DIR,
  MAIL_FROM,
  SMTP_URL,
  OPENROUTER_API_KEY,
  GROQ_API_KEY,
  GYMPAL_PAID_API_KEY,
  GYMPAL_PAID_URL,
  GYMPAL_PAID_MODEL,
  GYMPAL_PAID_NAME,
  GYMPAL_GROQ_MODELS,
  LEFTOVER_GITHUB_MODELS_TOKEN,
  SERPAPI_API_KEY,
  SERPAPI_DAILY_LIMIT,
  WEATHER,
  GYMPAL_MODELS,
  WEB_DIR,
} from './config';
import { senderFor, smtpMailer } from './mail';
import { scheduleBackups } from './backup';
import { openDb, seedGyms } from './db';
import { devAccountRefusal, ensureDevProAccount, retireDevProAccount } from './devAccount';
import { DEFAULT_GROQ_MODELS, DEFAULT_MODELS, DEFAULT_PAID_MODEL, DEFAULT_PAID_NAME, freeModels } from './gymPal';

const db = openDb(DB_PATH);
seedGyms(db, GYM_RECORDS);

// A ready-made Pro account for trying GymGO on this computer; never on a hosted one.
// Its password is published, so on a server that may be public (a public
// address, or live Stripe keys) one made here earlier is switched off too.
let devAccountLine: string | null = null;
let devAccountMade = false;
const devRefusal = devAccountRefusal({ publicUrl: PUBLIC_URL, stripeKey: STRIPE_SECRET_KEY });
if (devRefusal) {
  if (retireDevProAccount(db)) devAccountLine = `[server] Dev Pro account: switched off and signed out, because ${devRefusal}.`;
  else if (DEV_PRO_ACCOUNT) devAccountLine = `[server] Dev Pro account: not made, because ${devRefusal}.`;
} else if (DEV_PRO_ACCOUNT) {
  const dev = ensureDevProAccount(db);
  devAccountMade = true;
  devAccountLine = `[server] Dev Pro account (this computer only): sign in as ${dev.email} with password ${dev.password}`;
}

// Bug reports are emailed through the owner's own SMTP account, when there is one.
const mailFrom = SMTP_URL ? senderFor(SMTP_URL, MAIL_FROM) : null;
const bugMail = SMTP_URL && mailFrom ? smtpMailer(SMTP_URL, mailFrom) : null;

const server = createServer(
  createApp({
    db,
    attribution: ATTRIBUTION,
    // The hosted web app, at the server's own address, may call it and be returned to from Stripe.
    allowedOrigins: [...ALLOWED_ORIGINS, ...(PUBLIC_URL ? [new URL(PUBLIC_URL).origin] : [])],
    photoDir: PHOTO_DIR,
    googleKey: GOOGLE_PLACES_API_KEY,
    billing: {
      stripe: STRIPE_SECRET_KEY ? createStripe(STRIPE_SECRET_KEY) : null,
      webhookSecret: STRIPE_WEBHOOK_SECRET,
      paymentMethodConfiguration: STRIPE_PAYMENT_METHOD_CONFIGURATION,
      publishableKey: walletKey(STRIPE_PUBLISHABLE_KEY, STRIPE_SECRET_KEY).key,
    },
    paypal: {
      api: PAYPAL_CLIENT_ID && PAYPAL_CLIENT_SECRET ? createPayPal({ clientId: PAYPAL_CLIENT_ID, secret: PAYPAL_CLIENT_SECRET, mode: PAYPAL_MODE }) : null,
      webhookId: PAYPAL_WEBHOOK_ID,
    },
    publicUrl: PUBLIC_URL,
    area: { endpoints: OVERPASS_URLS },
    watch: GYM_WATCH ? { records: GYM_RECORDS, begin: gymUpdates() } : undefined,
    places: { endpoint: GEOCODER_URL },
    siteIcons: { enabled: SITE_ICONS },
    signIn: { google: GOOGLE_SIGN_IN, apple: APPLE_SIGN_IN_IDS },
    bugReports: { send: bugMail, to: BUG_REPORT_TO, retryEveryMs: 15 * 60_000 },
    legal: { copyrightAgent: COPYRIGHT_AGENT, operator: LEGAL_OPERATOR },
    gymPal: {
      key: OPENROUTER_API_KEY,
      models: GYMPAL_MODELS,
      checkModels: true,
      groq: { key: GROQ_API_KEY, models: GYMPAL_GROQ_MODELS },
      paid: { key: GYMPAL_PAID_API_KEY, url: GYMPAL_PAID_URL, model: GYMPAL_PAID_MODEL, name: GYMPAL_PAID_NAME },
    },
    appleMaps: { key: SERPAPI_API_KEY, perDay: SERPAPI_DAILY_LIMIT },
    weather: { on: WEATHER, log: (line) => console.log(line) },
    webDir: WEB_DIR,
    devAccount: devAccountMade,
    trustProxy: TRUST_PROXY,
    // Password reset links go out through the same email account as bug reports.
    mail: bugMail,
  }),
);
// A caller has 30 seconds to send its headers and two minutes for the whole
// request (a photo on a slow connection), so slow, half-sent requests can't
// tie the server up.
server.headersTimeout = 30_000;
if (BACKUP_DIR) scheduleBackups(db, BACKUP_DIR);
server.requestTimeout = 120_000;

/** Whether PayPal is on, and with real money or PayPal's sandbox; never the keys. */
/** What's new on the map as of the code's own copy, if there is one. */
function gymUpdates(): unknown {
  try {
    return JSON.parse(readFileSync(GYM_UPDATES_FILE, 'utf8')) as unknown;
  } catch {
    return null;
  }
}

function paypalMode(): string {
  if (!PAYPAL_CLIENT_ID || !PAYPAL_CLIENT_SECRET) return 'off (no PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET set; see docs/PAYMENTS.md)';
  const webhooks = PAYPAL_WEBHOOK_ID ? 'webhooks on (/api/billing/paypal/webhook)' : 'webhooks off: changes made at PayPal show up when the app re-checks';
  const mode = PAYPAL_MODE === 'live' ? 'on, LIVE mode: real money' : 'on, sandbox (no real money)';
  // The legal pages name Stripe as the one payment company: PayPal must be named there before people pay with it.
  return `${mode}; ${webhooks}. Before taking payments, name PayPal in the Privacy Policy and Terms (docs/PAYMENTS.md).`;
}

/** Which kind of Stripe key, never the key itself. */
function stripeMode(key: string | null): string {
  if (!key) return 'off (no STRIPE_SECRET_KEY set; Pro shows as not on sale; see README)';
  const live = /^(sk|rk)_live_/.test(key);
  return live ? 'on, LIVE mode: real cards are charged' : 'on, test mode (no real money)';
}

/**
 * The publishable key, when it can open the wallet buttons: shaped like one,
 * and the same mode (test or live) as the secret key, or Stripe.js would
 * refuse every checkout. Says which, never the key.
 */
function walletKey(publishable: string | null, secret: string | null): { key: string | null; line: string } {
  if (!publishable) return { key: null, line: 'off (no STRIPE_PUBLISHABLE_KEY set; Apple Pay and Google Pay are on Stripe’s page only)' };
  if (!secret) return { key: null, line: 'off (no STRIPE_SECRET_KEY set)' };
  const mode = /^pk_(test|live)_[A-Za-z0-9]+$/.exec(publishable)?.[1];
  if (!mode) return { key: null, line: 'off: STRIPE_PUBLISHABLE_KEY isn’t a publishable key (pk_test_… or pk_live_…)' };
  const secretLive = /^(sk|rk)_live_/.test(secret);
  if ((mode === 'live') !== secretLive) {
    return { key: null, line: `off: STRIPE_PUBLISHABLE_KEY is a ${mode} key but STRIPE_SECRET_KEY is a ${secretLive ? 'live' : 'test'} one; use the pair from the same mode` };
  }
  // Stripe.js (and Google Pay's button) then load on the Pro page: the Privacy Policy must say so before real payments.
  return {
    key: publishable,
    line: `on (${mode} mode); they show only on a domain registered in Stripe. Before taking real payments this way, add the Privacy Policy's wording (docs/PAYMENTS.md).`,
  };
}

server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`[server] Port ${PORT} is already in use. Is GymGO already running?`);
  } else {
    console.error('[server]', error);
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const lan = Object.values(networkInterfaces())
    .flat()
    .filter((net) => net && net.family === 'IPv4' && !net.internal)
    .map((net) => `http://${net!.address}:${PORT}`);
  console.log(`[server] GymGO API on http://localhost:${PORT} (database: ${DB_PATH})`);
  if (lan.length > 0) console.log(`[server] Phones on your Wi-Fi reach it at ${lan.join(' or ')}`);
  console.log(`[server] GymGO Pro payments (Stripe): ${stripeMode(STRIPE_SECRET_KEY)}`);
  console.log(`[server] GymGO Pro payments (PayPal): ${paypalMode()}`);
  if (STRIPE_SECRET_KEY) console.log(`[server] Apple Pay and Google Pay buttons: ${walletKey(STRIPE_PUBLISHABLE_KEY, STRIPE_SECRET_KEY).line}`);
  if (devAccountLine) console.log(devAccountLine);
  if (WEB_DIR) console.log(`[server] Serving the web app from ${WEB_DIR} at ${PUBLIC_URL ?? `http://localhost:${PORT}`}`);
  if (STRIPE_SECRET_KEY) {
    console.log(
      STRIPE_WEBHOOK_SECRET
        ? '[server] Stripe webhooks: on (/api/billing/webhook)'
        : '[server] Stripe webhooks: off. Pro still turns on after checkout; changes made in Stripe show up when the app re-checks.',
    );
  }
  const googleIds = Object.entries(GOOGLE_SIGN_IN).filter(([, id]) => id).map(([platform]) => platform);
  console.log(
    googleIds.length
      ? `[server] Sign in with Google: on (${googleIds.join(', ')})`
      : '[server] Sign in with Google: off (no GYMGO_GOOGLE_CLIENT_ID_* set; see README)',
  );
  console.log(
    APPLE_SIGN_IN_IDS.length
      ? `[server] Sign in with Apple: on (${APPLE_SIGN_IN_IDS.join(', ')})`
      : '[server] Sign in with Apple: off (no GYMGO_APPLE_CLIENT_IDS set; see README)',
  );
  console.log(
    bugMail
      ? `[server] Bug reports: kept here and emailed to ${BUG_REPORT_TO.join(', ')}`
      : SMTP_URL
        ? '[server] Bug reports: kept here only. GYMGO_SMTP_URL has no email address to send from; set GYMGO_MAIL_FROM (see README)'
        : '[server] Bug reports: kept here only (no GYMGO_SMTP_URL set, so nothing is emailed; see README)',
  );
  console.log(
    bugMail && PUBLIC_URL
      ? '[server] Forgot password: on (reset links are emailed)'
      : `[server] Forgot password: off (needs ${[bugMail ? null : 'GYMGO_SMTP_URL', PUBLIC_URL ? null : 'GYMGO_PUBLIC_URL'].filter(Boolean).join(' and ')}; see README)`,
  );
  console.log(GYM_WATCH ? '[server] Gyms: kept up to date with OpenStreetMap, each city every three days' : '[server] Gyms: not kept up to date by themselves (GYMGO_GYM_WATCH=off)');
  console.log(BACKUP_DIR ? `[server] Backups: a copy of the database every day in ${BACKUP_DIR}, kept 14 days` : '[server] Backups: off (no GYMGO_BACKUP_DIR set)');
  if (TRUST_PROXY) console.log('[server] Behind a proxy: rate limits use the address in X-Forwarded-For (GYMGO_TRUST_PROXY=on)');
  console.log(
    LEGAL_OPERATOR.email
      ? `[server] Legal pages: /terms, /privacy, /refunds, /community (run by ${LEGAL_OPERATOR.name}, contact ${LEGAL_OPERATOR.email})`
      : PUBLIC_URL
        ? '[server] Legal pages: /terms, /privacy, /refunds, /community. Set GYMGO_CONTACT_EMAIL (and GYMGO_LEGAL_NAME) before GymGO is public; see README'
        : '[server] Legal pages: /terms, /privacy, /refunds, /community (no GYMGO_CONTACT_EMAIL set; they point to Report a bug)',
  );
  // Which models, never the keys; and any OpenRouter ones that aren't free, which are never asked.
  const chat = freeModels(GYMPAL_MODELS.length ? GYMPAL_MODELS : DEFAULT_MODELS);
  const openRouterModels = (chat.models.length ? chat.models : DEFAULT_MODELS).join(', ');
  const groqModels = (GYMPAL_GROQ_MODELS.length ? GYMPAL_GROQ_MODELS : DEFAULT_GROQ_MODELS).join(', ');
  const freeLine = OPENROUTER_API_KEY
    ? `OpenRouter's free models (${openRouterModels})${GROQ_API_KEY ? `, then Groq's free plan (${groqModels})` : ''}`
    : GROQ_API_KEY
      ? `Groq's free plan (${groqModels})`
      : null;
  console.log(`[server] GymPal, Free: ${freeLine ? `on, ${freeLine}` : 'off (no OPENROUTER_API_KEY or GROQ_API_KEY set; see README)'}`);
  // Which paid model, never the key.
  console.log(
    GYMPAL_PAID_API_KEY
      ? `[server] GymPal, Pro: ${GYMPAL_PAID_NAME ?? DEFAULT_PAID_NAME} (${GYMPAL_PAID_MODEL ?? DEFAULT_PAID_MODEL}), with workout building; it bills your account per question`
      : `[server] GymPal, Pro: ${freeLine ? 'the free models, without workout building' : 'off'} (no GYMPAL_PAID_API_KEY set; see README)`,
  );
  if (LEFTOVER_GITHUB_MODELS_TOKEN) {
    console.log('[server] GymPal: GITHUB_MODELS_TOKEN does nothing. GitHub retired GitHub Models on 30 July 2026. Delete that line from apps/server/.env.local and revoke the token on github.com (Settings > Developer settings > Personal access tokens).');
  }
  if (chat.ignored.length) console.log(`[server] GymPal: left out ${chat.ignored.join(', ')}, as they aren't free (only ids ending :free are used)`);
  console.log(
    GOOGLE_PLACES_API_KEY
      ? '[server] Google Maps details: on (using your GOOGLE_PLACES_API_KEY; Google may bill your account)'
      : '[server] Google Maps details: off (no GOOGLE_PLACES_API_KEY set; see README)',
  );
  // Whether, and how many a day; never the key.
  console.log(
    SERPAPI_API_KEY
      ? `[server] Apple Maps listings: on, through your SerpApi plan, at most ${SERPAPI_DAILY_LIMIT ?? DEFAULT_DAILY_LIMIT} searches a day`
      : '[server] Apple Maps listings: off (no SERPAPI_API_KEY set; see README)',
  );
  console.log(WEATHER ? '[server] Weather: on, from MET Norway (api.met.no), by map square' : '[server] Weather: off (GYMGO_WEATHER=off)');
});

const stop = () => {
  server.close();
  db.close();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
