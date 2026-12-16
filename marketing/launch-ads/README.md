# GymGO launch ads

Five vertical ads (1080 × 1920, 30 fps, with sound) for TikTok, Reels and
Shorts, made for GymGO's public release. They show the app and end on the
same call to action: **GymGO is live now · app.gymgo.site · Free account ·
works in any browser.**

| Ad | Hook (first 2 s) | Says | Length |
|---|---|---|---|
| `WalkIn` | "POV: new city, need a gym today 😩" | Filters for your visit time and budget; most gyms never say if you can walk in; real prices with their source; when nothing's published, what to ask | 19 s |
| `Build` | "Walked into the gym with no plan? 🤔" | Tap the muscles, GymGO builds the workout, sets, reps and rest for each move, tick a set and the rest timer starts, every workout saved | 19 s |
| `Collect` | "Gym check-ins, but collectible 👀" | Tap I'm here, GymGO checks you're there, a new card, every visit rolls again, the Legendary foil, badges and sets | 19 s |
| `Launch` | "GymGO is finally here 🚨" | A one-second-a-feature montage: gyms, prices, what to ask, workouts, sets, streak, collection | 13 s |
| `Notes` | "POV: your workout log is Notes 😩" | With a voiceover, in dark mode: tap the muscles, the whole workout in one tap, last time's numbers, beat them and the set turns gold, the rest timer starts itself, every session saved, the streak, share it as a picture, no download, add it to the Home Screen and it opens like an app, the same log on a laptop | 37 s |
| `NotesNoVoice` | the same | `Notes` with music and sounds only, for a voiceover of your own | 37 s |

### Notes ("Retire the Notes app")

Made from a scene-by-scene script (hook 0–3 s, demo to 22 s, "no download"
to 30 s, call to action to 37 s), cut every two beats. What's different:

