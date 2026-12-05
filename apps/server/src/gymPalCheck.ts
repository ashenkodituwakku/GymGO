/**
 * Ask GymPal one short question, to see that it answers on this machine:
 *   pnpm --filter @gymgo/server gympal:check
 *
 * Uses the same settings as the server (apps/server/.env.local): the
 * OpenRouter and Groq keys and model lists for Free, and the paid service
 * for Pro and Max. Asks each that's set up once, says which model answered,
 * or why none did. Never prints a key. The free question uses one of the
 * day's free questions; the paid one costs a fraction of a cent.
 */
import { GROQ_API_KEY, GYMPAL_GROQ_MODELS, GYMPAL_MODELS, LEFTOVER_GITHUB_MODELS_TOKEN, OPENROUTER_API_KEY, GYMPAL_PAID_API_KEY, GYMPAL_PAID_MODEL, GYMPAL_PAID_NAME, GYMPAL_PAID_URL } from './config';
import { GYMPAL_PLANS, GymPal, GymPalError } from './gymPal';

if (LEFTOVER_GITHUB_MODELS_TOKEN) {
  console.log('GITHUB_MODELS_TOKEN does nothing: GitHub retired GitHub Models on 30 July 2026. Delete that line from apps/server/.env.local and revoke the token on github.com.\n');
}
const gymPal = new GymPal({
  key: OPENROUTER_API_KEY,
  models: GYMPAL_MODELS,
  checkModels: true,
  groq: { key: GROQ_API_KEY, models: GYMPAL_GROQ_MODELS },
  paid: { key: GYMPAL_PAID_API_KEY, url: GYMPAL_PAID_URL, model: GYMPAL_PAID_MODEL, name: GYMPAL_PAID_NAME },
  log: (line) => console.log(line),
});
if (!gymPal.on) {
  console.error('GymPal is off: set OPENROUTER_API_KEY (openrouter.ai, free) or GROQ_API_KEY (console.groq.com, free) for Free accounts, and GYMPAL_PAID_API_KEY for Pro and Max, in apps/server/.env.local first; see README, "GymPal".');
  process.exit(1);
}
let failed = false;
for (const paid of [false, true]) {
  if (paid ? !gymPal.paidOn : !gymPal.freeOn) continue;
  console.log(`Asking GymPal as ${paid ? 'Pro' : 'Free'} through ${gymPal.serviceFor(paid)}…`);
  try {
    const reply = await gymPal.ask([{ role: 'user', content: 'In one short sentence, what can you help me with in GymGO?' }], { replyTokens: GYMPAL_PLANS.free.replyTokens, paid });
    console.log(`Answered by ${gymPal.answeredBy}:\n\n${reply}\n`);
  } catch (error) {
    failed = true;
    const reason = error instanceof GymPalError ? error.message : String(error);
    console.error(`GymPal didn't answer: ${reason}\n(Any reason from the AI service is in the lines above.)\n`);
  }
}
if (failed) process.exit(1);
console.log('GymPal works.');
