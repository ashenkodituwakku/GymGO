# GymGO story ads

Two vertical storytime skits (1080 × 1920, 30 fps, with sound) for TikTok,
Reels and Shorts. Each is a made-up story told in a blocky 3D world: a
narrator in the second person, a loop that escalates until it's absurd, a
freeze on the real problem, then GymGO solving it on its real screens, and a
twist where the loop starts again. Both end on **GymGO · app.gymgo.site · Free
account · works in any browser.**

| Ad | Hook | The story | GymGO's part | Length |
|---|---|---|---|---|
| `OneMoreSet` | "POV: you said 'last set'" | Your last set never ends: the guy waiting for the bench grows a grey beard, the cleaner mops round you twice, the gym closes, the owner comes back in his pyjamas, you're on the news, your mum calls, the bench bends, the plates file a complaint, the barbell hires a lawyer, scientists ask how many sets you've done. You lost count at "one more". | Tap the muscles and it builds the workout (sets, reps, rest); tick a set and the rest timer starts; four sets, done. Next week, "last time 60 kg", you lift 62.5 and it turns gold. Then: "One more set." "Oh no." | 85 s |
| `HowMuch` | "POV: you asked a gym 'how much is it?'" | No gym will tell you the price: a tour of the sauna, the smoothie bar and a room that's just vibes, the manager gets the regional manager, who arrives by helicopter and asks about your fitness journey in a tiny room. You go out the window. Members only. Guests on Tuesdays after nine when the moon is full. 14 gyms, zero reps, 30,000 steps: technically cardio. | Gyms near you that fit your time and budget, real prices with where they came from, what's known about walking in and exactly what to ask. Perfect gym, five minutes away, open now. "I'll start Monday." It was Thursday. | 73 s |

## What's made up, and what isn't

- **The stories are fiction**, played for laughs, and look like it: blocky
  characters, a made-up gym ("Pump House"), made-up gyms in the second skit
  ("Swole Mates", "The Iron Vault", "Moonlift"), a made-up news channel. No
  real person, gym or brand is in them, and no character is anyone real.
- **GymGO's screens are real**: the same screenshots as the launch ads, taken
  from a free local test account with sample training (`../launch-ads`,
  `capture.cjs` and `seed.mjs`). What the narrator says the app does, it does,
  on a free account: building a workout from the muscles you tap, the rest
  timer starting when you tick a set, "Last time" and the gold set when you
  beat it, prices shown with their source, what's known about walking in and
  what to ask. The map is framed so the chain at the top of its list stays
  off screen, and the price page so the gym's address does.
- **The voices are synthetic** (Kokoro, below). Tick TikTok's
  "AI-generated content" label when posting.

## How they're made

- **The voices first.** `stories/<id>.json` is the script: shots in order,
  each with its lines and who says them. `voice.py` speaks every line in its
  character's voice with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M)
  (run on this machine), records when every word is said, lays the lines end
  to end into `public/audio/<id>/voice.wav`, and writes the timeline the video
  is cut to (`src/timelines/<id>.json`: each shot's frames, each line's and
  each word's).
- **A scene per shot** (`src/stories/<id>.tsx`): a 3D world made of rounded
  boxes (`src/three`: the characters, posed by joint angles, with painted
  faces whose mouths move on their words; the gym, a street, a sauna, a
  newsroom, a helicopter…), a camera, and any 2D layer over it (the phone, a
  news banner, a stamp, counters). Every joke lands on its word: a scene asks
  for "line 1, word 4" and gets that word's frame.
- **The engine** (`src/Story.tsx`) draws one WebGL canvas through
  `@remotion/three`, cuts between scenes with a small punch-in, and puts
  word-by-word captions (the word being said in colour, a name tag on whoever
  is talking), the hook, emoji pops and every sound on the timeline.
- **Music and sounds made from scratch** (`music.py`, numpy only): a bouncy
  storytime bed that stops dead on a record scratch at "the real problem", a
  brighter beat for GymGO's part, a "dun dun DUNNN" and a sad trombone for the
  twists, and the effects (a clunk as the lights go off, a creaking bench, a
  phone ringing, a helicopter, glass breaking, a buzzer). Mixed to -14 LUFS.

## Making them again

The videos, screenshots and sound files aren't committed (`out/`,
`public/shots/` and `public/audio/` are ignored); these steps make them.

1. The screenshots: shoot the launch ads' footage (`../launch-ads/README.md`,
   steps 1 to 3), then copy the ones these use:

   ```bash
   mkdir -p public/shots
   for f in n-build-picker n-build-chest n-build-triceps n-build-plan n-log-start n-log-typed n-log-rest n-log-gold n-done map prices call; do cp ../launch-ads/public/shots/$f.png public/shots/; done
   ```

2. The voices. Kokoro's voices file (`voices-v1.0.bin`) is in the
   kokoro-onnx project's `model-files-v1.0` release on GitHub; the model that
   reports word timings is `onnx/model.onnx` from
   `onnx-community/Kokoro-82M-v1.0-ONNX-timestamped` on Hugging Face, saved as
   `kokoro-timestamped.onnx` in the same folder.

   ```bash
   pip install kokoro-onnx soundfile
   python3 voice.py --models <that folder>
   ```

   Change a line in `stories/<id>.json`, run this again, and the video
   re-cuts itself to the new timing.

3. Render. Stills (one from inside each shot, `--at=0.25` for earlier) and a
   contact sheet come first; then the MP4s, checked as 1080x1920 at 30 fps.
   The 3D is drawn by Chrome's software GL, so no GPU is needed (about ten
   minutes an ad on four cores).

   ```bash
   npm ci
   node render.mjs --stills-only
   node render.mjs
   npx remotion studio src/index.ts    # to scrub through them
   ```

   Set `REMOTION_BROWSER` to a Chrome Headless Shell already on the machine
   to skip Remotion's own download.

## When posting

- **Caption ideas:** "it was NOT the last set 💀 #gymtok #gymhumor
  #storytime" / "no gym will tell you the price 😭 #gymtok #storytime
  #gymhumor". Pin a comment with app.gymgo.site.
- **Label:** AI-generated content (the voices are synthetic).
- **Text:** the captions are burned in, so skip TikTok's auto-captions.

## Licences

Remotion is free for individuals, for-profit companies of up to three
employees and non-profits; a bigger company needs a Remotion Company License
(`node_modules/remotion/LICENSE.md`). three.js and React Three Fiber are MIT.
Inter (`public/fonts`) is under the SIL Open Font License 1.1
(`public/fonts/OFL.txt`). The voices are Kokoro-82M (Apache 2.0), through
kokoro-onnx (MIT). The music and effects are made from scratch by
`music.py`. See `CREDITS.md` at the top of the repo.