- **A voiceover**, a line per scene (`voice/Notes.json`), spoken by
  [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (an open text-to-speech
  model, Apache 2.0, run on this machine by `voice.py`). The music sits
  about 10 LU under it, as a voiceover ad's would. The voice is synthetic: tick TikTok's
  "AI-generated content" label when posting it, or record your own over
  `NotesNoVoice` (each line starts on its scene, so the timings in
  `voice/Notes.json` are the cue sheet).
- **Dark mode**, a free setting, shot by `capture.cjs --only=notes`.
- **A few drawn things**, in `src/Drawn.tsx`, plain enough that nobody takes
  them for a real app's screen: the hook's note (a gym log kept in a notes
  app, in no real notes app's design), a browser's address bar over pages of
  the app shot that much shorter, a Home Screen of blank tiles where GymGO's
  icon lands, and a laptop around a real desktop screenshot. No phone maker's
  or browser's interface is imitated (no share sheet is drawn).
- **The record is real to the app.** The sample training ends on 60 kg × 8 on
  the incline bench (`seed.mjs`); the capture types 62.5 kg × 8, and the set
  turning gold, the record sound, "1 new record" and the shared picture are
  the app's own response. The laptop shows that same workout, opened in a
  desktop browser signed in to the same account: logging and records are free
  ("Always free" in the app's Pro page), so "Free to log. Every device." holds
  for a free account. Nothing Pro is tapped.
- **The end card's line** is the ad's own: "Retire the Notes app. Log your
  next set, free."

## How they're made

The TikTok grammar, applied to the app's real screens:

- **A hook in the first frame.** A white sticker caption, already on screen
  at frame 0 (the frame TikTok shows before anyone taps).
- **One idea a scene, captions word by word.** Plain words pop in two frames
  apart; the one phrase that matters sits on lime. At most two lines, inside
  TikTok's safe area (clear of the tabs at the top, the buttons down the right
  and the caption along the bottom).
- **Cut on the beat.** An original 120 BPM track (`music.py`): the hook plays
  over a muffled intro with a riser, the beat drops (with a flash and a hit)
  on the first real screen, every scene change lands on a beat with a punch-in
  and a whoosh, and the music stops for one beat before the end card's hit.
- **The app's own sounds where the app plays them:** the check-in's scan, the
  "you're here" chime, the card's reveal in its rarity's sound, its gem's
  signature, the Legendary and foil sounds. GymGO made these with its own
  script (README, "Sounds"), so they're free to use.
- **Sound mixed for the platform:** brought to -14 LUFS with peaks under
  -1.5 dB, so TikTok doesn't turn it down or squash it.
- **An end card that holds still** for about three seconds, so a pause or a
  screenshot lands on the address.

## The rules these follow

The same as GymGO's other videos (`marketing/shorts`):

- **Footage only from the real app**, from a **free** account (not Pro and not
  the dev account), so nothing shown is behind a paywall the ad doesn't
  mention. Callouts are crops of the same screenshots, enlarged; nothing is
  redrawn. Taps are drawn where `capture.cjs` really tapped.
- **No chain's brand on screen.** The gyms opened are independents, and the
  map is framed so the chain at the top of its list near Fitzroy stays below
  the canvas. (Independents' own website icons do show on their cards, as in
  the app.)
- **Only what the app says.** Every search near Fitzroy says "none a sure
  thing at 3 pm", so no ad claims a gym is "good to go"; the price is shown
  with the source and date the app gives it. "Free account" is the sign-up
  screen's own wording; "Find a gym that fits your workout, budget and visit
  time" is the app's own description.
- **The training and the collection are sample data** in a local test account
  named "Alex" (`seed.mjs`), not a real person's. The cards' seeds were picked
  so the collection shows each rarity (one Legendary foil); a real collection
  rolls its own, and the ads don't claim odds. The check-in and its new card
  were real: checked in at the gym's own map position, the card rolled by the
  app.

## Making them again

The videos, screenshots and sound files aren't committed (`out/`,
`public/shots/` and `public/audio/` are ignored); these steps make them.

1. Run the app and its server locally (`pnpm app`), and make a free test
   account on that local server (not on app.gymgo.site), for example:

   ```bash
   curl -s -X POST http://localhost:8081/_gymgo/api/auth/signup -H 'content-type: application/json' -d '{"email":"alex@gymgo.test","password":"<any>","displayName":"Alex","birthMonth":"1996-04","acceptTerms":true}'
   ```

   The `token` in the answer is the session token below.

2. Give it sample training and a collection. `--fresh` deletes what the
   account logged before, so the eight weeks end this week (the streak and
   "Last time" are current): use it before shooting the Notes ad.

   ```bash
   cd apps/server
   GYMGO_TOKEN=<token> node --import tsx ../../marketing/launch-ads/seed.mjs --fresh
   ```

3. Capture the footage. It logs two workouts (one with a new record, so run
   step 2 again before shooting the Notes ad a second time) and collects one
   gym (the first of `CHECK_IN` in `capture.cjs` that isn't collected yet).

   ```bash
   cd marketing/launch-ads
   npm ci
   GYMGO_TOKEN=<token> node capture.cjs
   ```

   `--only=walkin,build,collect,montage,notes` reshoots just those parts.

4. For the Notes ad, make its voiceover (Kokoro's two model files,
   `kokoro-v1.0.onnx` and `voices-v1.0.bin`, are in the kokoro-onnx project's
   `model-files-v1.0` release on GitHub):

   ```bash
   pip install kokoro-onnx soundfile
   python3 voice.py Notes --models <folder with the two model files>
   ```

   It prints each line's start, length and spare time; a line that won't fit
   before the next is spoken faster (up to 1.3×), then refused.

5. Render. Stills and a contact sheet per ad come first, in `out/`; look at
   them before the MP4s. The music is made on the first render (`music.py`,
   numpy only).

   ```bash
   node render.mjs --stills-only       # out/stills, out/<id>-sheet.png
   node render.mjs                     # out/<id>.mp4, checked as 1080x1920 at 30 fps
   npx remotion studio src/index.ts    # to scrub through them
   ```

   Set `REMOTION_BROWSER` to a Chrome Headless Shell already on the machine
   to skip Remotion's own download.

The scenes, captions, timings, camera and callouts are all data in
`src/ads.ts`; `src/Root.tsx` holds every script to the caption rules (a hook
first, one or two lines a scene, a scene at least two beats).

## When posting

- **Caption ideas:** "GymGO is live 🎉 find a gym that fits your workout,
  budget and visit time. Free at app.gymgo.site", with #gym #gymtok
  #fitness #travelworkout.
- **Sound:** the track is original, so it's safe for ads. To ride a trending
  sound instead, lower the video's own sound in TikTok's editor and add one
  from TikTok's Commercial Music Library (a Business account can only use
  that library).
- **Text:** the captions are burned in, so skip TikTok's auto-captions or
  they'll double up.

## Tools considered

From [awesome-claude-video-skills](https://github.com/zhuyansen/awesome-claude-video-skills),
the ones closest to this job: `remotion-dev/skills` (build your own look in
Remotion), `heygen-com/hyperframes` (HTML + GSAP to MP4), `hamen/app-promo-reel`
(beat-synced 9:16 app promos), `leosssvip-dot/remotion-ad-video-skill` (an ad
from a URL) and `vincentsch/explainroo` (the fastest in that list's own test).
These ads stay on Remotion, which GymGO's shorts and the iart.ai skills in
`.claude/skills` already use, so there's one video toolchain in the repo; the
techniques above (beat-locked cuts, word-by-word captions, a hook frame) are
the ones those skills describe.

## Licences

Remotion is free for individuals, for-profit companies of up to three
employees and non-profits; a bigger company needs a Remotion Company License
(`node_modules/remotion/LICENSE.md`). Inter (`public/fonts`) is under the
SIL Open Font License 1.1 (`public/fonts/OFL.txt`). The music and effects are
made from scratch by `music.py`. The Notes ad's voice is Kokoro-82M
(Apache 2.0), through kokoro-onnx (MIT). See `CREDITS.md`.
