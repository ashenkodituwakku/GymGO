# GymGO story ads

Four vertical storytime skits (1080 × 1920, 30 fps, with sound) for TikTok,
Reels and Shorts. Each is a made-up story told in a blocky 3D world: a loop
that escalates until it's absurd, then GymGO solving the real problem on its
real screens, and a twist at the end. All four end on **GymGO ·
app.gymgo.site · Free account · works in any browser.** The first two are
narrated in the second person (Kokoro voices); the second two are a cast of
loud, accented characters (ElevenLabs voices) with broadcast-style graphics,
pyro, confetti and whip pans.

| Ad | Hook | The story | GymGO's part | Length |
|---|---|---|---|---|
| `OneMoreSet` | "POV: you said 'last set'" | Your last set never ends: the guy waiting for the bench grows a grey beard, the cleaner mops round you twice, the gym closes, the owner comes back in his pyjamas, you're on the news, your mum calls, the bench bends, the plates file a complaint, the barbell hires a lawyer, scientists ask how many sets you've done. You lost count at "one more". | Tap the muscles and it builds the workout (sets, reps, rest); tick a set and the rest timer starts; four sets, done. Next week, "last time 60 kg", you lift 62.5 and it turns gold. Then: "One more set." "Oh no." | 85 s |
| `HowMuch` | "POV: you asked a gym 'how much is it?'" | No gym will tell you the price: a tour of the sauna, the smoothie bar and a room that's just vibes, the manager gets the regional manager, who arrives by helicopter and asks about your fitness journey in a tiny room. You go out the window. Members only. Guests on Tuesdays after nine when the moon is full. 14 gyms, zero reps, 30,000 steps: technically cardio. | Gyms near you that fit your time and budget, real prices with where they came from, what's known about walking in and exactly what to ask. Perfect gym, five minutes away, open now. "I'll start Monday." It was Thursday. | 73 s |
| `ChestDayLive` | "When chest day gets LIVE commentary 🎙️" | One man's bench press called like a cup final: an Australian play-by-play man, a British analyst who's seen it all, a walkout through pyro, a stadium that goes wild, then a video referee (French) who rules the rep "trampoline, no rep". The stats team wrote last week's numbers on a napkin. "60 ??" "65 ???" "BIG PLATE." | Phone out: "Last time 60 kg × 8", so it's 62.5 today, and the set turns gold. Score 1–0, the share card goes to the group chat ("His mum has replied: who is this?"). Then the pitchside reporter: "And legs?" He runs. "Leg day: postponed. Again." | 82 s |
| `HotelGym` | "When the hotel says 'state-of-the-art gym'" | The brochure: gold dumbbells, a sunset. The concierge (French): "Floor minus seven. Bring a torch." The hotel has three floors. Down there: one pink dumbbell and Gary, a skeleton who's been waiting for it since 2009. So: bench press on a sun lounger with a pool noodle ("Madam. That is a sun lounger."), side steps with an Australian crab who's a personal trainer, and a seagull that steals her protein bar. | Real gyms right near the hotel on the map, what a visit should cost and what to ask before walking in, check in, and every new gym is a card in the collection. Gary: "Finally. A real gym!" The crab: "LEG DAY, BABY!" | 61 s |

## Flat explainer reels

Three short reels (28 to 35 s) in a different style: flat drawings on graph
paper, one idea per shot, shots that push into each other with no hard cuts,
words that build up at the top as they're said, a numbered three-step middle,
and a mascot (Kip, a kettlebell, drawn for these) that hops from scene to
scene. They end on "Comment GYM and I'll send you the link", so reply to
those comments with app.gymgo.site.

| Reel | Hook | Three steps |
|---|---|---|
| `NewGym` | "Everyone's arguing about workout splits" | Find, price, ask |
| `LastTime` | "Your program isn't the problem. Your memory is." | Build, log, beat |
| `Collect` | "You collect coffee stamps… your gym visits? Nothing!" | Check in, get a card, roll |

The code is in `src/flat/`, the scripts in `stories/`. Voices are Kokoro, so
there's no licence limit on using them in ads. A free account only shows the
gyms in your own country, so `NewGym` doesn't promise gyms abroad.

```bash
python3 voice.py NewGym LastTime Collect --models <Kokoro folder>
python3 music.py
node render.mjs NewGym LastTime Collect
```

## What's made up, and what isn't

- **The stories are fiction**, played for laughs, and look like it: blocky
  characters, a made-up gym ("Pump House"), made-up gyms in the second skit
  ("Swole Mates", "The Iron Vault", "Moonlift"), a made-up news channel, a
  made-up stadium and broadcast, a made-up hotel ("Hotel Fancypants") and gym
  ("Gains & Co."). No real person, gym or brand is in them, and no character
  is anyone real. The accents are flavour, never the joke: no stereotyped
  props, no spelled-out accents.
- **GymGO's screens are real**: the same screenshots as the launch ads, taken
  from a free local test account with sample training (`../launch-ads`,
  `capture.cjs` and `seed.mjs`). What the narrator says the app does, it does,
  on a free account: building a workout from the muscles you tap, the rest
  timer starting when you tick a set, "Last time" and the gold set when you
  beat it, prices shown with their source, what's known about walking in and
  what to ask, checking in and the collectible card. The map is framed so the
  chain at the top of its list stays off screen, and the price page so the
  gym's address does; where a screen names a real gym (the check-in and the
  card), a sticker covers the name, and the card pop-up with a gym's own logo
  isn't used.
- **The voices are synthetic** (Kokoro and ElevenLabs, below). Tick
  TikTok's "AI-generated content" label when posting.
