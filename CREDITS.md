# Credits

GymGO's phone app is built from openly licensed components. Nothing here was
copied from a proprietary app; the Apple Maps resemblance comes from following
the same platform conventions (a map with sheets over it, a place card with
one row of actions), not from borrowing its assets.

## Interface components (phone app)

| Component | What it does here | Licence |
|---|---|---|
| [@gorhom/bottom-sheet](https://github.com/gorhom/react-native-bottom-sheet) | The results sheet, place card and filters: the draggable Maps-style sheets | MIT |
| [react-native-maps](https://github.com/react-native-maps/react-native-maps) | The map on iPhone (Apple MapKit) | MIT |
| [react-native-webview](https://github.com/react-native-webview/react-native-webview) | Hosts the Android map (MapLibre + OpenFreeMap) | MIT |
| [expo-glass-effect](https://docs.expo.dev/versions/latest/sdk/glass-effect/) | Liquid Glass on iOS 26 for the floating controls | MIT |
| [expo-blur](https://docs.expo.dev/versions/latest/sdk/blur-view/) | System blur materials where Liquid Glass isn't available | MIT |
| [expo-symbols](https://docs.expo.dev/versions/latest/sdk/symbols/) | Icons: SF Symbols on iPhone, Material Symbols elsewhere | MIT |
| [Material Symbols](https://fonts.google.com/icons) via @expo-google-fonts/material-symbols | Icon font on Android and the web preview | Apache-2.0 (font), MIT (package) |
| [react-native-reanimated](https://github.com/software-mansion/react-native-reanimated) | Sheet springs and the list's glide animations | MIT |
| [react-native-gesture-handler](https://github.com/software-mansion/react-native-gesture-handler) | Sheet dragging | MIT |
| [expo-image-picker](https://docs.expo.dev/versions/latest/sdk/imagepicker/) | Choosing a photo to share of a gym | MIT |
| [react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter) (© ELABBASSI Hicham) | The front and back body drawings in the workout builder. GymGO uses its muscle shapes and outlines (`apps/mobile/src/components/body/`) and draws them itself | MIT |
| [stripe-node](https://github.com/stripe/stripe-node) (server only) | Talks to Stripe for GymGO Pro: checkout, the customer portal, webhook signatures | MIT |
| [Phosphor Icons](https://phosphoricons.com) (© Phosphor Icons) | The tab bar's icons and the two-tone icons around the app. The icons used are copied as path data into `apps/mobile/src/components/phosphor.ts` by `scripts/phosphor-icons.mjs` | MIT |
| [react-native-svg](https://github.com/software-mansion/react-native-svg) | Draws the body on iPhone and Android | MIT |
| [react-native-view-shot](https://github.com/gre/react-native-view-shot) and [html2canvas-pro](https://github.com/yorickshan/html2canvas-pro) (© Niklas von Hertzen, yorickshan) | Sharing a card, a set or your week as a picture: view-shot on a phone, html2canvas-pro in a browser | MIT |
| [sharp](https://sharp.pixelplumbing.com) (development only) | Trims and shrinks the brand logos when `scripts/brand-logos.mjs` fetches them. Not in the app | Apache-2.0 |
| [expo-haptics](https://docs.expo.dev/versions/latest/sdk/haptics/), [expo-location](https://docs.expo.dev/versions/latest/sdk/location/), [AsyncStorage](https://github.com/react-native-async-storage/async-storage) | Taps you can feel, "near me", saved gyms | MIT |

SF Symbols are drawn by iOS itself and are used under Apple's terms, which
allow them in apps running on Apple platforms. They are not copied into this
repository.

## Typeface

The app is set in **SF Pro**, Apple's system typeface, following Apple's
iOS text styles.

- **iPhone:** SF Pro is the system font, so nothing is bundled.
- **The browser on a Mac or iPhone:** SF Pro, through the system font. A
  PC with SF Pro installed also gets it, by name.
- **Android, and browsers without SF Pro:** Apple's licence for SF Pro
  covers only Apple's own platforms, so it can't be shipped inside the app
  for anything else. They use [Inter](https://rsms.me/inter/) by Rasmus
  Andersson, the closest free match, under the SIL Open Font License 1.1,
  from the [@expo-google-fonts/inter](https://github.com/expo/google-fonts)
  package (MIT). Only the Regular, Medium, SemiBold and Bold cuts are
  bundled, and not in the iPhone app.

## Gym data

The real Melbourne gyms' names and positions come from
[OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap
contributors, under the Open Database Licence. The app shows that credit on
every real listing and at the foot of the results. Prices, hours and
equipment were read from each gym's own website, and each fact links to its
page.

The 1,055 gyms in 40 US cities, the 229 in Sydney, Brisbane, Perth,
Adelaide, Canberra, the Gold Coast and Hobart, and 40 more around Melbourne, and the suburbs and neighbourhoods the
search box knows there, also come from OpenStreetMap (© OpenStreetMap
contributors, ODbL), fetched on 24 September 2026 through the Overpass API (the 25 newer US cities on 25 September).
They are derived databases under the ODbL: `packages/osm` (what counts as
a gym) and each package's `scripts/generate.ts` (`packages/usa-data`,
`packages/au-data`, `packages/eu-data`) show exactly how they were
filtered, and every gym links back to its map element. The 600 gyms in 15
European cities, and their districts, were fetched the same way on 25
September 2026.

The list of countries you can choose (their codes and English names) comes
from [country-coder](https://github.com/rapideditor/country-coder) (ISC);
each capital, where the app opens in a country without a built-in city, from
[Wikidata](https://www.wikidata.org) (CC0), with its time zone from
tz-lookup. `apps/mobile/scripts/countries.mjs` rebuilds it.

Each country's biggest cities (up to twelve, on Home and in the search box,
where GymGO has no built-in city) and their populations come from
[GeoNames](https://www.geonames.org) (CC BY 4.0), through the
[all-the-cities](https://github.com/zeke/all-the-cities) package (MIT),
with each city's country from country-coder and its time zone from
tz-lookup. Only names and positions: the gyms there are read from
OpenStreetMap when you go. `apps/mobile/scripts/world-cities.mjs` rebuilds
it.

"Search this area" reads the same map live, through the Overpass API, for
wherever the map is showing; those gyms are filtered by the same rules and
carry the same credit and link.

Which country a found gym is in comes from
[country-coder](https://github.com/rapideditor/country-coder) (ISC), the
OpenStreetMap iD editor's offline country borders; its time zone from
tz-lookup.

Towns and suburbs typed into the search box, when GymGO doesn't know them
already, are looked up with [Photon](https://photon.komoot.io) by komoot, a
free geocoder built on OpenStreetMap data (© OpenStreetMap contributors,
ODbL).

## Map tiles (PC and Android)

On the PC and on Android, the map is drawn with
[MapLibre GL JS](https://maplibre.org/) (BSD-3-Clause) and tiles from
[OpenFreeMap](https://openfreemap.org/). The credit shown on the map is a
licence condition and must stay visible:

> OpenFreeMap © OpenMapTiles Data from OpenStreetMap

OpenStreetMap data is © OpenStreetMap contributors, available under the
[Open Database Licence](https://www.openstreetmap.org/copyright).

On iPhone, the map is Apple's, which shows its own legal notice.

## Gym photos

Every gym photo GymGO stores was taken and shared by a GymGO member, who
agreed to it being shown, and is credited to them by name on the photo. None
is taken from a gym's website or anywhere else. The only other photos in the
app are Google's, shown live and credited as described under Google Maps.

## Gym logos

Brand logos come from [Wikimedia Commons](https://commons.wikimedia.org),
found through each brand's Wikidata "logo image" (P154). GymGO keeps only
files whose Commons page gives a licence it can use, copies them into
`apps/mobile/assets/logos/` (trimmed and shrunk), and credits each on the
gym's page with a link to its Commons page.

| Brand | File on Commons | Licence |
|---|---|---|
| 24 Hour Fitness | [24_Hour_Fitness_logo.svg](https://commons.wikimedia.org/wiki/File:24_Hour_Fitness_logo.svg) | Public domain (logo) |
| ACTIV FITNESS | [ACTIV_FITNESS_logo.jpg](https://commons.wikimedia.org/wiki/File:ACTIV_FITNESS_logo.jpg) | Public domain (simple logo) |
| CrossFit | [Logo_CrossFit.svg](https://commons.wikimedia.org/wiki/File:Logo_CrossFit.svg) | Public domain (text logo) |
| Curves | [Curves_fitness_logo.svg](https://commons.wikimedia.org/wiki/File:Curves_fitness_logo.svg) | Public domain (text logo) |
| Equinox | [Equinox_Fitness_logo.png](https://commons.wikimedia.org/wiki/File:Equinox_Fitness_logo.png) | Public domain (logo) |
| Fitness First | [Fitness_First_Logo.svg](https://commons.wikimedia.org/wiki/File:Fitness_First_Logo.svg) | Public domain (text logo) |
| FitX | [Logo_FitX.svg](https://commons.wikimedia.org/wiki/File:Logo_FitX.svg) | Public domain (simple logo) |
| Gold's Gym | [Gold's_Gym_Weight_Plate_Logo_Primary_150x150.png](https://commons.wikimedia.org/wiki/File:Gold's_Gym_Weight_Plate_Logo_Primary_150x150.png) | CC BY 4.0, © Gold's Gym |
| GoodLife Fitness | [GoodLife_Fitness_logo.svg](https://commons.wikimedia.org/wiki/File:GoodLife_Fitness_logo.svg) | Public domain (simple logo) |
| The Gym Group | [The_Gym_Group_Logo_08.2022.svg](https://commons.wikimedia.org/wiki/File:The_Gym_Group_Logo_08.2022.svg) | Public domain (simple logo) |
| John Reed Fitness | [John_Reed_Fitness_Logo.png](https://commons.wikimedia.org/wiki/File:John_Reed_Fitness_Logo.png) | Public domain (simple logo) |
| Kieser | [Kieser_Logo_2025.svg](https://commons.wikimedia.org/wiki/File:Kieser_Logo_2025.svg) | Public domain (text logo) |
| LA Fitness | [LA_Fitness_logo.svg](https://commons.wikimedia.org/wiki/File:LA_Fitness_logo.svg) | Public domain (text logo) |
| Life Time | [Life_Time_Fitness_logo.svg](https://commons.wikimedia.org/wiki/File:Life_Time_Fitness_logo.svg) | Public domain (text logo) |
| Nuffield Health | [Nuffield_Health_logo.svg](https://commons.wikimedia.org/wiki/File:Nuffield_Health_logo.svg) | Public domain (simple logo) |
| Snap Fitness | [Snap_Fitness_logo.svg](https://commons.wikimedia.org/wiki/File:Snap_Fitness_logo.svg) | Public domain (text logo) |
| SportCity | [Sportcity-logo.png](https://commons.wikimedia.org/wiki/File:Sportcity-logo.png) | Public domain (simple logo) |
| Virgin Active | [Virgin_Active.svg](https://commons.wikimedia.org/wiki/File:Virgin_Active.svg) | Public domain (simple logo) |

A free copyright licence doesn't cancel a trademark. These logos belong to
their brands. GymGO shows each only on that brand's own gyms, to say which
gym it is, and says on the page that GymGO isn't connected to or endorsed by
the brand.

### Icons from gyms' own websites

For gyms without a Commons logo, GymGO shows the icon the gym's own website
publishes (its home-screen icon or declared logo), fetched by the GymGO
server when first needed and kept for a month. It is not copied into this
repository. Each is the gym's own mark, shown beside its name the way a
browser shows a site's icon, credited on the gym's page to the website it
came from, with the same "not connected or endorsed" line.

## Google Maps

Each gym's **See it on Google** page shows Google's own embedded map and
place card, loaded from Google and carrying Google's own credits and terms.
With the owner's own key, the page can also list Google's photos and reviews,
and a gym's own page shows Google's photos at the top when no member has
shared one. Without a key, the top of that page shows Google's free Street
View embed instead, labelled as Google's.
Those are credited "Google Maps", and every photo and review names its author
with a link, as Google requires. All of it belongs to Google and its
contributors. GymGO shows it live and does not store it.

## Demo data

Every gym, price, review and timetable in `packages/demo-data` is invented for
testing. None of it describes a real business.

The demo gyms' pictures (`apps/mobile/assets/demo`) are illustrations drawn
for the GymGO demo by `apps/mobile/scripts/demo-pictures.mjs`, from shapes in
code and the Inter typeface (SIL Open Font License 1.1, see above). They are
not photographs and show no real place; the app credits each one
"Illustration made for the GymGO demo".

The website's share preview and home-screen icons (`apps/mobile/public`) are
made from GymGO's own app icon by `apps/mobile/scripts/site-images.mjs`.

## Short videos (`marketing/shorts`)

GymGO's short vertical videos are made with:

| Component | What it does here | Licence |
|---|---|---|
| [explainer-video skills](https://github.com/iart-ai/explainer-video-skills) (© 2026 iart.ai) | How the videos are planned, built and checked, plus the contact-sheet and probe scripts. Copied into `.claude/skills/`; see `NOTICE.md` there | MIT |
| [Remotion](https://www.remotion.dev) | Draws each frame in React and encodes the MP4 | Remotion License: free for individuals, for-profit companies of up to 3 employees and non-profits; bigger companies need a Company License |
| [Inter](https://rsms.me/inter/) by Rasmus Andersson | The captions and end card (`marketing/shorts/public/fonts`) | SIL Open Font License 1.1 (`OFL.txt` alongside) |
| [React](https://react.dev), [zod](https://zod.dev) | The video's components, and the check on each script | MIT |

Every frame of app in them is a screenshot of GymGO itself. The gyms shown
are real independents without logos, with the facts and sources the app
gives them. The training shown is sample data in the local test account.

## Launch ads (`marketing/launch-ads`)

The TikTok-style launch ads use the same Remotion, Inter (with its Black cut
added, `marketing/launch-ads/public/fonts`), React and the iart.ai skills'
contact-sheet and probe scripts as the short videos. Their music and effects
are made from scratch by `marketing/launch-ads/music.py` (numpy synthesis, no
samples), and the app sounds in them are GymGO's own (made by its own
script). The emoji in the captions are drawn by the rendering machine's
[Noto Color Emoji](https://github.com/googlefonts/noto-emoji) (SIL Open Font
License 1.1). Every frame of app is a screenshot of GymGO from a free local
test account with sample training. The voiceover in the `Notes` ad is
synthetic speech from [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M)
(Apache License 2.0, voice `af_heart`), run locally through
[kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) (MIT) by
`marketing/launch-ads/voice.py`.

## Story ads (`marketing/story-ads`)

The storytime skits use the same Remotion, Inter (`marketing/story-ads/public/fonts`),
React, contact-sheet and probe scripts and app screenshots as the launch ads,
plus [three.js](https://threejs.org) (MIT), [React Three Fiber](https://github.com/pmndrs/react-three-fiber)
(MIT) and `@remotion/three` for the 3D. Every character, set and prop is built
in code from boxes and painted faces; the stories and the gyms in them are
made up. The music and effects are made from scratch by
`marketing/story-ads/music.py` (numpy synthesis, no samples). The emoji are
the rendering machine's Noto Color Emoji (SIL Open Font License 1.1). The
first two skits' voices are synthetic speech from [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M)
(Apache License 2.0; voices `af_heart`, `af_bella`, `af_sarah`, `bf_emma`,
`am_michael`, `am_fenrir`, `am_puck`, `bm_george`), with word timings from the
[onnx-community/Kokoro-82M-v1.0-ONNX-timestamped](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX-timestamped)
export (Apache License 2.0), run locally through
[kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) (MIT) by
`marketing/story-ads/voice.py`.

The two later skits (`ChestDayLive`, `HotelGym`) add:

| What | Where | Licence |
|---|---|---|
| Synthetic voices from [ElevenLabs](https://elevenlabs.io) (Eleven v3, premade voices Charlie, Daniel, Eric, Jessica, Liam, Laura, Bill and Lily; accents asked for with audio tags) | `marketing/story-ads/voice-cache/`, and the voice tracks made from it | ElevenLabs' terms of service: made on a free plan, which doesn't allow commercial use, so a paid plan is needed (and the voices re-made on it) before they run as ads |
| [Permanent Marker](https://fonts.google.com/specimen/Permanent+Marker) by Font Diner | The stats napkin (`marketing/story-ads/public/fonts`) | Apache License 2.0 (`PermanentMarker-LICENSE.txt` alongside) |
| three.js's `RoomEnvironment` (the studio reflections) | `marketing/story-ads/src/Story.tsx` | MIT, part of three.js |
| [faster-whisper](https://github.com/SYSTRAN/faster-whisper) (MIT) with OpenAI Whisper `small` weights (MIT) | Used only to check each line was said as written; nothing of it is in the videos | MIT |

The stadium, crowd, hotel, crab and seagull are built in code like the rest;
the music and effects for them are made by `music.py` too.

The flat explainer reels (`NewGym`, `LastTime`, `Collect`) use Kokoro-82M
voices (Apache License 2.0; `af_heart`, `am_puck`, `bm_george`) and Inter.
Their drawings, mascot and music bed are made for them in code.