- **Before posting `ChestDayLive` or `HotelGym` as ads:** their voices were
  made on a free ElevenLabs plan, which doesn't allow commercial use. Upgrade
  to a paid plan (Starter or above) first; a paid plan's licence covers audio
  made after you upgrade, so re-make the voices then (delete `voice-cache/`
  and run `voice.py` again, step 2). A paid plan also unlocks the voice
  library, with voices that are natively Spanish, Italian, Scottish and so
  on, instead of an accent asked for with a tag.

## How they're made

- **The voices first.** `stories/<id>.json` is the script: shots in order,
  each with its lines and who says them. `voice.py` speaks every line in its
  character's voice, records when every word is said, lays the lines end to
  end into `public/audio/<id>/voice.wav`, and writes the timeline the video
  is cut to (`src/timelines/<id>.json`: each shot's frames, each line's and
  each word's). Two engines:
  - [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), run on this
    machine (`OneMoreSet`, `HowMuch`): a cast member is `{"voice", "speed"}`.
  - [ElevenLabs](https://elevenlabs.io) v3 (`ChestDayLive`, `HotelGym`): a
    cast member is `{"el": <voice id>, "tag", "stability", "tempo"}`. The tags
    are v3's audio tags (`[excited]`, `[whispers]`, `[sighs]`,
    `[very thick French accent]`…), from the cast and from each line; low
    stability makes a voice more expressive; `tempo` speeds it up without
    changing its pitch. The API reports when every character is said, which
    gives the word timings. Pauses inside a line are cut down (a jump cut),
    and sighs and gasps either side of the words are kept. Every take is
    saved in `voice-cache/` by what was asked, so running `voice.py` again
    costs nothing unless a line changed.
  Each line was checked by transcribing it back with Whisper.
- **A scene per shot** (`src/stories/<id>.tsx`): a 3D world made of rounded
  boxes (`src/three`: the characters, posed by joint angles, with painted
  faces whose mouths move on their words; the gym, a street, a sauna, a
  newsroom, a helicopter, a stadium with an instanced crowd, floodlights and
  pyro (`arena.tsx`, `fx.tsx`), a hotel, a lift, a basement, a pool, a beach,
  a crab and a seagull (`hotel.tsx`)…), a camera, and any 2D layer over it
  (the phone, a news banner, a stamp, counters, and in `fx2d.tsx` a score
  bug, lower thirds, a replay frame, a protractor, a napkin, a group chat, a
  hotel listing, a lift's floor display, speed lines and confetti). Every joke lands on its word: a scene asks
  for "line 1, word 4" and gets that word's frame.
- **The engine** (`src/Story.tsx`) draws one WebGL canvas through
  `@remotion/three` (with a studio environment map for gloss, camera shake,
  and whip pans or flashes on the cut), cuts between scenes with a small
  punch-in, and puts
  word-by-word captions (the word being said in colour, a name tag on whoever
  is talking), the hook, emoji pops and every sound on the timeline.
- **Music and sounds made from scratch** (`music.py`, numpy only): a bouncy
  storytime bed that stops dead on a record scratch at "the real problem", a
  brighter beat for GymGO's part, a "dun dun DUNNN" and a sad trombone for the
  twists, and the effects (a clunk as the lights go off, a creaking bench, a
  phone ringing, a helicopter, glass breaking, a buzzer). For the new two:
  a stadium anthem, a crowd (cheering, booing, "ooh"), a whistle, an air
  horn, fireworks, crickets, a holiday steel-drum bed, lift muzak, a spooky
  drone, waves, a seagull, lift doors and a ding. Mixed to -14 LUFS.

## Making them again

The videos, screenshots and sound files aren't committed (`out/`,
`public/shots/` and `public/audio/` are ignored); these steps make them.

1. The screenshots: shoot the launch ads' footage (`../launch-ads/README.md`,
   steps 1 to 3), then copy the ones these use:

   ```bash
   mkdir -p public/shots
   for f in n-build-picker n-build-chest n-build-triceps n-build-plan n-log-start n-log-typed n-log-rest n-log-gold n-done n-done-share n-share map prices call collect-ready collect-12 card-legendary; do cp ../launch-ads/public/shots/$f.png public/shots/; done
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

   The ElevenLabs takes for `ChestDayLive` and `HotelGym` are in
   `voice-cache/`, so this re-makes their voice tracks without an account. A
   changed line needs a key: in a Claude Code cloud session, add it as a
   network secret for `api.elevenlabs.io` (header `xi-api-key`); elsewhere,
   set `ELEVENLABS_API_KEY`. `python3 voice.py ChestDayLive HotelGym` does
   just those two.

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
  #gymhumor" / "VAR said trampoline 😭 #gymtok #chestday #legday" / "the
  hotel gym was a dumbbell and Gary 💀 #gymtok #travel #hotelgym". Pin a
  comment with app.gymgo.site.
- **Label:** AI-generated content (the voices are synthetic).
- **Licence:** a paid ElevenLabs plan before `ChestDayLive` or `HotelGym`
  runs as an ad (see above).
- **Text:** the captions are burned in, so skip TikTok's auto-captions.

## Licences

Remotion is free for individuals, for-profit companies of up to three
employees and non-profits; a bigger company needs a Remotion Company License
(`node_modules/remotion/LICENSE.md`). three.js and React Three Fiber are MIT.
Inter (`public/fonts`) is under the SIL Open Font License 1.1
(`public/fonts/OFL.txt`); Permanent Marker (the napkin) is under the Apache
License 2.0 (`public/fonts/PermanentMarker-LICENSE.txt`). The first two
ads' voices are Kokoro-82M (Apache 2.0), through kokoro-onnx (MIT); the
second two's are ElevenLabs voices, under ElevenLabs' terms (free plan: not
for commercial use; paid plans: commercial use allowed). The music and
effects are made from scratch by `music.py`. See `CREDITS.md` at the top of
the repo.
