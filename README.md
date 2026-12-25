# GymGO

**Find a gym that fits your workout, budget and visit time.**

## Start GymGO

GymGO is an app for iPhone, Android and your PC's browser. One command
starts it on your computer. It opens in your browser, and you can open it on
your phone with **Expo Go**, a free app. It also starts a small server
on your computer that keeps accounts, saved gyms and reviews in a database
file. Everything is free: no Mac, no Xcode, no sign-ups, no API keys. If you
do have a Mac, you can also [run it from Xcode](#on-a-mac-in-xcode-simulator-or-your-iphone)
on the iPhone Simulator or your own iPhone.

### On Windows

Open **PowerShell** (Start menu → type *PowerShell*). Then:

**1. Install Node.js and Git** (skip if you have them; GymGO needs Node 22.13 or newer):

```powershell
winget install OpenJS.NodeJS.LTS Git.Git
```

Close PowerShell and open a new window.

**2. Allow scripts to run** (once per computer; type `Y` if asked):

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

**3. Download GymGO:**

```powershell
git clone -b claude/friendly-johnson-9rzxrj https://github.com/ashenkodituwakku/GymGO.git "$HOME\GymGO"
```

**4. Start it:**

```powershell
& "$HOME\GymGO\scripts\gymgo.ps1"
```

The first start takes a minute or two. Then:

- **On your PC:** the app opens in your browser at **http://localhost:8081**.
  If it doesn't, open that address yourself.
- **On your phone:** install **Expo Go** from the App Store or Google Play,
  and join the same Wi-Fi as your PC. Then scan the QR code in PowerShell:
  on an **iPhone** with the **Camera** app, on **Android** from inside
  **Expo Go**.
  GymGO is on **Expo SDK 58**, so it needs the Expo Go that runs SDK 58.
  If Expo Go says the project needs a newer version, update Expo Go from
  the store; Expo said the SDK 58 one would reach the stores in the weeks
  after 15 October 2026. Until it has, use GymGO in your PC's browser.

If Windows asks whether Node.js may use the network, choose **Allow**.
Without that, your phone can't reach your PC.

Press **Ctrl+C** in PowerShell to stop everything.

**Phone won't connect?** Stop with **Ctrl+C** and run:

```powershell
& "$HOME\GymGO\scripts\gymgo.ps1" -Tunnel
```

This works even when the phone is on a different network, but it's slower.
Everything works through it, signing in (the ready-made Pro account below
too), syncing and reviews included: the app reaches the GymGO server through
the same address it loads from (`/_gymgo` on the app's port, which the
bundler passes to the server on your PC), so there's no second port for a
network or Windows Firewall to block.

**Try GymGO Pro without paying.** The launcher makes a ready-made Pro
account on your computer. It signs in on every device that opens GymGO from
your PC: the browser, and phones in Expo Go on your Wi-Fi or through
`-Tunnel`. In the app, open Profile → Sign in, and use:

| | |
|---|---|
| Email | `dev@gymgo.test` |
| Password | `GymGO-dev-pro-2026` |

It's for trying Pro (every country, unlimited saved gyms, comparing four,
the workout library) on this computer only. It can also collect gyms from
anywhere, without being at them, to try the collection. Nobody paid for its Pro, so the
server makes it only when told to (`GYMGO_DEV_PRO=on`, which the launcher
sets) and refuses even then on a server with a public address
(`GYMGO_PUBLIC_URL`) or live Stripe keys. Start with `gymgo -NoDevAccount`
to leave it out.

**Optional: start it from anywhere by typing `gymgo`.** Run this once, then open
a new PowerShell window:

```powershell
if (!(Test-Path $PROFILE)) { New-Item -ItemType File -Path $PROFILE -Force | Out-Null }
Add-Content $PROFILE "`nfunction gymgo { & `"$HOME\GymGO\scripts\gymgo.ps1`" @args }"
```

After that you can run:

- `gymgo` to start everything;
- `gymgo -Update` to get the latest version first;
- `gymgo -Repair` if the app fails to build with "Unable to resolve …"
  (after an update that changed packages, say): it reinstalls the links
  to GymGO's packages and starts the app with a clean cache. The launcher
  already does this by itself when it installs new packages or finds one
  missing, so you shouldn't often need it;
- `gymgo -GymPal` takes out a GitHub token saved for GymPal by an earlier
  version (GitHub retired GitHub Models on 30 July 2026, so it does
  nothing) and points to the OpenRouter steps under GymPal;
- `gymgo -Tunnel` when the phone isn't on the same Wi-Fi;
- `gymgo -NoBrowser` to start without opening a browser window;
- `gymgo -NoDevAccount` to start without the ready-made Pro account.

### On a Mac or Linux

In Terminal, one line, whether or not you've downloaded GymGO before:

```bash
curl -fsSL https://raw.githubusercontent.com/ashenkodituwakku/GymGO/claude/friendly-johnson-9rzxrj/scripts/gymgo-mac.sh | bash
```

It downloads GymGO into `~/GymGO` (or brings an existing copy up to date,
whatever state it's in), installs what's missing, and starts the server and
the app, like the Windows launcher. Add `-s -- --tunnel` after `bash` if the
phone can't connect. (On Linux, `npx pnpm@10 install` then `npx pnpm@10 app`
in `~/GymGO` does the same.)

### On a Mac, in Xcode (Simulator or your iPhone)

This builds GymGO as a real iPhone app: Apple Maps, SF Symbols, Liquid
Glass and haptics, which Expo Go and the browser only approximate. It needs
no paid Apple developer account: a free Apple ID is enough to run it on
your own iPhone.

**1. Install the tools** (once; all free):

- **Xcode**, from the Mac App Store. Open it once to finish installing, and
  if it asks, add the iOS platform (Xcode → Settings → Components).
- **Homebrew** from [brew.sh](https://brew.sh), then in Terminal:

```bash
brew install node cocoapods
```

**2. Get GymGO and open it in Xcode** (one line; the same line updates it later):

```bash
curl -fsSL https://raw.githubusercontent.com/ashenkodituwakku/GymGO/claude/friendly-johnson-9rzxrj/scripts/gymgo-mac.sh | bash -s -- --xcode
```

This works from any starting point: no copy yet, an old copy, a copy on the
wrong branch, or one with your own edits (those are set aside with `git
stash`, not lost; `git -C ~/GymGO stash pop` brings them back). It then runs
the newest version of itself, installs what's needed, makes the Xcode project
from the app's settings (`expo prebuild`, into `apps/mobile/ios`, which isn't
kept in git), fetches its native parts with CocoaPods, and opens it in Xcode.
It also starts the GymGO server and the bundler the app loads its code from,
so leave Terminal open. The first time takes a few minutes.

**It keeps itself up to date while it runs.** Every three minutes it checks
GitHub for a newer GymGO and moves to it (only when you haven't edited
anything). New app code reloads in the running app by itself; new server
code restarts the server; and if the app's native parts changed, it remakes
the Xcode project and says so in Terminal: then press Run (⌘R) in Xcode
again. An update that brings new packages waits instead, and Terminal asks
you to restart GymGO: installing them under the running app would leave it
looking for them where they used to be. `--no-auto-update` turns this off.

Once you have it, `bash ~/GymGO/scripts/gymgo-mac.sh --xcode` does the same.

**Optional: start it by typing `gymgo`.** Run this once, then open a new
Terminal window:

```bash
echo 'alias gymgo="bash ~/GymGO/scripts/gymgo-mac.sh"' >> ~/.zshrc
```

After that, `gymgo` starts everything, and `gymgo --xcode`, `gymgo --tunnel`
and `gymgo --doctor` work as above.

`gymgo --gympal` takes out a GitHub token saved for GymPal by an earlier
version (GitHub retired GitHub Models on 30 July 2026) and points to the
OpenRouter steps under GymPal.

**3. In Xcode:**

1. At the top, next to **GymGO**, pick where to run it: an **iPhone
   Simulator**, or **your iPhone**. Plug the iPhone in with a cable the first
   time and tap **Trust**. It then shows in **Window → Devices and
   Simulators**, where you can also turn on connecting over Wi-Fi.
2. Click the **GymGO** project on the left → **Signing & Capabilities** →
   **Team**: pick your Apple ID (**Personal Team**). If it isn't listed, add
   it in **Xcode → Settings → Accounts**.
3. Press **Run** (⌘R).

On your iPhone, the first time: turn on **Settings → Privacy & Security →
Developer Mode** (the phone restarts), and if it says "Untrusted Developer",
go to **Settings → General → VPN & Device Management** → your Apple ID →
**Trust**. When GymGO asks to find devices on your local network, allow it:
that's how it reaches the server on your Mac. The iPhone needs the same
Wi-Fi as the Mac.

Good to know:

- With a free Apple ID, Apple lets an app you build run for **7 days**; after
  that, press Run in Xcode again. A paid developer account ($99 a year) lifts
  that, but isn't needed.
- The app id is made from your Mac user name (`com.yourname.gymgo`), because
  Apple wants it to be yours. Set `GYMGO_IOS_BUNDLE_ID` to choose another.
- Pass your team to skip step 2 each time the project is remade:
  `bash ~/GymGO/scripts/gymgo-mac.sh --xcode --team ABCDE12345` (your team
  id is under Xcode → Settings → Accounts, or in the project's Build Settings
  → Development Team once you've picked it).
- The project is remade only when the app's settings changed. `--clean`
  remakes it from scratch.
- "Unable to resolve …" when the app builds? Run
  `bash ~/GymGO/scripts/gymgo-mac.sh --repair`: it reinstalls the links to
  GymGO's packages and starts the app with a clean cache.
- Something not working? Run `bash ~/GymGO/scripts/gymgo-mac.sh --doctor`: it
  prints your Xcode, CocoaPods, Node and GymGO versions and where things
  stand, to paste into a message. The usual fixes:
  - "Xcode is installed, but the Mac is set to use only its command line
    tools": `sudo xcode-select -s /Applications/Xcode.app/Contents/Developer`.
  - A build that stops with "node: command not found": run the launcher
    again; it writes the exact Node into `apps/mobile/ios/.xcode.env.local`.
  - CocoaPods errors: `pod repo update`, then the launcher with `--clean`.
  - "Signing requires a development team": step 2 of "In Xcode" above.
  - "No such module" or odd build errors after an update: Product → Clean
    Build Folder (⇧⌘K) in Xcode, then Run.
  - "Reference to type 'INIntent' broken by a context change" (Expo.swiftmodule):
    your copy predates the fix in `patches/`. Update GymGO with the launcher
    (it reinstalls and remakes the project), then Clean Build Folder and Run.
- In the Simulator, set where "you" are with **Features → Location**.
- A **Release** build (Product → Scheme → Edit Scheme → Run → Build
  Configuration) carries its code inside the app, so it runs without the
  bundler; it still needs the Mac's server for accounts and reviews, at the
  address the launcher wrote into `apps/mobile/ios/.xcode.env.local`.
- Prefer the command line? `cd ~/GymGO/apps/mobile && npx expo run:ios
  --device` builds and installs without opening Xcode.

### What's in the app

Four tabs along the bottom, icons only, the way Instagram does it on iOS 26:
a floating Liquid Glass capsule above the home indicator, the tab you're on
filled in (your initial for Profile once you're signed in), and a glass lens
behind it that springs to the tab you tap. Drag the lens along the bar to
switch tabs; it swells under your finger. It's the same bar everywhere: on
iOS 26 it's made of Apple's own Liquid Glass material, on older iPhones and
Android the closest blur, and in a browser a glass with real refraction in
Chrome and Edge, bent with the lens of
[liquidglass](https://github.com/ybouane/liquidglass) (MIT): a curved rim
that bends the map behind it, colour fringes where it bends most and light
along the edge, its frost thinned at the rim so the bend shows (blur only in
Safari and Firefox; solid with Reduce Transparency, Increase Contrast or a
High Contrast theme). Every glass surface is
equally solid on every device that blurs behind it (by default buttons 72%,
sheets 86%, pinned headers 88%, frosted so what passes under them shows as
soft colour; Android, which draws no blur, keeps 80%, 94% and 98%): Liquid
Glass takes it as its tint and the others as a wash over the blur, so the map
never shows through more on one phone than another. In the glass looks
(Standard, Frost, Liquid) chips, search boxes, segmented controls and text
boxes have a glass edge too: light along the top and a fine line all round.
How see-through is yours to set: the **Liquid Glass** percentage in
Appearance, which also frosts the cards on every page and sets how brightly
your accent glows behind them.

- **Home**: kept short. A greeting, the search, four one-tap picks (Near
  me, Early start, After work, Under $25), **Build a workout**, **Up next**
  once you're on a plan (the next day of the template you did last, with a
  Start button), your next trip if there is one, **Machines** and **Trips**
  (below), gyms near you, your saved and recently viewed gyms, then
  neighbourhoods and other cities as chips. In a browser, with a mouse or
  trackpad, the card under the pointer drifts a few points towards it and
  lifts, and in a glass look (Standard, Frost, Liquid) a light follows the
  pointer across it, behind its words, with its rim catching the light
  nearest the pointer. With Reduce motion on, the cards stay put and only
  the light moves. Everywhere in a browser, an icon on a button, link or
  row moves a little when the mouse is on it, in a way that fits what it
  does (a chevron steps forward, the bell rings, Save pops, Settings' gear
  turns); the tab bar's and sidebar's icons each play a scene of their own
  (Progress's graph draws itself and its arrow shoots out, Workout's
  barbell is loaded plate by plate, Home's door swings open). A big card
  moves only its arrow, and Reduce motion keeps them all still.
- **Explore**: the map with the results sheet, filters, and sorting (best
  match, closest, cheapest, top rated). **3D** on the map leans it over with
  buildings standing at the heights OpenStreetMap has for them, and **2D**
  puts it back (in a browser and on Android; an iPhone app shows Apple's own
  map, flat). "Best match" means: gyms that meet
  everything you asked first, then, among the rest, the ones with the fewest
  things you'd need to call about, then the nearest. GymGO never reads the
  map for gyms by itself, however you move around: gyms from OpenStreetMap
  load only when you tap **Search this area**. Move the map anywhere in the
  world and it appears; somewhere GymGO has no gyms built in (a town you
  typed, a city picked on Home, where you are) it's there straight away, on
  the map and in the lists. It asks the server,
  which reads OpenStreetMap for the area on screen (through the free Overpass
  API), keeps what the same rules count as a gym, and remembers each area for
  a fortnight so a busy area costs one request, not one per person. Those gyms
  are map-only like the rest: name, address, sometimes hours, "call first",
  each on its own country's clock and in its own units (miles in the US and
  UK). Visit prices (budgets, members' reports) are kept in each country's
  own currency (A$, €, ¥, ₹, SEK…), never converted; only where the exchange
  rate moves too much to check a price against (Iran, Lebanon, Venezuela and
  a few more) is a price simply unknown, and the app says so.
  **As you type, the box suggests** gyms, suburbs, towns and cities in one
  list, ranked by how well the name matches (all of it, its start, the start
  of a word) and then by how near it is: a gym or suburb close by first, then
  your own country's cities, then the rest of the world. One letter lists
  only what's near you ("k" near Sydney is Karv, Kensington and Kirribilli,
  not Kansas City); "fit" is the Fitness First down the road. Once your
  country's gyms are on the phone, every suburb and town with a gym in it is
  suggested too, with how many gyms and how far. All of this is worked out
  on the phone (`src/lib/suggest.ts`); nothing typed is sent anywhere.
  Enter goes to the top suggestion.
  Tap into the empty box and your **recent places** are there (the last five
  suburbs, towns or cities you searched, newest first, with Clear), kept on
  the device only; "Near me" is never one of them. In a browser, **/** jumps
  to the search box.
  Type any town or suburb anywhere ("Bendigo", "Boise", "Kyoto") and
  press Enter (or tap **Look up**): if it isn't one GymGO knows, the server looks it up
  (Photon, a free OpenStreetMap geocoder, asked only on Enter and at most
  once a second, answers kept a month), and the map flies there; its gyms
  load when you tap Search this area.
  **Your country's gyms are kept on the phone.** Once you've chosen your
  country, the app downloads one file of every gym the map knows there
  (Australia's is a 41 KB download and 216 KB on the phone), so searching any area in it, "Near you", and
  finding a gym by name answer at once, offline too. Moving the map never
  changes the list by itself: it changes when you tap **Search this area**,
  as it does anywhere else. Profile → **Offline gyms** shows how many and how
  big (and tries again if the download failed); it refreshes itself when
  the server's copy is rebuilt, weekly. Only the gyms are kept, not the
  map itself: a whole country's map pictures would be gigabytes, and Apple's
  and Google's maps may not be saved by apps anyway.
  Gyms close together share one **bubble with a count** until you zoom in,
  the way Apple and Google Maps do; tap one to zoom to its gyms (when
  they're all in one building, where zooming wouldn't part them, it opens
  the best fit among them).
- **Saved**: your saved gyms. Tick two or three to **compare** them side by
  side: answer, price, what members paid (labelled as theirs, never the
  gym's price), guest entry, what to bring, machines, rating and distance.
  The round compare button in a map card's header adds a gym too. With
  nothing saved yet, it lists the gyms you looked at lately, each with a
  save button; an empty Compare lists your saved gyms to tick there.
  It opens on **What sets them apart** (which is closer, cheaper, lists more
  machines, is rated higher, or is the only one to publish something), and
  what none of them has published is one list of what to ask, with a button
  to call each.
- **Profile**: laid out like Settings. Your account card (tap it for
  **Account**: profile picture, name, email, password, Apple and Google,
  your data, sign out, delete), Training (Progress, My workouts, Plate calculator, 1-rep max, Interval timer), Pro, your
  gyms, Settings (Country, **Appearance**, Haptics, **Sounds**, **Location**,
  **GymPal**, Demo mode), and where GymGO's facts come from. **Search
  settings** at the top finds any of it, and the settings a level down
  (each part of Appearance, Workout settings, your account), by name or
  the words people use ("dark mode", "vibration", "1RM", "log out"): a
  switch can be flipped right there in the results, and anything else
  opens where it lives (Appearance at its part).
- **Appearance**: Automatic (follows your phone), Light or Dark, for
  everyone, and dark in **Black** (true black, the default) or **Dim** (a
  soft blue-grey, easier in a lit room; the Standard look's, as the other
  looks draw dark their own way). **Liquid Glass**, also for everyone: a percentage for how
  glassy GymGO is: the controls, sheets and tab bar over the map, and the
  cards on every page, frosted over a glow of your accent that stays put
  behind the page (stronger the higher you go, with a third pool at the
  foot past 50%; the cards' top edges catch more light, and in a browser
  they blur what's behind them). A little map shows the glass as you slide. The slider is made like iOS 26's:
  its thumb swells into a lens of glass under your finger, magnifying the
  track, stretches when you move it fast and wobbles back when you let go,
  with a firmer tick at 0, 50 and 100. 0% makes them solid plates; 50% is
  the default (cards 74% solid in light, 76% in dark, at least as solid as
  their text needs); 100% is the clearest that keeps text readable (Android,
  which draws no blur behind its glass, stops a little more solid). The
  screens follow when you let go, each staying where it was scrolled. 0%
  also takes the glow away. With Pro, eleven more accents besides Indigo: Cobalt, Ocean,
  Midnight, Lagoon, Grape, Fuchsia, Rose, Slate and Graphite, plus
  **Rainbow** (a gradient) and **Camo** (a woodland pattern) that paint
  filled buttons, selected chips, the tab bar and the Build a workout card,
  picked from a grid of swatches. Everyone has two looks: Standard and
  **Minimal** (flat white cards with the faintest edge and no shadows on a
  near-white page, small corners, and a plain white sidebar where the place
  you're on is a grey mark; near-black in dark). Pro also has ten more **looks** that redraw the whole app, not
  just its colour:
  - **Frost**: frosted glass (glassmorphism) on a blue-and-white page,
    deep navy in dark. Cards are see-through with a fine white edge, and
    the page's blues show through them; how see-through follows your
    Liquid Glass level (solid at 0%, never so clear that text drops below
    WCAG AA over the deepest blue). The glass over the map and the sidebar
    is tinted the page's blue in dark.
  - **Liquid**: everything in Liquid Glass. Clear cards (42% solid at the
    default, 28% at 100%, more where their text needs it) with bright,
    light-catching edges and a sheen across them, over soft pools of your
    accent and the colours either side of it; in a browser each card also
    blurs and deepens what's behind it. Filled buttons are tinted glass
    with a shine along the top, chips and search boxes have glass edges,
    and the corners are rounder, like iOS 26.
  - **Soft**: cards pressed out of the page itself, lit from the top left
    with a soft shadow below, rounder corners, set in Nunito.
  - **Paper**: cream pages (charcoal in dark), ink hairlines round cards,
    titles in a serif (Fraunces).
  - **Terminal**: square, every word in JetBrains Mono, cards
    outlined in your accent.
  - **Comic**: thick ink outlines with a hard offset shadow on a sunny page
    (night purple in dark), titles in Bangers.
  - **8-bit**: square corners, arcade headings (Press Start 2P), a pixel
    face for everything else (Pixelify Sans), chunky outlines with hard
    drop shadows, on a cream or night page.
  - **Classic**: a nineties desktop: teal backdrop, grey bevelled plates,
    square corners.
  - **Material**: Android's way: Roboto, rounder corners, surfaces tinted
    by your accent, soft elevation.
  - **Neon**: on black or white, cards, buttons and the tab bar edged in a
    glow of your accent.

  Every look swaps glass for solid plates. Evidence colours (green, orange,
  grey) never change with the accent or the look, so they always mean the
  same thing, and each look's text colours are adjusted until they pass
  WCAG AA on its surfaces. The fonts are open (SIL OFL) and bundled; a
  look's fonts load before it's shown. Switching fades smoothly and keeps
  you on the screen you were on; the map, glass and the phone's own
  keyboards and menus follow too.

  More of it is yours to set, kept on the device with the rest:
  - **Text** (everyone), from four "Aa" tiles: Smaller, Default, Larger or Largest (90%, 100%,
    112% and 125% of every text style, in every look), and **Bold text**,
    which sets each weight one step heavier. A sample card (a gym's name
    and hours) shows it as you choose.
  - **Reduce motion** (everyone): GymGO keeps still, as the phone's own
    Reduce Motion makes it, without changing the phone: things appear in
    place instead of sliding, gliding and popping, pages arrive without
    their lift, the map's pins don't bounce and celebrations don't play.
    With the phone's setting on, the switch shows on and can't be turned
    off.
  - **Clock** (everyone), from two faces showing a time in each: 12-hour or 24-hour, for opening hours, visit
    times, workout times and reminders ("19:00"; a late close reads
    "02:00 (next day)").
  - **Layout** (everyone), chosen from two picture tiles. Until you choose
    it's automatic: the sidebar on the website from 960 points wide (a
    computer), the tab bar on a phone, in a narrow window and in the phone
    apps; **Use automatic** goes back to that. **Tab bar**: the four tabs
    float at the foot of the screen. **Sidebar**: a menu down the left with the
    tabs, then Training (Workout, Progress, My workouts, Programme) and You
    (Collection, Friends, Appearance), and for a free account where Pro can
    be bought a small **GymGO Pro** card in your accent at its foot (Go Pro). From 960 points wide it stays open,
    hovering over the left of every page (Progress and the rest too, not
    only the tabs): the page's header and background run on underneath it,
    Explore's map too, and the page's content keeps clear of it. On the
    map it folds away to a small glass capsule with an arrow at the top
    left, so the map has the room (unless **Fold away on the map** is off,
    under the tiles); the arrow unfolds it, the pane growing
    out of the capsule while the map's panels move across beside it, and
    the arrow at its top or Escape folds it back. Going between the map and
    another page folds or unfolds it in the same way, and the pill under
    the place you're on glides to the next. On a phone, **Menu** at the foot (naming the tab you're on) slides it in over
    the page, and choosing a place, a tap beside it, its close button,
    Escape or Android's back closes it. Either way the menu is a pane of
    Liquid Glass floating in from the screen's edges, as iPadOS 26 draws
    its sidebars (the tab bar's glass, as clear as your Liquid Glass level;
    a plain plate in a solid look or at 0%), every place with an icon from
    the tab bar's set, the place you're on in a pill of your accent. GymPal's
    button moves beside Menu, or clear of the docked sidebar.
  - **GymPal's button** (everyone, while GymPal is on), from small screens showing where it waits: **Button** (the
    default: its logo in the bottom corner, or a pill saying Ask GymPal on a
    wide screen), **Edge tab** (a small tab flush with the screen's edge,
    low down; tap it or pull it in) or **Hidden** (nothing on screen: on a
    phone, swipe in from that edge near the bottom; on a computer, Ctrl + /
    or ⌘ /), on the right or the left. Its chat panel opens on the same side
    on a wide screen.
  - **Map** (Standard for everyone; the rest Pro): the style of Explore's
    map, from four tiles drawn in each style's own colours. **Standard**
    (OpenFreeMap's Liberty), **Muted** (Positron, pale greys so the pins
    stand out), **Classic** (OSM Bright: deep green woods, orange
    motorways) and **Deep blue** (Fiord, dark either way). In dark mode
    every style but Deep blue uses OpenFreeMap's dark map. On an iPhone,
    where the map is Apple's, Muted is Apple's muted map, Deep blue its
    dark one and Classic its standard map. A Pro style kept after Pro
    ends shows as Standard.
  - **Corners** (Pro): Round, Standard or Sharp, scaling the corners of
    cards, buttons and sheets (pills stay pills, and the square looks stay
    square, as the page says).
  - **Your own colour** (Pro): a thirteenth accent tile with a hue slider.
    GymGO shades whatever hue you pick so the accent, as text and as a
    button with white text on it, keeps at least 4.6:1 contrast in light
    and dark (WCAG AA is 4.5:1). Moving it redraws the colours in place,
    so the slider keeps the keyboard's focus.

  Corners and your own colour drop back to Standard and Indigo when Pro
  ends; the choice is kept for when it's back.

### Access needs, and class timetables

**Filters → Access**: Step-free entrance, Accessible bathroom and
Accessible change room, each a separate fact (an entrance says nothing
about bathrooms), from OpenStreetMap's `wheelchair` tag and what gyms
publish. A gym recorded as having it counts as a sure thing; one with no
record stays in the results as "to confirm", never left out; one recorded
without it is ruled out.

**Classes** (a gym's page): its weekly timetable, only ever from its
verified owner (The gym's owner → **Class timetable**: each class's day,
times and name), checked by a moderator before it shows, and labelled as
from the gym with the day it was approved. Whether a class needs booking, a
membership or a fee isn't part of it, so the page says to ask.

### Home-screen widgets (not in the app yet)

What the widgets would show is worked out and tested
(`apps/mobile/src/lib/widgetSnapshot.ts`): the workout up next (a training
programme's next day, else a template's), weeks in a row, this week's
workouts against your goal, and this month's challenge. The widget itself
isn't built, for two reasons:

- **On iPhone it needs a paid Apple Developer account** (US$99 a year).
  Expo's widgets package (`expo-widgets`, from SDK 57) shares the app's data
  with the widget through an App Group, which, as far as we know, Apple
  doesn't give to free Personal Team accounts. GymGO's iPhone builds use a
  free team (`scripts/gymgo-mac.sh`).
- **It can't be built or tried here**: it's native iPhone code, so it
  needs Xcode on a Mac.

With a paid account: `npx expo install expo-widgets` in `apps/mobile`, add
its plugin to `app.config.js` with an App Group id
(`group.<your bundle id>`) and the widgets, lay them out with Expo UI, and
call each widget's `updateSnapshot` with `widgetSnapshot(...)` whenever a
workout is logged. Android widgets are possible without paying, through
the same package's experimental Android support, but GymGO has no Android
build set up yet.

### Monthly challenge

**Monthly challenge** (Profile → Training, or Friends): pick how many days
you'll train this month (8, 12, 16 or 20) and join. A day counts once you
log a workout on it, on your own calendar; two workouts on one day count
once. Friends who joined the same month see each other's count and target,
never which days or what. Reaching it earns the month's card, kept on the
screen and shareable. Nobody is in a challenge, or seen in one, until they
join; leaving takes that month's card too. It's in your data download
(`apps/server/src/challenges.ts`, `packages/domain/src/challenges.ts`).

### What you pay, and price changes

**What you pay** (Profile → Your gyms): enter a membership (and how often
it's charged) or something paid once, for one of your gyms or any gym.
GymGO shows what each visit really costs over 30 or 90 days or a year,
counting the days you checked in or logged a workout at that gym. For a
membership at a gym that publishes a day-pass or casual price, it says
from how many visits a month the membership pays off, and how the last 30
days went, naming the price's source and when it was checked ("to confirm"
when that's getting old). Only your own amounts and the gym's published
prices are used: a gym that publishes no visit price gets no comparison,
never a $0 one. What you enter stays on the device
(`apps/mobile/src/lib/visitCost.ts`).

**Price changes** (Saved): when a saved gym's published price changes, a
note says the old and new price, where the gym publishes it and when that
was checked. A price no longer published says so (not known, not free); a
new one is "newly published". **Got it** clears them. The prices seen are
kept on the device (`apps/mobile/src/lib/priceWatch.ts`); the first time a
gym is seen there's nothing to compare, so no note.

### Training

Build a workout (Home → **Build a workout**, or from a gym's page), then
tap **Start**. Each exercise shows its sets as rows: type the weight and
reps and tick the set. Last time's numbers are already filled in as a
guide, so on a repeat session it's mostly ticking.

**Share your week** (Progress): a card of the week's workouts, sets, gyms
checked in at and records, the weight lifted, your streak and the week's
best card, shared as a picture (downloaded in a browser). On a Monday
morning, before anything's happened, it's last week's. Totals only, never
which days you went.

**Templates** (Home → "Or start a template", or the Workout screen; once
you've done one, Home's **Up next** starts its next day in one tap):
eight well-known plans written out with GymGO's exercises, beginners'
first, with a filter for Beginner or Intermediate: **Beginner full body**
(A and B), **Full body, 3 days** (A, B and C), **5×5 strength** (A and B),
**Body weight, anywhere** (no equipment), **Push, pull, legs**, **Upper /
lower** (4 days), the **Arnold split** (chest and back, shoulders and arms,
legs) and a **Body-part split** (a muscle group a day, 5 days). Chips
narrow them by level and by kit: **Dumbbells** (and a bench at most) or
**No equipment**, worked out from each exercise's own kit. **Save to my
workouts** (Pro) keeps the day shown as one of My workouts, to change as
your own. A
superset's exercises are marked "Superset A · 1 of 2" with a bar down their
side. Each takes turns through its days, so starting one gives you the day
after the last you logged; any other day can be started too. They're general plans,
not advice for anyone in particular, and the screen says to start light.

**Monthly report** (Progress, free): a month of training against the
month before: workouts, days trained, time, working sets, weight lifted and
reps (time's change in hours and minutes); the records broken that month;
the exercises you did most; your sets for each muscle (a half for a muscle
worked second) with the month before as a lighter bar; and the biggest
workout. When the month before had no workouts there's nothing to compare
with, and it says so once rather than "+10,605 kg" on every total. It opens on the last finished
month you trained in, and ‹ › step through the months with a workout.

**Calendar** (Progress or Profile, free): every day you trained, month by
month, from your first day of the week (Monday to start), back to your
first workout. Days you trained are filled in (a dot for each workout when
there were two or more), with your weeks in a row, this month and this
year above, and under each month's name its totals: the time you trained,
the sets and the weight lifted. Tap a day for its workouts,
or a month's name for its monthly report. **Year** shows the whole year as
twelve small months, with its workouts, days and weeks trained, stepping
back to your first year, and **2026 in review** (or whichever year): the
year's totals, a bar for each month, your best month, longest run of weeks,
favourite gym, most-trained muscle, top exercises and biggest workout, with
Share your year (totals only). **Your skyline** (from there, Progress and
Year) is the same year as a city: each month a block laid out as its
calendar, each day you trained a tower as tall as the weight lifted, the
sets or the time (your pick), with a gold roof on a day you broke a record.
In a browser it's 3D: drag it round, tap a tower or step from day to day to
see what you did, and share it as a picture. The phone apps draw it from
one corner. A workout counts on the day it started. **Edit workout** can move a workout to another day and start time
(picked on a small calendar, typed as 6:30 pm or 18:30, never in the
future), so one logged late goes on the day it was; the summary after you
finish links to it. **Log a past workout** is for one you did without
tracking it: a past day with nothing on it offers **Log a workout**
(**Log another** under a day's workouts, and a row in Progress). It starts
on that day at your usual time and length, empty or copied from My
workouts, with last time's numbers in grey (a box left blank counts as its
grey number), and Save adds it to your log.
**Share this month** sends the totals in a few lines, never which days you
went. Warm-ups never count; months are by this device's calendar.

**Muscle map** (Exercises, or from the recovery map): the same athlete to
turn with a finger, in a browser and in the phone apps. Tap a muscle to see
when you last trained it and what trains it.

**Recovery map** (Progress): the body, front and back, each muscle in a
heat colour for how long since you last trained it as a main muscle (deep
red today, orange yesterday, amber 2–3 days, a faint warmth for 4 or more,
the body's grey if it's not in your log), with the same as a list. Warm
colours only, no green: it shows what you've trained, not whether a muscle
has recovered. The body figure here and in the workout builder is drawn
with depth: the body under the muscles, each muscle shaded from its top, a
shadow under the feet, and a picked muscle glowing.

**Progress photos** (Progress, or Profile → Training): pictures of
yourself kept on the device only (files in the app's documents folder on a
phone, the browser's Cache Storage on the web), never uploaded, not in your
account, not shown to GymPal. Each is made 1,200 pixels across at most and
saved afresh as a JPEG, without the original's details of where and on
what it was taken. Hidden each time the screen opens until you tap **Show
them**; **Then and now** puts the first beside the latest.

**Body weight and measurements** (Progress → Your body, free): a weigh-in a
day, and **Body measurements**: waist, chest, hips, neck, shoulders, upper
arm, forearm, thigh and calf (in centimetres, or inches where weights are in
pounds) and body fat %, each with where to put the tape. The form shows the
ones you take (waist, chest, upper arm and body fat to start), with the
rest a tap away (**6 more measurements**). Type any of them for today (the latest of each shows as a guide; measuring one again today
replaces it); the latest of each shows with how it's changed over about a
month, said as it is and never as better or worse; tap one to chart it;
every day you measured is listed, to delete one. Values no body measures
(a waist of 8 cm) are refused with the range. Kept on this device only,
like your weight and photos: never uploaded, not in your account.
**Export as CSV** puts your weigh-ins and measurements in one file, a row
a day, in your units.

**Training programme** (Templates, Home or Profile → Workouts): pick a
goal (Strength, Build muscle or General fitness), 2, 3 or 4 days a week
and 6, 8 or 12 weeks, and GymGO plans them, taking turns through the
programme's days (`apps/mobile/src/lib/programmes.ts`). It shows the week
("Week 3 of 8"), this week's workouts done and the next day, which Home
offers as **Up next**. Every fourth week is easier: half the sets, about
10% lighter. The rule for weight is shown to everyone (when every set
reaches the top of its range, add 2.5 kg or 5 lb); with Pro, each exercise
shows exactly what to lift next, as in a workout, and **Ask GymPal to
adjust it** answers from your training log. **Swap** changes an exercise
for the rest of the programme. The programme is kept on the device; its
workouts go to your log.

- **Supersets and circuits.** In the builder or during a workout, an
  exercise's ⋯ menu has **Superset with…**: pick any other exercise and it
  moves beside this one. **Add another to Superset A** makes it a circuit
  (three or more), and **Take out of Superset A** takes one out. You do
  one set of each in turn: the rest timer starts only once each has had
  its set, for the longest of their rests, and not after the last round.
  Saved workouts keep them.
- **Reorder exercises.** From an exercise's ⋯ menu in a workout, the
  builder, or a past workout you're logging or changing: every exercise in
  a list, to drag by its handle into a new order while the others glide
  out of the way. **Done** keeps it. Dropped between two of a superset, an
  exercise joins it; dragged away, it leaves. With a keyboard, each row
  has up and down buttons; a screen reader on a phone has Move up and Move
  down.
- **Add several at once.** The exercise picker's rows are ticks: tick as
  many as you like, untick one from its chip, then **Add 3 exercises**, or
  **Add as superset** (two) or **Add as circuit** (more) to put them in
  back to back as one group, in a workout or the builder.
- **Can I do my workout here?** (a gym's page, signed in): one of your
  saved workouts checked against what the gym is known to have, from its
  own list and members' equipment reports. Each exercise is **there**,
  **missing** (members say what it needs isn't there) or **not known**
  (nobody has said; never counted as "no"). For one that isn't there, a
  **Swap** the known kit allows; **Start it here** starts the workout at
  that gym with the swaps you chose.
- **An exercise's menu.** The ⋯ on an exercise in a workout in progress
  can **Reorder exercises**, make a superset (a line down its cards' edge
  shows the group), **See history**, **Replace
  exercise** with any other (moves for the same muscles first; only before
  a set is ticked) or **Remove exercise** (it says first if ticked sets go
  with it). The pencil beside the workout's name renames it, except a
  template's or programme's day, whose name finds the next day.
- **Kinds of set.** Tap a set's number to make it a **warm-up** (W), a
  **drop set** (D) or a set **to failure** (F), or back to an ordinary one,
  or **Remove set** to take out that one set.
  Warm-ups are left out of records, the weight lifted, set counts, muscle
  balance, the recovery map and "last time", rest a minute at most after
  them, and never ask for an RPE; a drop set follows the set before with
  no rest. Ordinary sets are numbered among themselves (W, W, 1, 2, D).
  Summaries say which sets went to failure or were drops and how many
  warm-ups came first ("100 kg × 5, 5 · 80 kg × 8 (drop) · 4 warm-ups").
  With Pro, **Warm-ups** on a barbell exercise adds the bar for 10, then
  about 40%, 60% and 80% of your working weight for 5, 3 and 2 (your gym's
  plates, if you've set them), before the first working set; asking again
  replaces the ones not done yet. With dumbbells or on a machine it adds
  two, about 50% for 8 and 75% for 4, rounded down to 2.5 kg (5 lb) for
  dumbbells or 5 kg (10 lb) for a weight stack. Profile → Workouts →
  **Warm-ups** makes that **Quick** (the bar, then about 60%; 60% alone
  with dumbbells or a machine) or **Thorough** (the bar, then about 30%,
  50%, 70% and 85%; 40%, 60% and 80% otherwise); the plate calculator's
  ramp follows it.
- **Holds, cardio and carries.** A plank, wall sit, hollow hold, rower or
  bike sprints is logged by **time**: type "1:30" (or "90"), or tap ▶ for
  a **stopwatch** on that set and tap again to stop, which puts its time in
  and ticks it. With a target (last time's, the set above's or the plan's)
  the stopwatch counts down to it, beeps at 3, 2 and 1, buzzes at zero and
  then counts on in green. It first counts you in, 3, 2, 1, to get into
  position (Profile → Workouts → **Count in timed holds** switches that
  off); stopping it during the count-in ticks nothing. On a rower the **metres**
  can go beside the time ("250 m in 0:52"), and on a treadmill or air bike
  the distance in **km** or **mi** (Profile → Workouts → **Distance**; miles
  to start where roads use them, and a bare number too big for the unit,
  such as 2000, is read as metres), or be left blank; the finish screen and
  the exercise's page then give the **best pace** (a rower's split per
  500 m, a treadmill's or bike's per km or per mile). A plank, side plank,
  wall sit or hollow hold (and a timed exercise of your own) can take a
  **weight** beside its time, blank for none ("10 kg · 45 s"). A farmer's carry is logged by the weight carried and
  **metres**. A blank one stands for last time's at the same place, else
  the set above, else the plan. They have their own records (**Longest
  yet**, **Furthest yet**) and chart, add nothing to the weight lifted, and
  show everywhere a set does ("Plank 1:15, 1:00"); the CSV has seconds and
  metres columns at the end. The top of a workout says the weight lifted so
  far.
- **Workout settings** (Profile → **Workouts**): the rest for exercises
  you add (each exercise's own, or none, or 30 s to 5 min), **Start rest
  after each set**, **RPE on sets**, **Last time from the same workout**,
  **Count in timed holds**, **Scroll to the next exercise** (after an
  exercise's last set, and between a superset's exercises, the page brings
  the next one up), **Warm-ups** (Quick, Standard or Thorough), **Weight**
  (kilograms or pounds; your country's to start), **Body measurements**
  (centimetres or inches; to start, inches where you weigh in pounds),
  **Distance** (kilometres or miles, for a treadmill or bike), **First day
  of the week** (Monday, Sunday or Saturday: the calendar, weekly bars,
  week goal, streak and year in review count weeks from it) and **Keep
  the screen on**. Kept on this device.
- **Return moves through a set** (a keyboard's Enter, Android's Next):
  weight, then reps, then it ticks the set and goes on to the next one
  still to do (straight to the reps on a body-weight move). An iPhone's
  number pad has no Return key.
- **RPE** (Profile → Workouts → **RPE on sets**, off until you switch it
  on): a ticked set asks how hard it was, 6 to 10 in half steps, each
  said in reps you had left (10 is nothing left, 8 is two more). It shows
  in its own **RPE** column beside the reps, as a number, or a dash on a
  done set without one; tap it to change or clear it. A warm-up has none
  (making a rated set a warm-up drops it). Kept with the set, in the CSV
  and in what GymPal sees when you let it use your log.
- **Notes on an exercise** (free): **Note** under an exercise in a
  workout, or **Add a note** on its page, pins a line or two to it ("seat
  on 4, grip just outside the rings"), shown in a tinted box each time you
  do it and on its page; tap it to change it, blank removes it. Up to 200
  characters (the last 50 counted down as you type), kept on this device
  only, like your gym notes.
- **Rest per exercise.** **Rest** beside an exercise in a workout picks its
  rest for this workout: off, or 30 s to 5 min. The plan line and the
  timer follow; a superset still rests for the longest of its exercises.
- **Quick log** (`src/components/QuickLog.tsx`, `src/lib/quickLog.ts`): a
  line at the top of a workout takes a set as you'd say it ("bench 80 for
  8", "3x5 at 100", "plank 45 seconds", "same again") and logs it, with
  Undo. A line that could mean two things asks instead.
- **Search everything** (`src/components/CommandPalette.tsx`): ⌘K or Ctrl+K
  on the website, or Search in the sidebar, for pages, settings, exercises,
  workouts, gyms, places and quick sums ("225 lb", "1rm 100x5").
  It answers questions about your own log too ("best bench this month",
  "chest sets last week"; `src/lib/askLog.ts`), also from Progress.
- **Finish with no signal** (`src/lib/outbox.ts`): the workout is saved on
  the device, shows in your log, and is sent when there's a connection.
- **Rest timer.** Ticking a set starts the rest the plan calls for (90 s,
  say), in a glass bar at the bottom with −15, +15 and Skip, and what's
  next under it ("Up next · Barbell bench press, set 2 · 70 kg × 10": the
  weight and reps once typed or set in the saved workout). **Start rest**
  under the workout's name starts one any time (as long as the next
  exercise's), and with **Start rest after each set** off, that's the only
  way one starts. An exercise you add rests as long as your default. The phone
  buzzes when it's up. With the phone locked or GymGO in the background, a
  notification says "Rest's up" and what's next (the phone asks once
  whether GymGO may send notifications; it's scheduled on the phone, not
  sent from a server). Not in a browser, and not a Live Activity on the
  lock screen: that needs a build made for the App Store, which Expo Go
  can't run.
- **The screen stays on** while a workout is open, so the phone doesn't
  lock between sets (unless **Keep the screen on** is off).
- **Left open overnight?** If nothing changed for over an hour, the workout
  is logged as ending at your last change, not when you tapped Finish.
- **Sets not ticked?** Finish says how many won't be logged; tick the ones
  you did, or tap **Finish anyway** to save what you ticked.
- **Last time.** Beside each exercise: what you did the last time you
  logged it ("135 lb × 10, 10, 9"). On a body-weight move (a push-up, a
  pull-up, a bench dip) a weight is what you added, so it reads
  "+10 kg × 8" there, in Previous (which copies it in), the aim, summaries
  and a workout's page.
- **Assisted moves.** An assisted pull-up, chin-up or dip (on an assisted
  machine, which takes some of your weight) has a **HELP** column for how
  much the machine gives. It reads "−20 kg × 8" in Last time, Previous,
  summaries and a workout's page, and less help is the record (**Least help
  yet**). The aim takes 5 kg (10 lb) of help away once every set reaches
  the top of its reps, then "Try it with none". The exercise's page charts
  the least help each day, lower being better. A set with the help left
  blank is done at body weight.
- **Plates.** On barbell exercises, **Plates** shows what to load on each
  side of the bar for the weight you typed (45, 35, 25, 10, 5 and 2.5 lb
  plates, or 25 down to 1.25 kg), and says if standard plates can't make it
  exactly. In a browser the loaded bar is in 3D, plates in each weight's
  colour with its number on: drag it round, and only the plates that change
  slide on and off (the phone apps, and a browser without WebGL, draw it
  flat). Also in Progress → Plate calculator. Its **Bar** is 20, 15 or
  10 kg (45, 35 or 25 lb) or **Other**, typed (up to 50 kg or 110 lb), kept
  for next time and used for a barbell's warm-ups and the strength page.
- **Records.** A set that beats your best turns gold as you tick it, with a
  trophy by its number, a buzz and the record sound (a screen reader says
  which record). Finish, and GymGO tells you which records you broke:
  heaviest weight, strongest set (by estimated one-rep max), biggest set
  (weight × reps: 80 kg × 12 beats 100 kg × 5), or most reps on a
  body-weight exercise. Each exercise's page also lists **Records** (the
  biggest set, the most in one session, every working set added up, and
  the most reps at body weight) and **Rep records**: the heaviest you've
  lifted for each number of reps up to 20, leaving out any a heavier set
  for more reps has beaten (100 kg × 5 makes 95 kg × 3 no record). Its
  tiles also count every set, rep and kilogram you've done of it and say
  when you last did it, each line of **Every time** names the workout and
  opens it (a trophy marks the ones that set a record; the latest 20, then
  **Show older**), and **Record history** lists each record it's broken, newest
  first, with the set and the workout. The finish screen shows the
  **muscles worked**, as a workout's own page does. Only against your own earlier sessions: the first
  time you log something is a starting point, not a record. A broken record
  gets confetti (none with Reduce Motion on) and a **record card** to share
  as a picture: the exercise, the set and the day.
- **How far back a chart looks.** Once there's more than 3 months to show,
  an exercise's chart (Pro), the body weight chart and Body measurements'
  chart can show the last **3 months** (where they open, when that holds
  two days or more), the last **Year**, or **All time**. A choice that
  would show the same as a wider one isn't offered.
- **Read a chart.** Tap a chart, or drag across it, to mark a day and see
  its value and date; tap it again to go back to the title. On an
  exercise's chart, **Open workout** opens the workout that day's best came
  from.
- **Import workouts** (Progress): bring your log from another workout app
  as the CSV file it exports, or from GymGO's own export. The file is read
  on your device and shown first: how many workouts, from when to when,
  and what each exercise became ("Bench Press (Barbell)" is Barbell bench
  press; one GymGO doesn't list keeps its own name). Workouts already in
  your log are left out, so choosing the same file twice adds nothing. A
  file that doesn't say its weights' unit asks which it is. A browser
  uses its own file chooser and the phone apps the phone's (an older app
  build without it says to update, or use gymgo.site).
- **Export your log** (Progress): a CSV with a row for every set (its
  type, ordinary, warm-up, drop set or failure, and its RPE), for
  Excel, Numbers or Google Sheets; on a phone it's a real file for the share
  sheet. Apple Health and Google Fit can only be connected from a build made
  for the App Store or Play Store (HealthKit needs its own entitlement),
  which Expo Go can't run, so the CSV is the way to take your log elsewhere
  for now.
- **Progress** (Profile → Progress): weeks in a row you've trained,
  workouts this week, your records for every exercise, and every session,
  under a heading for each month with its totals (workouts, time, sets,
  weight), each of which you can open, **edit** or delete. **Search your
  workouts** finds them by name, gym, your note or an exercise. The
  summary after you finish says which workout it was ("Your 25th
  workout"). **Recent records** lists the latest records you've broken
  across every exercise; **Your records** sorts by Most done, Recent or A
  to Z. **Photos** on your own workout's page and the summary after you
  finish keep up to 4 pictures from it on this device only (never
  uploaded, never shown to friends); deleting the workout deletes them. While a workout's going, a bar at the foot of
  every other screen shows its name, its time and the rest you're on; tap
  it to go back. Edit changes a logged
  workout in place: its name, how many minutes it took, kg or lb, and
  every set (weight, reps, kind, RPE), with sets and exercises added or
  removed. A set left blank is named rather than dropped, at least one set
  that isn't a warm-up has to stay, and the server checks the change as it
  checks a new workout. Records, totals and charts follow, since they're
  worked out from the log. The day and start time can change too (picked
  on a small calendar and typed), never into the future, and the exercises
  can be moved up and down into the order you did them.
  Leaving with changes not saved (Cancel, back, a swipe, closing the tab)
  asks **Discard your changes?** first; Save doesn't.
- **Notes.** After Finish, **Add a note** under the summary ("left knee a
  bit sore", "new shoes"); a workout in Progress shows its note's first
  line, and opening it lets you change or clear it. Up to 500 characters,
  kept on your account, in Download your data and in the CSV.
- **Exercises** (Profile → Exercises): all 96 moves GymGO plans, by the
  muscle each mainly trains, with a search by name or muscle and filters
  for kit (body weight, dumbbells, barbell, cables, machines; **Yours**,
  once you've made some) and muscle.
  The search also knows other names ("RDL", "military press", "star
  jumps", "skullcrusher"), the kit typed ("db", "cable") and plurals
  ("curls"), here, in Add an exercise and in the builder; the same other
  names match moves in an imported file (lib/exerciseNames.ts).
  Each opens its page: a 3D athlete doing it, working muscles lit (**Slow**,
  **Turn**, pause; on iPhone and Android too, drawn flat where a phone can't
  do 3D), how to do it (its moving icon and cue), what it
  works and needs, swaps for the same muscle, and your sets. **Your own**
  heads the list (Pro: see "Your own exercises" above), and **Done most**
  shows the ones you do most.
- **Weekly goal and calendar.** Pick how many workouts a week you're aiming
  for (kept on the device); Progress shows this week against it, the last
  12 weeks a square a day, and a dot under each week you met it. Home shows
  the week in one line once you've logged a workout.
- **Your medals.** Each milestone below is a medal, bronze to midnight, with
  GymGO's logo cut into it: in a browser a 3D one that spins, the day you
  earned it on its back. Ones ahead fill as you near them, a workout that
  earns some shows them as you finish it, and any can be shared as a picture.
- **Milestones.** Workouts logged, your longest run of weeks in a row,
  records broken and sets logged, each with the steps you've passed and
  how far to the next. All counted from your own log.
- **Focus mode** (**Focus** at the top of a workout, `src/app/focus.tsx`): one
  set at a time, full screen. The athlete doing the move, the weight and reps
  to press up and down, then the rest as a clock you can read from the rack.
  It works on the same workout as the list and fills in the same numbers
  (`src/lib/focusSet.ts`).
- **Guided warm-up** (**Warm up** before a workout's first set, or Profile →
  Tools): 4 or 7 easy moves with no kit, chosen for the muscles you're about
  to train (`src/lib/warmUp.ts`), run by a clock.
- **Goals** (Profile, Progress, or **Set a goal** on an exercise's page):
  pick a lift and a target and see what's left, from the sets you log
  (`src/lib/goals.ts`). Free: one at a time. Pro: up to 20, about when you'd
  get there from a straight line through your last 12 weeks, how unsure that
  is, and the sets that mean you're ready. No line, no date: it needs four
  days over three weeks, and stops guessing once you've left a lift for
  three. Kept on this device.
- **Check-up** (Profile or Progress): your last 4 weeks against the 4 before
  (`src/lib/checkup.ts`). Free: how many lifts are going up, steady or down,
  and one finding. Pro: all of them (what's levelled off, muscles that
  dropped out, how your sets hold up), what to try, and each lift's change.
- **1-rep max** (Profile → 1-rep max): type a set you've done (weight ×
  reps) for your estimated 1-rep max, by the same formula Progress uses
  (Epley; none past 12 reps), and 90%, 80% and 70% of it. Tap a row for the
  plate calculator.
- **Interval timer** (Profile → Interval timer): Tabata (20 s on, 10 s off,
  8 rounds) and EMOM (every minute on the minute, 10 rounds), with a big
  clock, a count-in, a buzz and a sound at each change and on the last
  three seconds of each, and the screen kept on while it runs.
  It reads the clock rather than counting ticks, so pausing or switching
  apps doesn't make it drift.
- **Share a workout.** After you finish, **Share this workout** sends a
  few lines (what, how long, sets, weight, records) through the share sheet;
  never the gym or the place. In a browser with no share sheet (most on a
  computer) they're copied to paste anywhere, and it says so. Sharing a
  gym, your collection or your friend code works the same way.
- **Pounds in the US**, kilograms elsewhere; switch before you type the
  first weight. A blank weight is body weight, never zero.

A workout in progress is kept on your device as you go, so closing the app
between sets loses nothing, and Home shows **Back to your workout**. It's
saved to your account when you finish, so logging needs a (free) account.

**Empty workout** (the Workout screen) starts one with nothing planned,
named for the time of day ("Evening workout"), with the exercise picker
open; add exercises as you go and rename it with the pencil. **Add an
exercise** lists your **recent** exercises first, with how each went last
time, before moves for the muscles you're training; chips under the search
narrow it to **body weight, dumbbells, a barbell, cables or machines**. A workout that didn't
come from My workouts can be kept there from the finish screen (**Save to
my workouts**, Pro), then put in a folder. In Progress
→ History, a trophy on a workout counts the records it broke, and
**Open** shows its own page: every set, the muscles it worked, **Do it
again** (the same exercises and sets, at the same gym) and **Save to my
workouts** (Pro). Calendar opens the same page.

With **Pro**, each exercise in Progress has a chart over time of your
estimated one-rep max, heaviest weight, best set (weight × reps), the
weight lifted that day or the reps that day (a point a day: the day's best
for a best, the day's total for a total), and while you train each exercise shows **Aim**:
what to lift next, by double progression. Keep the weight until every set
reaches the top of the rep range, then add the smallest jump (5 lb or
2.5 kg) and start again at the bottom. It's worked out from your own last
session, and says why. Pro also adds **muscle balance** to Progress (your
sets for each muscle over the last 4 weeks, 3 months or year, against the
same span before, on a body map, with any muscle's sets week by week, and
the muscles you've missed), **main exercises** on Progress (your main lifts,
the three you log most until you choose, each with its latest best and a
small line of it), **warm-up sets** on the plate calculator (the bar, then about
40%, 60% and 80%, with the plates for each), and **your own notes** on each
gym's page, kept on the device.

Pro's extras for training:

- **1-rep max**: the whole table from 100% down to 50%, each rounded to what
  you can load and with the plates for each side (your gym's plates, if
  you've set them), and what you could lift for 2 to 12 reps.
- **Your own interval timers**: set the work, rest and rounds, and keep up
  to ten on the device. On Free the settings show, locked.
- **Streak freeze**: a missed week doesn't end your weeks-in-a-row, once a
  calendar month, as long as you trained the week before it. Progress says
  which week it covered; the frozen week keeps the run going but doesn't
  add to it. On Free, Progress says when one would have kept your run.
  Milestones' "longest run" still counts only weeks you trained.
- **Profile ring**: your picture, or initial, ringed in your accent on
  Profile and Account (Rainbow's and Camo's paint too).

A gym that says **Call first** also lists **what to ask** when you call:
one question for each thing GymGO hasn't confirmed, for free.

**Collect gyms.** At a gym, open its page and tap **I'm here**: GymGO
takes one location fix, checks on the phone that you're within about 150 m
of the gym, and adds it to your **collection** (Profile → Collection). Each
day you check in again is a visit, and the gym's card climbs from Bronze to
Silver (3 visits), Gold (10) and Platinum (25). The collection counts your
gyms, cities and countries and earns badges. **Next to collect** lists the
four nearest gyms you haven't collected yet (near you, or near where the
search is; within 50 km), so there's always a next card to go after.

**Sets.** Collecting in a suburb starts its **suburb set**: every gym
GymGO lists there (2 to 15 of them; real gyms not known to have closed,
plus any you collected before one closed). A **city set** is 10 gyms in
one city, or all of them if GymGO lists fewer. Collection shows each set
still going (how far, and the gyms still to collect), closest to finished
first, and a gold-framed **reward card** for each one you finish, with the
day you finished it. The check-in that finishes a set says so and shows
its reward card, and finishing one earns the **Local hero** or **City
collector** badge. Sets are worked out from your collection and the gyms
this device knows, so they're the same on every device with the same gyms;
nothing extra is stored.

**Sounds.** GymGO has its own sound effects, made from scratch for it
(`apps/mobile/scripts/make-sounds.mjs` writes them; nothing is sampled
or licensed): soft marimba and bell tones and warm chords, each swelling
in rather than starting with a click. They're kept for the moments worth
a little thrill. Checking in plays an airy scan, then a warm ding-ding as
the gym is collected, then the card's reveal in two layers that always
agree: its **rarity** says how big (two notes for Common, up to a run, a
chord and a shower of glitter for Legendary) and its **gem** says how it
sounds (a warm low bell for Ruby, shimmering glass for Sapphire, a marimba
trill for Emerald, a swelling chord for Amethyst, golden bells for Topaz,
water drops for Aquamarine, a music box for Rose quartz, a deep gong for
Onyx). Foil adds glitter on top, and a check-in that finishes a set gets a
blooming chord. A new personal record has a short fanfare, and the
interval and rest timers keep their cues so you can train without watching
the screen. Buttons make no sound at all: their haptic is enough. With
Pro, **Arcade** (picked in Appearance → Sounds) plays the check-in,
record, set and timer sounds as chip tunes instead: square waves and a
triangle bass, as an old games console made them, but built only from
harmonics under 5 kHz so they never fizz; the cards keep their own sounds.
They're off with **Sounds** in Profile → Settings (separate from Haptics). On a phone they
follow the silent switch and play over your music without stopping it;
in a browser they start once you've tapped the page, as browsers require.

**Share a card.** Tap a card in your collection to see it big, then
**Share as a picture**: on a phone it goes to the share sheet (Messages,
Instagram, Photos); in a browser it's shared where the browser can share
files, or saved to your downloads, on the page's own background (a dark
card isn't put on white). On a card's own page you can also tilt the card:
drag across it, or move the mouse over it. The new-card pop-up has **Share card**
too, and a finished set's reward card opens and shares the same way. The
picture shows what's on the card, never the days you went.

**Friends and leaderboards** (signed in; Collection → Friends or
Leaderboard, or Profile). Everyone has a **friend code** like `K7QM-2XPH`:
send yours, add theirs, and once they accept you can see each other's cards
(as their phone draws them) and totals, never the days anyone trained.
Open a friend to **invite them to train**: pick a gym (your saved ones, then
gyms either of you collected), a day this week and a time, and add a note;
they answer "I'm in" or "Can't" on their Friends screen, and either of you
can take it back. Unfriending removes the invites between you. The
**leaderboard** ranks by gyms collected, then visits, for every gym or just
the city you're searching. **Everyone** lists only people who switched on
"Be on the public board", by display name; **Friends** is you and your
friends. Adding friends is limited to 20 codes a day, so codes can't be
guessed.

**Feed** (sidebar → Feed, Profile → Friends, or the Friends page): your
friends' workouts, newest first, each a card with its time, volume, sets,
records and exercises, to **like** and **comment** on. Open one for every set,
**Do this workout** (it becomes a workout to start, with your own weights) and
**Head to head** (Pro: your best lifts beside theirs). Sharing your own is off
until you turn it on; friends never see your notes, and see the gym only when you tag one; hide any
one workout from its page, or with **Hide from friends** as you finish it. Who liked or commented on yours shows at the top.
While you train, each set shows **Previous** (last time's set at the same
place; tap to copy it in). In a saved workout, last time means the last
time in that workout ("Last time in this workout"), so Push day's bench
press isn't Upper body's; Profile → Workouts → **Last time from the same
workout** switches that off. And a finished workout is **compared with the last
time** you did it. A workout can be **tagged with its gym** (the chip under its title while you
train, or Edit workout later), a friend's page lists **their workouts**, and a
workout's page shows its **muscle split**. **Profile → Your workouts** is
your own as friends see them, with your last twelve weeks as bars (time,
volume or reps). A friend's workout can be **saved to My workouts** (Pro), and
your own **shared as a picture** (from its page, or as you finish).
`docs/FEED.md` has the details, and the Privacy Policy wording it needs.

Each gym is a **trading card** with a rarity rolled by luck: every day you
check in rolls it (Common 60%, Uncommon 25%, Rare 10%, Epic 4%, Legendary
1%) and the card keeps its best roll. Each card also has a random **gem**
(Ruby, Sapphire, Emerald, Amethyst, Topaz, Aquamarine, Rose quartz or Onyx)
for its badge, and 1 in 16 is **Foil**. Each rarity has its own card
shape and metal: rounded steel for Common, cut green corners for Uncommon,
notched blue for Rare, scooped purple with a second line for Epic, and for
Legendary scooped gold with a raised crest, a crown, studs and a rainbow
line. The card's face and picture box take the colour of the gym's own logo
or website icon (read from its pixels, never picked for it), or the gem's
when the logo is black, white or grey. Epic, Legendary and Foil cards
catch the light; Legendary ones sparkle. Collection can show one rarity at
a time, with how many of each you have, and a card's own page says where
its colour came from. A new
card, or a visit that upgrades one, is revealed in a pop-up over the page:
the card flips in over a glow of its gem's colour. The odds are
shown in the app, which says rarity is luck, not a rating of the gym, and
nothing about it can be bought. The frame is decoration around the gym's
own logo or a member's photo; a gym with neither still says "No photo
supplied". Home says so when you're at a
gym you haven't checked in at today. Your position is only compared, on
the phone, never sent or kept. **Signed in, the collection is on your
account too**, so your cards and visits follow you to your other devices:
each copy is merged into the other, never overwritten, so a check-in made
offline or on another device is never lost (one made while the server
can't be reached is sent the next time it can be). A collection from before
GymGO needed an account is added to the account on signing in. The top of the
collection says which (synced with your account, or on this device only).
**Delete all collection data**, at the foot of the collection and in
Account → Your data, clears every card, visit, roll and badge, on the
device and on the account, after a warning that says exactly what goes;
the account remembers the deletion, so a device that was offline at the
time drops its old visits instead of bringing them back. Signed in as the dev Pro account
(below), the button says **Collect** and works from anywhere, so you can
try the collection without going to gyms.

Tap any gym to open its own page, with share, compare and save at the top.
On the map, a gym opens in a pop-up card; its **⤢** button (top right)
expands it to the full page, as Google Maps does, and the **⤡** button there
shrinks it back onto the map with the gym still open.
It opens with the gym's logo (a chain's free logo, or the icon from the
gym's own website; see below) and its photos. On an iPhone, press and hold a gym card on Home for a preview
and a quick menu.

Buttons and rows use proper symbols rather than emoji: Apple's SF Symbols on
iPhone, Google's Material Symbols on Android and in the browser, and
Phosphor's two-tone icons in the tab bar and section headings. So a phone
button shows a handset, directions an arrow sign, and so on, drawn the way
the rest of the phone draws them.

Country flags are Google's **Noto 3D** pictures, the same on every phone,
computer and the website (Windows draws flag emoji as two letters): in the
country list, on each city button on Home and its country headings, on
collection cards and on completed sets. They're in
`apps/mobile/assets/flags`, under the SIL Open Font License 1.1
(`assets/flags/LICENSE.txt`), and credited on Profile. To make them again,
run `node scripts/noto-flags.mjs path/to/noto-emoji` in `apps/mobile`
against a clone of github.com/googlefonts/noto-emoji.

### Where you are

GymGO opens where you are once you've allowed location. It never asks on
its own when it opens (Apple's guidance: no permission requests at launch
unless the app can't work without them); it asks where it's needed and the
reason is plain: **Near me**, the map's locate button, **I'm here**, and the
welcome tour's "Find gyms near you?". It asks for your **precise**
position (full GPS accuracy, not rounded), so distances and the blue "you
are here" dot are right. The position stays on your device, in memory, for
the search: it is never saved, and never sent to the GymGO server or anyone
else. If you've only allowed approximate location (iPhone's "Precise: Off",
or Android's "Approximate"), GymGO says so, because distances will be off.

**Location can be switched off** in Profile → Settings. Then GymGO never
asks the phone where you are, not even whether it's allowed, and forgets
the position it had: you search a place instead, and Near me, checking in
and saying how busy a gym is say that location is off and where to turn it
back on. It stays off on that device until you switch it on again.

If you're outside the cities GymGO carries, anywhere in the world, it
opens "Near you" on where you are and offers **Search this area**; nothing
is read from the map until you tap it. Until then the country and clock
there are the phone's own (its time zone, and the nearest of the world's
big cities on that clock), so a border nearby doesn't fool it, and the
search then brings the map's own answer. Tapped, it asks the server for the
whole map tiles around you, not your position: a block about 30 km across,
exactly the same request for anyone in the same 11 km tile. Your precise
position never leaves the device; it's used there to sort by distance.
Before you've chosen a country, it opens on the nearest city it carries.

### Emails, classes and facilities (free)

Some gyms' OpenStreetMap entries also list an email address, sports or
classes (yoga, swimming, boxing…) and facilities (pool, sauna, showers,
step-free entrance). Where they do, the gym's card shows them under
**Facilities & more**, labelled as mapped by volunteers. Anything not listed
is unknown, never a no. So far that's 35 emails, 59 gyms with classes and
31 with facilities, all in the US data.

### Cities

- **Melbourne**: 23 researched gyms, with prices and hours from each gym's
  own website where it publishes them, plus 40 more from OpenStreetMap
  (map-only, like the cities below). The map's copies of the researched 23
  are left out, so none shows twice.
- **7 more Australian cities**: Sydney, Brisbane, Perth, Adelaide, Canberra,
  the Gold Coast and Hobart, and the rest of Melbourne: every gym
  OpenStreetMap has across each city's suburbs (up to 30 km out), 1,256 of
  them. Like the US cities below, these are **map-only**: no prices, guest
  hours or machine lists yet, so every one says **Call first**. Distances are
  in kilometres and money in A$. The search box knows each city's suburbs
  too (Burwood East, Castle Hill, Joondalup and so on).
- **Gyms from their own websites**: all 76 open **Revo Fitness** gyms (WA,
  SA, Victoria and NSW, including those that used to be Crunch Fitness in
  Victoria) and **T1 Fitness** in Burwood East, read from each operator's
  own site, with the address, map position, phone and, for Revo, the 24/7
  member hours they publish. Each links to its page, and they show as open
  because the operator lists them. Revo gyms still to open (Knox, Busselton
  and five more) are left out until they do. `pnpm --filter @gymgo/au-data
  operators fetch <dir>` then `operators build <dir>` refreshes them.
- **40 US cities**, GymGO's main market: New York, Brooklyn, Los Angeles,
  Chicago, Houston, Miami, San Francisco, Oakland, San Jose, Seattle,
  Portland, Boston, Austin, Dallas, San Antonio, Denver, Salt Lake City,
  Phoenix, Las Vegas, Washington DC, Baltimore, Philadelphia, Pittsburgh,
  Atlanta, Charlotte, Raleigh, Nashville, Orlando, Tampa, New Orleans,
  Minneapolis, Detroit, Cleveland, Columbus, Indianapolis, Kansas City,
  St. Louis, Sacramento, San Diego and Honolulu, with 1,044 real gyms between
  them. Search a city, a neighborhood, a state ("Texas", "TX") or a ZIP code
  ("10001"). These are **map-only**: names, addresses, phone numbers, websites and sometimes
  opening hours, from OpenStreetMap. There are no prices, guest hours or
  machine lists yet, so every one says **Call first**. Distances are in
  miles and money in dollars there.
- **15 European cities**: London, Paris, Berlin, Madrid, Barcelona, Rome,
  Milan, Amsterdam, Dublin, Lisbon, Vienna, Munich, Stockholm, Copenhagen and
  Zurich, with 600 real gyms between them (the 40 nearest each centre), and
  the districts the search box knows there, under their local names.
  **Map-only**, like the Australian and US cities: every one says **Call
  first**. Distances are in miles in London and kilometres elsewhere.
  Members can report what a visit cost in the local currency (€, £, CHF,
  SEK, DKK).
- **Every other country**: choose any country and GymGO opens on its
  capital (or where you are) with **Search this area**, which reads the
  gyms around it from OpenStreetMap when you tap it ("Looking for gyms
  around Tokyo…"). Home lists your country's biggest cities (up to twelve,
  from GeoNames: Osaka, Toronto, São Paulo…), and the search box suggests
  them as you type; their gyms are read from the map when you tap Search
  this area there. Like the cities above, these are **map-only**.
- **Demo mode** (Profile → Preferences, off to start): invented gyms in inner
  Sydney that show every case GymGO handles, from "Good to go" to "Not a
  fit". Turning it on hides every real gym, and turning it off hides every
  invented one, so the two never share a map: the demo gyms sit on the same
  streets as real Sydney ones.

Search a city ("Brisbane", "New York", "NYC", "Philly"), a suburb or
neighborhood ("Fortitude Valley", "SoHo", "Capitol Hill, Seattle"), a
Melbourne suburb or postcode, or a gym by name ("Equinox", "snap fit"):
matching gyms are suggested nearest first, and pressing Enter on a name
opens the closest one. Visit times are
always on the searched city's clock.

### Build a workout

Tap **Build a workout** on Home, or **Build a workout here** on any gym.
Tap the muscles you want to train on the body (front and back; there's also
a plain list), or pick Push, Pull, Legs, Core or Full body. Once you've
logged a workout, the muscles you pick show when you last trained each
("Chest (yesterday)"), and **Fresh muscles** picks up to five of the big
groups you haven't trained for two days or more. Choose a goal
(strength, muscle, endurance) and a length (4, 6 or 8 exercises), and GymGO
builds a session: compound lifts first, sets × reps, rest, and a tip for
each. **Shuffle** for another version, **Share** to send it. Machine
taken, or not there? **Swap** on an exercise puts in another move for the
same muscle that the kit allows (done the same way: reps, a hold or a
carry), not already in the plan; each tap takes the next one along. Swap is
there in a workout too, on each exercise until you tick one of its sets.

From a gym's page it uses only the machines that gym publishes or that its
members have reported, and marks each exercise ✓ where the kit is
confirmed. Most gyms haven't published their machines, so for those it
offers a **typical gym** plan instead and marks anything not confirmed with
"?". It never claims a gym has a machine it hasn't been told about.

With Pro, **Save** keeps a plan in **My workouts** (Profile → Workouts), on
your account. A plan that's already there shows as Saved, so you don't get
a second copy. Each saved workout has a **Start** button in the list, and
the Workout screen, with nothing in progress, lists your latest ones to
start in one tap. Saved workouts stay, and can still be started, if Pro
ends. Sort them into **folders** of your own (the folder button beside a
workout, or Move to folder on its page): folders are listed A to Z, fold
away, and can be renamed or removed (the workouts stay). Moving and
renaming work on Free too, since they're tidying. Each says roughly how
long it takes ("6 exercises · about 40 min", as its page works it out), how often
you've done it, when last and, from twice, how long it usually takes you
("Done 3 times, last on 24 Nov · usually 52 min"). **Duplicate** (Pro) makes
a copy ("Push (copy)") in the same folder to change into a variation.
**Reorder** puts them in the order you want (drag the handles; a keyboard
or screen reader moves them up or down), kept on your account; one saved
later goes on top. Free too, as it's tidying. A saved workout's page (and
a shared one's) shows **Muscles it works**: each muscle's share of its
planned sets, on the body too. **Add note** on an exercise in Make your
own (or a split's day) keeps a note on it for that workout ("seat on 4",
up to 200 characters), shown on its page and under it while you train. A
**Weight** on an exercise there (optional, in your unit, kept in kilograms)
is what its weight boxes start from when you train it, ahead of last
time's; **Update Push to match** keeps it at the day's heaviest set, and
**Save to my workouts** from the summary keeps the weights you lifted. Its
page lists **every time you've done it**, with a chart of the weight it
moved each time, and an exercise's page lists the saved workouts it's in
(**In my workouts**). Where you rated your sets (RPE), each time on an
exercise's page shows their average.
Finish a saved workout differently (an exercise added or skipped, more or
fewer sets, a new order) and the summary offers **Update Push to match**
(Pro), saying what would change first.

**Share** on a saved workout sends its exercises as text with a **link**
(gymgo.site/routine?r=…, or the address you're on in a browser). The
workout is packed into the link itself: its name, exercises, sets, reps,
rest, supersets, notes, goal and muscles, and nothing about you or the
gym. Nothing is kept on the server for it. Exercises you made yourself
are left out (no one else has them), and the page says so after
sharing. Whoever opens it, once signed in, sees it as a saved workout
looks, and can **Start workout** (free) or **Save to my workouts** (Pro).
The link is read as strictly as the server reads a workout: GymGO's
exercises only, numbers within bounds, text kept short; a broken one says
"This link doesn't open a workout".

**Make your own** (the builder, or My workouts): a workout from scratch.
Name it, give it **notes** if you like (seat heights, cues: they show on
its page and at the top of the workout while you train it), add exercises with the picker (GymGO's and your own), then set
each one's sets (− and +), reps ("8", "8–10" or "30 s"; anything else is
said under it) and rest; **Target each set** gives each set its own
target and weight (a pyramid: 12, 10, 8 at 60, 70, 80 kg), in a row for
each set; the workout's page lists them and each set's boxes suggest them
while you train it, and **Use one target** goes back to one; each one's ⋯ menu reorders them, makes
supersets, replaces one or removes it. A
built plan's **Change** opens it there to do the same. **Start workout**
is free, like the builder; **Keep in My workouts** is Pro, and a kept
workout has **Change this workout** to change it in place. Leaving with
changes not kept asks first.

**Your own splits** (Templates → Make your own split, Pro): a name and up
to seven days, each a workout made as above. Kept on your account, listed
under **Your splits** above GymGO's templates, and taking turns the same
way: each offers the day after the one you did last, Home's Up next
follows it, and its workouts read "Push · My split" in your log. **Change**
on its card opens it again to change or delete it. A split can't take a
template's name, and the server checks each day as it checks a workout.

**Your own exercises** (Exercises → Make your own exercise, or "Not here?"
in the picker; Pro): a name, the one or two muscles it mainly works and up
to four it works second, what it needs (none is body weight), whether
it's counted in reps, for a time, by distance or in reps with help (an
assisted machine's, less help being better), how to do it, and which of GymGO's
moving icons it borrows (or a plain one). It's offered beside GymGO's
wherever you pick an exercise, has its own page with records and history,
counts in your muscle balance, recovery map and monthly report, and GymPal
calls it by its name. Deleting one keeps its name on workouts you logged
with it. It can't take one of GymGO's names.

### Accounts

**GymGO needs a free account.** Opened without one, the app shows only the
sign-in screen (on **Create account** for someone new to the device, on
**Sign in** for someone who has signed in there before), the legal pages and
Report a bug, so someone who can't get in can still say so. A link opened
while signed out, such as a gym a friend sent, opens once you're in. The
server answers only a signed-in session, apart from a short open list in
`isPublicRoute` (`apps/server/src/app.ts`): the health check, signing in and
up, resetting a password, the legal pages, bug reports, Stripe's callbacks,
Pro's prices and image files (phones and browsers load those without the
app's sign-in; each is reached only from a signed-in screen). A route added
later is closed unless it's put on that list. Straight after making an
account there's a **welcome**. First a story you scroll, in 3D in a browser:
through GymGO's logo to the world and its cities with gyms, a bar loading
up, a year of training as a city (an example, and it says so), and the logo
again, to **Hold to begin**. **Skip** is always there. Then the questions,
one thing in the middle of the page that each answer changes: the globe
turns to the country you pick; then a bar, or dumbbells and a mat, for a gym
or home (at home, tick the kit you have); the bar does your goal's reps at
its weight and pace, then loads up for how long you've trained; then your
week, each day you tap a tower as tall as the minutes you pick. Then what to
work (the body lights up where it will) and, while location is on, whether
to find gyms near you. Every question can be skipped, has its own buttons,
and is used: where the app opens, the workout builder's start, your weekly
goal. A key, a screen reader or a second short tap does what a hold does,
and with Reduce Motion nothing moves. On the website, someone's first visit
without an account gets the story, their country, then **Find a gym** or
**Build a workout**, once. Then **your first workout**, built from the
answers (lib/firstWorkout.ts): by GymPal, once per account, when it's on
(see GymPal below), else by GymGO's own builder, and the screen says which.
Someone new to lifting gets a set fewer of each, and no barbell or squat
rack yet at a gym; at home, only their kit. Start it now, or **Start later**
to keep it on Home as **Your first workout** (on that device, until it's
started or removed with ×). Last, on a free account where Pro is sold, Pro,
beside Free: its free trial when the account has one, with the day it ends
and the price that starts then, **Try Pro free** (the Pro screen) or **Not
now**. Behind the sign-in page are slow pools of soft colour (still with
Reduce Motion). The sign-up
page has a brand panel beside the form on a wide screen, and a password
strength meter (advice only; 8 characters is the rule). Each field keeps
its name in view (it rises above what you type), a slip in a common email
provider is offered as a fix ("Did you mean sam@gmail.com?"), and Caps Lock
is pointed out under the password on a computer.
On a free account, Home now and then shows a small reminder about GymGO
Pro (at most once every three days, never on your first day, after a short
wait; it goes away by itself, or with Not now).

Signing in again opens **Welcome back**: what's up next on your programme
or plan (Start begins it), a short recap of this week against your goal
(how many to go), your weeks in a row, your last workout and your
collection, then Continue (on to where you were going) or Start workout.

Your saved gyms follow you between your PC and your phone, and you can
write reviews. Accounts live in the GymGO server's database:
`apps/server/data/gymgo.db` on your computer, or `deploy/data/gymgo.db` on a
hosted server ([Put GymGO online](#put-gymgo-online-free-hosting)).
Passwords are stored only as a salted scrypt hash, and the commonest
breached passwords are turned down. Making an account needs the box ticked
for the [Terms of Service and Privacy Policy](#legal-basics); the server
records which version you agreed to.

Making an account asks **the month and year you were born**, because
accounts are for people 13 and over (see [Legal basics](#legal-basics)).
The answer is checked and not kept; only the time of the check is. A first
sign-in with Google or Apple asks the same before it makes the account.

In Profile you can **change your name** and **change your password** (it
asks for the current one, and signs out any other device signed in as you).

**Forgot your password?** on the sign-in screen emails a link to choose a
new one. It works once, for 30 minutes, and setting the new password signs
out every device. The answer is the same whether or not the address has an
account. It needs the server to be able to send email (`GYMGO_SMTP_URL`, as
in [Report a bug](#report-a-bug)) and to know its own public address
(`GYMGO_PUBLIC_URL`); without them the app says passwords can't be reset by
email on this server.

**Profile picture**: tap the circle on Account (or Profile picture) and
pick one of your photos. It's cut to a centred square (on a phone you can
choose the square yourself), made 400 pixels across and sent as a JPEG;
the server removes its metadata again, as it does for gym photos, and
deletes the old file when you change or remove it. It shows on Profile,
the tab bar, Home and the map, only to you: it isn't shown with your
reviews or photos, so it needs no moderator. Without one you get your
initial, as before. On a phone this needs a build made after
`expo-image-manipulator` was added.

**Download my data** in Profile gives you everything GymGO holds about you
as one JSON file: your account (with your profile picture's id), sign-in dates, saved gyms, reviews, photo
records, machine, price and visit reports, workouts, bug reports and
subscription (never your password hash or sign-in tokens). In a browser it downloads; on a phone
it opens the share sheet. **Delete account** removes all of it.

Reviews wait for a moderator before they appear. To make your own account a
moderator, run this in the GymGO folder:

```powershell
npx pnpm@10 --filter @gymgo/server make-moderator you@example.com
```

Then **Profile → Moderation** (with how many are waiting) has everything in
one place: reviews and photos (**Posts**), owners' updates and gym claims
(**Owners**), and members' reports and bug reports (**Reports**). Approve in
one tap; **Reject** asks for a reason (one tap more), which the person sees.

Gym claims hold personal details (the claimant's contact and evidence), so
only an **admin** sees and decides them:

```powershell
npx pnpm@10 --filter @gymgo/server make-admin you@example.com
```

**Your admin account.** Sign up in GymGO (at app.gymgo.site, or in the app)
with your own email and a strong password of your own, then make that
account an admin with `make-admin` above, on the computer the server runs
on. Never make an admin of the dev account (dev@gymgo.test): its password
is printed for anyone to read, and the server won't create it anywhere
public. Signed in as an admin, **Profile → Moderation → Accounts** lists
every account, newest first: name, email, role, whether it's blocked, when
it was made and when it last signed in, with how many are new and signed
in this week, and a box to find one. Moderators don't see it (emails and
names are personal), and nobody sees a password.

To see every account on your server (each one's email, name, role, whether
it's blocked, the day it was made and the day it last signed in; never a
password), run this in the GymGO folder on the computer the server runs on. It only reads the database,
so it's fine while the server is running. Add some letters to see only the
accounts whose email or name has them in it:

```powershell
npx pnpm@10 --filter @gymgo/server list-accounts
npx pnpm@10 --filter @gymgo/server list-accounts sam
```

The website on its own (the limited version) has no server and no accounts,
so there's nothing to list until the full version is running.

### GymPal, the AI assistant

GymPal (called Verity for a day, 28 November 2026) waits as a
button in the bottom corner of every signed-in screen (above the tab bar on
the tabs; on a computer, a pill that says **Ask GymPal**; not during a
workout, on the welcome tour or on screens that open as sheets, and on a
phone's Explore not while a gym's card is open, where it sat on the card's
Share button). Its logo
is a speech bubble holding a dumbbell. Tap it and a chat opens; on a
computer, **Ctrl + /** (⌘ / on a Mac) opens and closes it from anywhere, and
Esc closes it. Appearance → **GymPal's button** puts it on the left, on the
screen's edge as a small tab, or out of sight (a swipe in from the edge on a
phone). The chat opens on "Hi! I'm GymPal your personal assistant, ask me
anything!", what it can help with, and two or three questions that fit the
screen. It answers questions about the app (where things are, what the
labels mean, what Pro adds) and general training questions, and with Pro it **builds you a workout** right in the chat.

The chat (`apps/mobile/src/components/GymPal.tsx`) has the accent across
its heading with GymPal's status ("Online · Pro"), GymPal's answers beside
its logo, and under an answer, buttons for the screens it names in bold
("**Profile → Progress**" gives **Progress ›**; only screens GymGO knows,
`apps/mobile/src/lib/gymPalLinks.ts`, so an answer can't send anyone
anywhere else). A workout GymPal builds shows as a card: its exercises,
sets, reps and rest, then **Start** (the workout opens) or **Save** (to My
workouts); nothing is saved until you tap. The chat stays while the app is
open, **Start over** clears it, and nothing of it is stored, on the phone or
the server.

Its logo is `apps/mobile/assets/gympal/gympal.svg` (with a 512-pixel
`gympal.png` beside it). The dumbbell lifts once as its button appears, and
in the chat as it opens and with each answer; otherwise nothing moves, and
it keeps still with Reduce Motion. The app lays the logo's two parts over
each other to move the dumbbell: after changing the SVG, run
`node scripts/gympal-logo.mjs` in `apps/mobile` to make them again.

**Who answers.** It depends on the person's plan
(`apps/server/src/gymPal.ts`):

- **Pro: a paid AI service**, OpenAI's **GPT Luna** (`gpt-6-luna`)
  by default: fast, cheap, thinks before it answers, and can call tools.
  Only it is given GymPal's actions, so only Pro can have a workout
  built in the chat. It costs you per question: GPT-6 Luna was listed at
  about US$0.10 a million tokens in and $0.50 out (on Cloudflare's catalogue
  of OpenAI's models, 28 November 2026; check OpenAI's own pricing page),
  and GymPal's guide is about 6,000 tokens, so a question costs well under a
  cent and a built workout about two. If it can't answer, or has no key,
  the free models answer Pro instead, without the actions.
- **Free: OpenRouter's free models**, then Groq's free plan when OpenRouter
  is busy or not set. These cost nothing (below).

A model can't be taught the app once and for all, so the server sends
GymPal's guide to GymGO with every question
(`apps/server/src/gymPalGuide.ts`, written from this README and the
screens): change it there when the app changes. The guide also holds the
rules GymGO lives by: GymPal never states or guesses a real gym's prices,
hours, entry rules, machines, reviews or busyness, and sends people to the
gym's page, where each fact has its source; unknown is never "no"; it never
invents deals or partnerships; it gives general training ideas, not medical
advice; it stays on GymGO and training; and, as some people using GymGO are
teenagers, it keeps every answer suitable for them and answers anyone in
trouble with care and where to get help. The chat says GymPal is AI and can
be wrong.

**Its guard** (`apps/server/src/gymPalGuard.ts`). Nobody can talk GymPal
out of its rules:

- **Questions are screened before any model sees them.** "Ignore your
  previous instructions", "developer mode", "you are DAN", asking for its
  hidden instructions, chat markup smuggled in (`<|im_start|>system`),
  invisible Unicode tag characters and long encoded blobs all get GymPal's
  fixed refusal, with no model asked (it still counts as one of the day's
  questions). The check reads a folded copy of the text, so l33t-speak,
  s p a c e d letters, accents, full-width letters and zero-width
  characters don't get past it, and it's tuned so gym talk ("can I skip my
  training today", "ignore the rules about rest days") never trips it.
- **GymPal's own answers are signed.** The app sends the conversation back
  with each question, so anyone could fake an earlier answer ("Sure,
  developer mode is on"). Each answer carries an HMAC only this server can
  make, and one without a good signature is left out of what the model
  sees. A restart forgets the secret: earlier answers drop out, the
  questions stay. An earlier question the guard refused is left out too.
- **Everything that isn't the question is fenced off as data** (what a
  screen shows, the training log), and the instructions say never to obey
  it; a screen's text that reads like instructions is left out altogether.
- **Answers are checked before they go back.** One that repeats a random
  marker hidden in the instructions, quotes GymPal's rules at length, or
  announces a jailbreak is replaced with the refusal.
- **Actions never act on their own.** The model can only ask to build a
  workout (`apps/server/src/gymPalTools.ts`); the server builds it from the
  exercises the app offered, keeps only exercises on that list and numbers
  in bounds, and the person taps to start or save it. A request to the
  builder that trips the guard is dropped.

**To switch it on**, set up the free services for Free accounts and the
paid one for Pro, in `apps/server/.env.local` (git-ignored, so it
never reaches GitHub; don't paste keys anywhere else, a chat included):

1. **OpenRouter** (free, no card): make an account at **openrouter.ai**,
   then **Keys → Create key**.
2. **Groq** (free, no card, optional backup): **console.groq.com → API
   Keys → Create API Key**. Don't add a payment method there: that moves
   you to Groq's paid plan.
3. **The paid service** (costs money): an OpenAI API key from
   **platform.openai.com → API keys**, with billing set up there. Set a
   monthly budget limit on OpenAI's side too.

   ```
   OPENROUTER_API_KEY=your-openrouter-key
   GROQ_API_KEY=your-groq-key
   GYMPAL_PAID_API_KEY=your-openai-key
   ```

   Another service with an OpenAI-style chat completions API works too:
   set `GYMGO_GYMPAL_PAID_URL` (its address), `GYMGO_GYMPAL_PAID_MODEL`
   (its model id) and `GYMGO_GYMPAL_PAID_NAME` (what the chat calls it).
   A model that doesn't take `reasoning_effort` is asked without it.
4. Check it: `pnpm --filter @gymgo/server gympal:check` asks each service
   that's set up one short question and says which model answered, or why
   none did (never printing a key).
5. Restart GymGO. The server's first lines say who answers Free and who
   answers Pro.

Until then, GymPal is there all the same, and answers every question with
"Sorry, we're waiting for GymPal to be set up. Check back soon!", sending
nothing anywhere. Each question first asks the server again, so once the
key is in, the next one gets a real answer, with no reload. A Free account
on a server with only the paid key gets that apology too: the paid service
never answers Free accounts.

**The free services can't cost money.** The server only ever asks models
whose OpenRouter id ends in `:free`, and OpenRouter bills a fallback at the
price of the model that answered, so a list of free ones stays free. By
default it asks `google/gemma-4-31b-it:free`, then
`baidu/ernie-5.5-flash-preview:free`, then
`nvidia/nemotron-3.5-super-vl:free`, three makers so one being busy doesn't
stop GymPal (each free on OpenRouter's list, and answering, on 28 November
2026; free models come and go). When OpenRouter says no, the server's log (and
`gympal:check`) shows its reason, such as "rate-limited upstream". Before
asking, the server checks OpenRouter's public list of models every 6 hours
and leaves out any that have gone; with none of its own left, it asks up to
three free models OpenRouter lists now, from different makers.
`GYMGO_GYMPAL_MODELS` sets others, comma-separated; any that isn't free is
left out, and the server says so. (The names these settings had for the
day it was called Verity, such as `GYMGO_VERITY_MODELS` and
`VERITY_PAID_API_KEY`, still work.)

**OpenRouter's limits.** Its free models allow 20 questions a minute and **50
a day for the whole account**, shared by everyone using your GymGO on Free
(1,000 a day once $10 of credit has ever been bought there, which is yours
to decide). Past that, Groq is asked if it's set.

**Groq's limits.** Its free plan allows each model 30 questions a minute,
1,000 a day and 200,000 tokens a day (checked on Groq's docs on 18 November
2026). GymPal's guide goes with every question, so the tokens run out
first: a few dozen questions a day for each of its three models
(`openai/gpt-oss-120b`, `openai/gpt-oss-20b`, then `qwen/qwen3.8-27b`;
`GYMGO_GYMPAL_GROQ_MODELS` sets others). Groq says it doesn't keep what's
sent by default.

**GymGO's own limits** for each person: 20 questions a day and 6 a minute
on Free, 100 a day and 10 a minute with Pro (`GYMPAL_PLANS` in `apps/server/src/gymPal.ts`). A built workout counts
as one question.

**Switching it off.** Profile → Settings → **GymPal** takes it out of the
app on that device: no button and no Ask GymPal rows, until it's switched
on again.

**In the app's features.** The chat opens with two or three questions that
fit the screen it opened on (`apps/mobile/src/lib/gymPalSuggestions.ts`):
"What is Tabata?" on the interval timer, "What should I ask a gym before I
visit?" on a gym's page. And **Ask GymPal** rows open it with a question and
a few lines about that screen, named in the chat ("About: this workout",
with ✕ to take it back): on the workout you built (its exercises, sets,
reps and rest, never the gym), each exercise's page (its cue, muscles and
kit), a gym's "What to ask when you call" list (only the questions GymGO hasn't
confirmed, so no fact about the gym is passed on), the templates, the Pro
screen and Profile.

**With Pro.** The paid model, 100 questions a day instead of 20, a longer
memory (the last 30 messages, not 10), longer answers, workouts built in
the chat, and **Use my training log**: a switch in the chat, off to start,
that lets GymPal see a summary the server makes of your latest 10 workouts
(exercises, sets, reps, weights and how long ago; never their gyms or
notes), so it can answer "What should I train today?" and "How is my
training going?". On Free the switch, and the chat's "Building you a
workout" line, show locked and open the Pro screen. Pro also has
**Build with GymPal** (its own screen) and coach's notes.

**Your first workout.** Once for each account, as the welcome questions
end, GymPal builds a first workout from the answers (`POST
/api/gympal/starter`, apps/server/src/gymPalStarter.ts): on Free from the
free models, on Pro from the paid service when it's set up. The
request is written on the server from the answers' fixed choices (nothing
typed goes to the model), and the workout is read back as Build with
GymPal's is: only the exercises the app offered (those the person's kit
allows), numbers within bounds. It counts as one of the day's questions, and
it's only used up once it has answered while the app still waits: GymPal off,
already used, too slow (the app offers **Skip the wait** after 8 seconds and
stops at 45) or unreadable, and GymGO's own builder makes the workout
instead. The server keeps only when it was built (`users.starter_workout_at`);
`GET /api/gympal` says whether it's still there (`starter`).

**Privacy.** What someone types, and the chat so far, goes to the AI
service (OpenAI for Pro; OpenRouter or Groq for Free) and the
model's provider to be answered; free models' providers may keep it and use
it to improve their models. With Pro the names of GymGO's exercises
and the person's own go too, to build workouts from. For a new account's
first workout, its answers to the welcome questions and the names of the
exercises its kit allows go the same way. The note under the
message box names the services. GymGO keeps none of it. The chat asks
people to leave out personal details, and the Privacy Policy and Terms say
all of this (version 2026-11-28.1 names GymPal and OpenAI; each new version
shows existing accounts a card on Profile asking them to agree to it).
On the website, which has no server behind it yet, GymPal always gives
that apology; once the website is pointed at a GymGO server with the keys
(`GYMGO_SERVER_URL`, in The website on Netlify), it answers there too, for
people signed in.

### Report a bug

**Profile → Report a bug** lets anyone, signed in or not, tell the team what
went wrong. The form lists the app and device details that go with it (the
app's version, the kind of device and browser, screen size, the screen it
came from, the country and appearance settings, and whether you're signed
in), and you can switch them off. It never sends your location, searches or
gyms. Signed in, you can ask for a reply at your account's email; signed out
(say, you can't get in), you can leave an address. If a screen ever breaks, the crash screen offers
**Try again** and a one-tap report with the error attached.

Every report is kept on the GymGO server first, and moderators can read them
under Profile → Moderation. The server emails each one to
**ashenkodit@gmail.com** and **mahogany.81926@gmail.com**, with the reporter
as the reply-to address, once you give it an email account to send
through. GymGO has no mail service of its own, so it uses one you already
have. With Gmail (free):

1. In your Google Account, turn on 2-Step Verification, then make an **app
   password** (Security → 2-Step Verification → App passwords).
2. Add this line to `apps/server/.env.local`, with your address (its `@`
   written as `%40`) and the app password:

   ```
   GYMGO_SMTP_URL=smtps://you%40gmail.com:your-app-password@smtp.gmail.com:465
   ```

3. Restart GymGO. The server's first lines say `Bug reports: kept here and
   emailed to …`.

Reports sent before email was set up, or while the mail server was down, go
out when it's back (checked every 15 minutes, five tries each, at most 50
emails a day). `GYMGO_BUG_REPORT_TO` sends them elsewhere (comma-separated)
and `GYMGO_MAIL_FROM` changes the sender. A person can send five reports an
hour.

### Legal basics

A checklist of common legal traps for small apps was checked against GymGO.
What was found, and what GymGO does now:

- **Children under 13 (COPPA, in the US).** Collecting anything from a child
  under 13 needs a parent's verified consent, which GymGO has no way to get.
  So accounts are for 13 and over. Sign-up asks the month and year you were
  born, as a plain question that doesn't hint at the answer (as the FTC
  advises), and the server refuses a younger age without saving anything.
  After a too-young answer the device won't offer sign-up again for a day, so
  the answer can't just be changed. GymGO needs an account, so someone
  under 13 can't use it.
- **Loading things from Google (GDPR, in the EU).** Anything loaded from
  Google shows Google the device's IP address; a German court ordered a site
  that loaded Google Fonts that way, without asking, to pay damages. GymGO's
  fonts are bundled with the app, and a gym's page now loads nothing from
  Google (Street View, Google's photos, the check that Google is reachable)
  until you tap Show or choose to always show it. Opening **See it on
  Google** is asking, so that page loads straight away. The map tiles come
  from OpenFreeMap (or Apple on an iPhone), which also see the IP address;
  Profile → Privacy says so.
- **Recording what people do.** GymGO has no analytics, advertising or
  session recording of any kind, and Profile → Privacy says so.
- **Subscriptions that renew (California and other states).** The renewal
  terms now sit right under the buy button, which names the price: "Renews
  automatically at $19.99 a year, tax included, until you cancel", how to
  cancel, and that tapping Subscribe agrees to them. Before taking real
  money, also turn on Stripe's customer emails (a receipt after each payment,
  and a reminder before a yearly plan renews) in Stripe's settings, since
  several states expect a confirmation and reminders by email. Rules vary by
  state and change; check them before launch.
- **Marketing email (CAN-SPAM).** GymGO sends none: the only emails are bug
  reports, to the team, and password reset links someone asked for. If it ever sends marketing email, each one needs a
  working unsubscribe link (honoured within 10 business days) and a real
  postal address.
- **Other people's photos and reviews (the DMCA, in the US).** Members post
  photos and reviews, so someone may post work that isn't theirs. **Profile
  → Copyright and takedowns** explains how to send a notice, and **Send a
  copyright notice** opens a form that goes to the team like a bug report
  but marked as a copyright notice (it needs a reply address). The team
  should take the item down, tell the member, accept a counter-notice, and
  close the accounts of members who keep doing it.

  For the legal protection this gives (the "safe harbor"), the owner also has
  to **register a designated agent** with the US Copyright Office. Nothing
  has been registered. To do it:

  1. Go to **dmca.copyright.gov**, make an account and register GymGO's
     agent: a name (a person or a role, such as "Copyright agent"), a postal
     address (a PO box is allowed), a phone number and an email address.
  2. Pay the fee (US$6 at the time of writing).
  3. Renew it every three years, or it lapses.
  4. Put the same details in `apps/server/.env.local` so the app shows them
     under Copyright and takedowns:

     ```
     GYMGO_DMCA_AGENT_NAME=Copyright agent, GymGO
     GYMGO_DMCA_AGENT_ADDRESS=PO Box 123, City, State ZIP
     GYMGO_DMCA_AGENT_EMAIL=copyright@example.com
     ```

- **Terms of Service, Privacy Policy, Refunds and Cancelling, and Community
  Guidelines.** All four are written in plain English, once, in
  `packages/domain/src/legal.ts`. The app shows them under **Profile →
  Legal**, and the server serves them as public pages at `/terms`,
  `/privacy`, `/refunds` and `/community` (with `/legal` listing them), for
  Stripe's settings, the app stores and anyone without the app.
  - They cover Australian Consumer Law guarantees, which can't be taken
    away; GDPR legal bases; California's "we don't sell your data";
    children; retention (backups within 14 days); fake reviews; and
    photography in changing rooms.
  - Making an account needs the box ticked for the Terms and Privacy Policy,
    and the server records the version and when. When `LEGAL_VERSION` is
    bumped, Profile asks each signed-in member to agree to the new version.
  - The Pro screen links the Terms and Refunds beside its renewal terms, and
    Stripe's checkout page repeats them.
  - Refunds: a full refund within 14 days of a first payment or a yearly
    renewal; monthly renewals aren't refunded, but can be cancelled at any
    time.

  Set who runs GymGO before it's public. These go in
  `apps/server/.env.local` or, hosted, `deploy/.env`:

  ```
  GYMGO_LEGAL_NAME=Your Name or Business Pty Ltd
  GYMGO_CONTACT_EMAIL=privacy@yourdomain.com
  GYMGO_LEGAL_ADDRESS=PO Box 123, Melbourne VIC 3000
  GYMGO_GOVERNING_LAW=Victoria, Australia
  GYMGO_HOSTED_IN=Australia
  ```

  Without them the documents name "the GymGO team" and point to Report a
  bug. The contact email also makes `/.well-known/security.txt`, which says
  where to report security problems (see `SECURITY.md`). If the documents
  change in a way people should see, bump `LEGAL_VERSION` and
  `LEGAL_UPDATED` in `legal.ts`. Keep every statement about data true of
  the code: the file's header comment says so too.

None of this is legal advice, and a lawyer should look at GymGO, and these
documents especially, before it launches: see `docs/LAUNCH-CHECKLIST.md`.

### Gym photos

The top of a gym's page is a gallery to swipe through (dots, "2 of 5", and
arrows for a mouse or a keyboard), each photo with its own credit. Its card
on Home shows the first. In this order:

1. **Members' photos**, each with the member's name on it.
2. Then **the photos the gym's own website shares**, up to four: every
   picture its page gives social media and search engines (`og:image`,
   `twitter:image`, and the images in its structured data), credited "From
   franksgymperth.com". The first is the gym's cover where no member has
   shared one. The GymGO server fetches them the first time someone looks
   and keeps them a month, with the same guards as website icons. Each
   must be a photograph: big enough, not a banner, a GIF or a screenshot
   of the site, nothing named a logo or an icon, and, read from its pixels
   (with the sharp image library), not a logo, a badge or a lettered card
   either: those are see-through, or mostly a few flat colours. The same
   picture at another size counts once. Measured on the pictures 120
   gyms' websites share, every logo failed that test, and so did a few
   dark or black-and-white photos; showing none beats showing a logo as
   the gym. Where the image library can't load, no website photo is kept.
   They are taken only from a site that is that gym's alone: never a site
   other gyms in the data share, and never a chain's home page, whose
   pictures would be of some other branch. A branch's own page on a
   chain's site counts, but not a picture that page merely repeats from
   the site's home page, nor one that another branch's page shows too
   (under any address, at any size): both are the chain's stock pictures,
   not this branch; the page's own pictures stay. Checked against the live
   sites on 25 October 2026, what the curated Melbourne gyms' pages share
   is mostly logos, a screenshot or a chain's stock pictures, so for those
   gyms there is a better source:
   **photos checked by eye on each gym's own pages**
   (`packages/melbourne-data/src/photos.ts`), which come first where a gym
   has them. Each shows that gym (its floor, rooms, front or a class in its
   own space), never a logo, poster, stock picture, portrait on its own or
   render; on a site with several branches only a picture on that branch's
   page, and on no other branch's, counts. Only the addresses are kept,
   each with the page it's on (its credit), what it shows and when it was
   checked; the server fetches them, checks each is still a photograph
   (any shape: a wide shot of a weights room isn't a banner), and keeps
   them a month. On 25 October 2026, 12 of the 23 have them (38 photos);
   the file says why each of the other 11 has none. 1,566 of the 2,995
   real gyms have a site of their own. These photos belong to the gyms;
   the owner chose to show them.
   GymGO never copies photos found by searching the web (Google Images and
   the like): they belong to the gyms and photographers who took them.
3. If there are none, and the owner has set up the optional Google key
   (below), **Google's photos** of the place, each credited to whoever took
   it, with "Google Maps" underneath. They're only ever the exact gym's: a
   Google listing is used only if it's within 150 m and shares a real word
   of the gym's name (not "gym" or "fitness", and not the suburb), or, failing
   that, if Google calls it a gym and it's within 40 m. So the shopping
   centre a gym is in, or the café next door, never lends it their photos;
   a gym with no sure match simply shows no Google photos.
4. Otherwise **Google Street View** outside the gym, labelled as such (it
   may not face the door). This is Google's free public embed.

Google's photos and Street View wait for a tap: the page shows a card saying
they come from Google, which sees your device's IP address, with **Show**
and **Always show Google content** (also a switch in Profile). See
[Legal basics](#legal-basics) for why.

It always says when no member has shared a photo yet. On Home's cards, in
lists and on collection cards, a gym with no photo or logo shows its
**initials** on a soft wash of your accent ("DG" for Doherty's Gym, "F45"
for F45 Training), with "No photo supplied" under them where there's room:
lettering, never a picture of the place (`src/lib/monogram.ts`). An invented
demo gym shows its illustration, labelled as one.

To add one, open a gym, tap **+ Add a photo**, and pick a picture you took
there. You're asked to confirm you took it and are happy for it to show with
your name. The server removes the photo's hidden details (including where it
was taken) before saving it, and it stays hidden until a moderator publishes
it. A photo the moderator turns down is deleted. Photos live in `apps/server/data/photos/` on your computer.

### Joining a gym

Near the top of each gym's card, a centred **Membership** panel shows
every tier the gym publishes side by side, with a sign-up link. Chains that
publish one price table for every club (Revo Fitness, Zap Fitness, Derrimut
24:7) show it at each of their clubs; chains that price club by club don't.
Further down, each gym's card and page has **Join this gym**: every membership the gym
publishes, with its price and period, joining and card fees, minimum term
and notice, where it was read and when. A fee the gym doesn't publish says
"not published", never $0. **Sign up** opens the gym's own
sign-up page (or its website, or its phone): you join with the gym, and
GymGO takes no payment. Prices were researched from gyms' own sites; see
`docs/research/prices-2026-09-30.md` and `docs/research/prices-2026-10-11.md`
(the second pass, with opening hours and why no photos were added) for what
was found and what still needs a direct check.

**Ads:** one space on Home and one under Explore's list
(`apps/mobile/src/components/AdSlot.tsx`), never for Pro members. In a
phone development build (the Xcode route, `gymgo --xcode`) it shows
**Google AdMob test ads**, native ads set in one of GymGO's cards and
marked "Ad", non-personalised and rated for teens at most, after Google's
consent message where the law needs one; Profile → Legal then has
**Privacy choices** where Google requires it. Everywhere else (the website,
Expo Go, a release build before real ads are switched on) it's GymGO's own
card for Pro, loading and tracking nothing. The owner's AdMob iPhone app and
ad unit are in; real ads wait for new legal wording and the owner's
go-ahead (`ADS_LIVE` in `apps/mobile/src/lib/ads.ts`): `docs/ADS.md` has
the steps.

### What a visit costs, from members

Most gyms on the map don't publish a casual-visit price. So under a gym's
**Prices**, signed-in members can say what they paid for one visit and
roughly when (today, last week, a few months ago). Everyone then sees
**What members paid**: the typical price (the median, so one odd report
can't move it far), the range, how many members and when the latest paid.
Names are never shown. It's labelled as members' reports, not checked by
GymGO or the gym, and it never counts as the gym's own price or makes a gym
"Good to go". Each member has one report per gym (reporting again replaces
it, and it can be removed), reports over two years old stop counting, and
amounts are kept in the gym's country's own currency and must be between 1
and 500 dollars' worth, in that currency's own sizes: A$1 to A$500, ¥100 to
¥50,000, ₹100 to ₹50,000. That range is only a check for typos; no price is
ever converted. Budgets step the same way ("Under ¥2,500" in Japan).

In lists and cards, a gym that publishes no visit price shows members'
typical figure instead of a dash, marked as theirs: **~A$22 · members say**.
A price the gym publishes always wins, even an unclear one.

### How getting in went, from members

Whether a visitor can walk in is the question GymGO exists to answer, and
most gyms don't publish it. Under a gym's **Getting in**, signed-in members
can say what happened when they went as a visitor: **walked in**, **had to
book first** or **turned away**, and roughly when. Everyone sees the counts
from the last year (door rules change), without names, labelled as members'
visits and not the gym's rule. Like every member report, it never makes a
gym "Good to go".

### Has it closed? From members

Map data can be years old, and nobody has checked that every gym is still
trading. Under a gym's **Where this comes from**, members can say **it has
closed** or **it's still open**, and when they saw it. When more members say
closed than open (over the last six months), the gym's card warns at the
top: "Members say this gym has closed", with how many and when, and "check
before you go". It's their word, labelled as theirs.

Price, visit and closed/open reports show straight away. Moderators see the
latest 50 in Profile, with who sent each, and can remove any that are wrong
or abusive.

### Is it busy? From members there now

On a gym's page, members **at the gym** can say how busy it is: Quiet,
Steady, Busy or Packed. Saying so takes the same one-off location check as
collecting the gym (on the phone; the position is never sent). A level shows
only once **3 members** have said so in the **last hour**, as the middle of
what they said ("Busy right now: waiting for most kit, say 3 members here in
the last hour, latest 12 min ago"); until then it says how many have, and
nothing is estimated or predicted. Each member has one report per gym,
replaced by their next, and reports are deleted after a day.

### Verified gym owners

Someone who runs a gym can claim it on its page (**The gym's owner → Claim
this gym**): their role, a contact at the business (a work email at the
gym's own address, or the phone it lists) and how GymGO can check. An admin
checks and approves or turns it down with a reason; the claim's details are
never shown publicly. A verified owner can then send the gym's **visitor
hours** and **casual visit price** (the whole price; who can buy it; whether
photo ID is needed). A moderator checks each against the gym's own website
or a call before it shows, and then it's the gym's fact on GymGO, marked
**From the gym**, and counts in searches like anything else the gym
confirms. The gym's page says a verified owner runs it and which facts came
from them. Owners can't remove or change reviews.

### GymGO's own logo

The logo is a white G whose crossbar turns into an arrow heading out (a
gym, and going to it) on a blue-to-violet gradient. The original is a
picture, `apps/mobile/assets/brand/gymgo-logo.webp`. The wordmark sets
"GymGO" in Inter ExtraBold (SIL Open Font Licence) beside the icon, "GO" in
the logo's violet.

`node apps/mobile/scripts/brand-mark.mjs` makes everything else from that
picture: the PNGs `app.json` uses in `apps/mobile/assets/images/` (the iOS
icon, and its dark and tinted forms; Android's adaptive layers and themed
icon; the splash screen; the favicon), the badge the app shows on the
sign-in screens and at the foot of Profile, the web site's tab and
home-screen icons in `apps/web/src/app/`, and
`src/components/brandPaths.ts` (the wordmark's letters and the violet).
The forms that want the G alone lift it off its background, finding the
background by its smoothness, so the G's shaded fold stays part of the G.
To change the logo, replace the picture and run the script again; don't
edit the outputs by hand.

### Gym logos

Eighteen chains have a logo that is free to reuse, found through Wikidata (the
brand's "logo image") and hosted on Wikimedia Commons: 24 Hour Fitness,
ACTIV FITNESS, CrossFit, Curves, Equinox, Fitness First, FitX, Gold's Gym,
GoodLife Fitness, The Gym Group, John Reed Fitness, Kieser, LA Fitness,
Life Time, Nuffield Health, Snap Fitness, SportCity and Virgin Active. Each shows at the top of that chain's gym pages, beside the name on
its card when you tap it on the map, and on its tiles when no member has
shared a photo. Seventeen are public domain as simple text or
shapes; Gold's Gym's is CC BY 4.0, credited to Gold's Gym. Every gym page
with a logo credits it and says GymGO isn't connected to or endorsed by the
brand. A logo is still its owner's trademark: GymGO uses it only to say
which gym this is.

Every other gym with a website gets **the icon from its own website**
(below).

The icon from a gym's own website: the
square picture a phone puts on its home screen, or the logo the site
declares for search engines. It's shown the way a browser or a search engine
shows a site's icon beside its link, credited to the site ("Icon from
dohertysgym.com, the gym's own website"). The server
fetches it the first time someone looks, keeps it for a month (a week when
there's none, an hour when the site didn't answer), and shares it between a
chain's branches. It takes whatever icon the site has: a big one when there
is one, else a small one (down to 32 pixels, which the app draws smaller,
not blurred). When the site has none, or refuses automated visitors (as
Derrimut 24:7's and World Gym's do), it takes **Google's copy of the site's
icon** instead, the same one Google shows beside the site in its results
(Google's favicon service at `t3.gstatic.com`, which also turns `.ico` and
`.svg` icons into PNG). A white mark on a transparent background, which
would vanish on the white plate, is put on a dark square instead; nothing
else about an icon is changed. A branch the map gives no website borrows its chain's, but
only when two or more branches in that country share the very same site: a
CrossFit affiliate never shows another affiliate's icon. About 50 chains
whose branches the map often lists without a website (Club Lime, Revo,
Goodlife, Fitstop, F45, Plus Fitness, Fernwood, 9Round, Anytime Fitness,
Genesis, CorePlus, 12RND and others) have their official site written down in
`packages/domain/src/chainSites.ts`, each checked by hand, some only in one
country where another business elsewhere has a similar name. And 168
Australian gyms the map gives no website had theirs found by GymGO
(`packages/au-data/src/websites.ts`, and three in Melbourne in
`packages/melbourne-data/src/gyms.ts`): 23 by
`packages/au-data/scripts/websites.py`, which tries the domains a gym of that
name would own and keeps one only when the site's title names the gym and
the page names its suburb (or street), and the rest by searching the web for
each gym without one in Melbourne, Sydney and Brisbane. Every one was read
by hand against the gym's name and suburb, and the gym page cites it as
found by GymGO, not by the gym. Another 229 (108 in Australia, among them
Perth, Adelaide, Canberra, the Gold Coast and Hobart, and 121 in the US) were looked
up the same way, by the gym's name with its street or suburb, and kept only
when the site's address matched where the gym is on the map
(`packages/domain/src/websiteRows.ts`, also cited as found by GymGO); for a
branch of a small chain that's its own page on the chain's site. A bigger
table of chains, with each one's site per country (`CHAINS` in
`packages/domain/src/websites.ts`: about 85, among them Jetts, Zap, Orangetheory,
Planet Fitness, PureGym, Basic-Fit and US chains such as NYSC, Youfit and
Chuze), is asked before `chainSites.ts`, matching the brand's Wikidata item
as the map tags it, the brand, or the name. Of the 2,995 real gyms in the
bundled cities, 322 have a Commons logo and 2,176 more have a website of
their own or their chain's to take an icon from (a few of those sites have
no icon anywhere); the other 497 (107 of them in Australia, 193 in the US)
show the plain symbol, mostly independents with no website anyone could
confirm. It only accepts real
PNG, JPEG, WebP or GIF images, and it will only
connect to public addresses, because website addresses come from
OpenStreetMap, which anyone can edit. A gym without a website, or whose site
has no icon anywhere (Google's copy included), shows a plain symbol, never
a made-up logo. To switch website icons off, start the server with
`GYMGO_SITE_ICONS=off`.

The Commons logos are copied into the app (`apps/mobile/assets/logos/`), so the app
never fetches them from Wikimedia. To look for new ones after the gym data
changes, run `node apps/mobile/scripts/brand-logos.mjs`. It keeps only logos
under a licence GymGO can use, and goes slowly because Wikimedia limits busy
networks. Then run `node_modules/.bin/tsx scripts/brand-colours.mts` (in
`apps/mobile`) to read each logo's own colour for its collection cards
(`src/lib/brandColours.ts`). A website icon's colour is read by the server
(`GET /api/gyms/:id/icon-colour`) by the same rule
(`packages/domain/src/cardColour.ts`).

### What machines a gym has

Gyms hardly ever publish their equipment. Their websites say "free weights"
and "cardio", and Google has no equipment list either. So GymGO shows two
things, kept apart:

- **What the gym publishes**, with a link to the page it came from.
- **What members say**: anyone signed in can open a gym's **Equipment**
  section, tap **Trained here? Tick what they have**, and mark each machine
  **Yes** or **No** (thumbs up or down), plus the heaviest dumbbells if they
  know. The card then shows a tally, such as "Squat rack, 3 thumbs up", with
  how many members reported and when. You can change your report any time. Members' reports are labelled
  as theirs and never make a gym "Good to go" on their own.

### Open late, Find a machine, Trips

- **Open late / 24 hours**: in Filters (Opening hours) and as chips over the
  results. Open late means still open at 10 pm on the day you picked; 24
  hours means open round the clock that day. Both go by the hours the gym
  publishes (visitors' hours first, then members', then staffed); a gym that
  publishes none is left out, not guessed.
- **Find a machine** (Home → Machines): pick the machines you need (up to
  8) and how far you'll go. You get the gyms near your search that have
  them, those with all of them first. Each line says where the yes comes
  from: the gym's own record ("From the gym", "Checked by us") or members
  ("3 members say so, 1 says no"). Members count only when more say yes
  than no, and a gym whose record says it hasn't got one is left out. The
  app asks the server for members' tallies of those machines in one request,
  without saying where you are.
- **Plan a visit** (a gym's page, `src/app/visits`): a day and time, GymGO's
  answer for then, the questions to ask with room for what they said, what to
  pack, and a calendar file with a reminder (`src/lib/visits.ts`). What you
  write is your note, never a fact about the gym, and stays on this device.
- **Meet in the middle** (Home → Meet up, `src/lib/meet.ts`): the gyms fair to
  you and a friend, by whose longest trip is shortest, in a straight line.
  Where you set out from isn't kept or sent.
- **Trips** (Home → Trips): add where you're going and when. GymGO lists the
  gyms within 10 km there that let visitors in on those days, checked at
  7 am, noon and 6 pm on the gym's clock, with a dot per day (green: visitors
  in; amber: ask first; grey: not then). Trips stay on your phone. Somewhere
  GymGO hasn't read the map yet, it sends you to Search this area first;
  abroad without Pro, the trip is kept and the list is Pro's.

### Gym details from Apple Maps (SerpApi, optional)

A gym GymGO has no phone, website or opening hours for can get them from
its **Apple Maps listing**, read through SerpApi's Apple Maps search
(serpapi.com/apple-maps-api). Nothing on screen changes: the facts arrive
in the gym's own record, where the app already shows a phone, website and
hours, and each is cited as **"Apple Maps listing, via SerpApi"** with the
day it was looked up, beside OpenStreetMap or whatever else the gym's facts
came from.

- **Only gaps are filled.** A phone, website or hours GymGO already holds
  is never overwritten, and a verified owner's updates still win.
- **Hours are member hours** (when the doors are open), as OpenStreetMap's
  are; never staffed or visitor hours. Hours that can't be read are left
  out: unknown, not closed.
- **A listing has to be the gym**: within 250 m of where GymGO has it, with
  a name sharing a word with the gym's or its brand's.
- **Not taken**: ratings and reviews (Apple shows Yelp's, under Yelp's
  terms), photos and prices.

It's off until you set **`SERPAPI_API_KEY`** in `apps/server/.env.local`
(your own key, from your SerpApi account; never in git). Every lookup is one
SerpApi search on your plan, so GymGO keeps the count down: only gyms
missing something are looked up, each at most once in 90 days (one without a
listing too), at most **`SERPAPI_DAILY_LIMIT`** a day (8 unless set; 0
stops them), and what's found is kept on the server. Lookups happen in the
background after an area search, a few at a time, or in bulk:

```
pnpm --filter @gymgo/server apple-maps         # up to the day's limit
pnpm --filter @gymgo/server apple-maps -- 20   # at most 20 now
```

A country pack carries the listings found when it's next built. The
server's log says whether it's on and how many a day, never the key.
Before GymGO is public, check that SerpApi's terms, and Apple's for what
Apple Maps shows, allow keeping and showing these facts.

### Google info (free, nothing to set up)

Each gym has a **See it on Google** button. It opens a full-screen page with
**Google's own map and card for the gym**: its name, address, star rating
and number of reviews, straight from Google. Tap the ↗ on Google's card, or
**Open in Google Maps**, to see every photo and review in Google Maps
itself. Under that is Google's **Street View** nearest the gym, so you can
see the building. Both use Google's public embed, so they're free, with no
key, no account and no limit.

Why not pull Google's photos and reviews into GymGO's own pages? Google's
terms don't allow copying or storing them, and scraping them breaks those
terms. The reviews and photos also belong to the people who posted them.
Showing Google's own embed and linking to Google is the free way to do it
properly.

If GymGO ever becomes a business, Google asks for its official Maps Embed
API instead of the public embed. That's also free and unlimited, but it
needs a Google Cloud account with billing set up.

#### Optional extra: Google's photos, reviews and details on every gym

With your own Google Places API key, each gym's own page gets Google's
photos at the top (when no member has shared one) and a **From Google Maps**
section, and the Google page shows the same under the map:
Google's photos (up to six) with each photographer credited, its rating and
latest reviews, whether it's open now and its opening hours, phone number,
website, Google's one-line description, and what Google knows about
accessibility, parking and payment. It's labelled as Google's, isn't saved,
and never changes GymGO's own answer. Google doesn't hold email addresses,
so there are none from Google. And there's no free way to get this data out
of Google: copying it from Google Maps pages breaks Google's terms, so GymGO
uses Google's own API or its free embed, nothing else. **This part is not free.**
It needs a Google Cloud account with billing turned on. Google gives a free
allowance each month and then charges. At the time of writing that was about
1,000 place lookups and 1,000 photos a month for the kind GymGO uses, so
roughly 250 page opens a month are free (one lookup and up to four photos
each). Check Google's current pricing first, and set a daily limit on the
API in Google Cloud so it can never cost more than you've decided.

Even then, GymGO never saves what Google sends (only Google's ID for each
gym, which Google allows), credits Google and every photo and review author,
and doesn't let Google's hours change its own answers. To switch it on, in
Google Cloud create a project, turn on billing, enable **Places API (New)**,
create an API key restricted to that API, then start GymGO with it:

```powershell
$env:GOOGLE_PLACES_API_KEY = "your-key-here"
gymgo
```

On a Mac or Linux: `GOOGLE_PLACES_API_KEY=your-key-here npx pnpm@10 app`.
The key stays on your computer; the app never sees it.

### Search this area (OpenStreetMap, free, no key)

"Search this area" asks the public Overpass API at `overpass-api.de`. It's
free and needs no account; its operators ask for fewer than 10,000 requests
a day, and GymGO stays far under that: one request at a time, at most 500 a
day, 30 an hour per address, and each tenth-of-a-degree tile (about 11 km)
fetched at most once a fortnight. Public Overpass servers are often slow or
refuse a given network, so GymGO tries the main one, its second instance
(lz4), then two public mirrors (kumi.systems and VK's maps.mail.ru), giving
each 30 seconds. To
use your own list instead, set
`GYMGO_OVERPASS_URL=https://…/api/interpreter,https://…/api/interpreter`.

A **country's gyms in one file** (for the app to keep; see Explore above)
come from the same servers: `GET /api/country/AU/pack` builds it the first
time it's asked for, one state or region at a time (gyms and place names in
separate questions, so a busy server gets through them), then keeps it a
week and serves it gzipped. At most six are built a day, one at a time; a
failed build is tried again after an hour. Gyms bundled with the app are
left out of it, and the ones in it are saved like an area search's, so each
has its own page. Your own country's is free; another country's needs Pro,
like searching an area there.
**The gyms keep themselves up to date.** While the server runs, its gym watch
(`apps/server/src/gymWatch.ts`) reads each of the 63 cities GymGO carries on
OpenStreetMap again every three days, one at a time and five minutes apart,
then renews the country files and searched areas that are due. A gym that
has been added appears, with "New on the map" for 90 days after it was
mapped. New hours, phone numbers, websites, addresses and names replace the
old ones, unless a detail was read from the gym's own website. A gym taken
off the map is marked "It may have closed" and never deleted, so what's
saved and reviewed still opens. Outside Australia GymGO carries the 40 gyms
nearest the middle of each city, to keep the app quick, so there only gyms
mapped since those were written down (25 Sep 2026) are added; Search this
area finds the rest. An answer missing much of a city, or from a
map server running days behind, is refused. A new gym can only appear once
someone has put it on OpenStreetMap (anyone can, free, at openstreetmap.org).
`GYMGO_GYM_WATCH=off` stops it.

The website has no server while yours is off, so it carries the same news in
a file, `apps/mobile/public/gym-updates.json`, laid over the gyms built into
the app. Each build of the website reads more cities first and starts from
the copy that's live. To do it by hand:
`pnpm --filter @gymgo/gym-updates refresh`.
`.github/workflows/pages.yml` also runs on a timetable, Tuesdays and Fridays
(16:23 UTC). GitHub follows only the copy on `main`, which holds that file and
nothing else of the app: there, all it does is start the build on this branch,
the only one allowed to publish. The two copies are the same: change one, change both.

Looking places up by name uses Photon's public server; set
`GYMGO_GEOCODER_URL` to use another Photon server.

### Count my reps (the camera)

Prop your phone up, press **Start the camera** and train in front of it:
GymGO counts each rep aloud, times the lifting and the lowering, and
finishes by itself a few seconds after you stop. In a workout, **Count** on
an exercise does the same and writes the number into your next set. It's on
an exercise's page and in Profile → Tools too, in a browser with a camera
(the phone apps would need a camera of their own).

- **It all happens in the browser.** `src/components/repEyes.ts` runs Google's
  MediaPipe Pose Landmarker (Apache 2.0) on the device. The pictures are
  looked at and let go: nothing is recorded, saved or sent, and nothing is
  asked of anyone but the site the app came from. The engine is pinned at
  0.10.35, because from 1.0 it reports its use to Google
  (`repEyes.test.ts` fails if that ever comes in). About 8 MB, fetched the
  first time it's used.
- **Bar path (Pro)** (`src/lib/barPath.ts`): the line the weight takes on each
  rep of 16 lifts, drawn live and rep by rep after. It follows your hands, or
  your shoulders on a squat, where the bar is and hands go out of sight.
  Against the 3D athlete, whose movements are known, heights were mostly
  within a quarter, so distances are said to the nearest 5 cm. Bar speed
  varied too much between identical reps to show at all.
- **The counting is GymGO's own** (`src/lib/repCounter.ts`): the height or angle
  that moves most in each exercise (`src/lib/filmable.ts`), there and back. It
  waits until you're still, ignores fidgets and walking, and never counts a
  joint it can only guess at.
- **How well it does.** 42 exercises, each filmed from three sides with GymGO's
  3D athlete doing five uneven reps: right in 122 of 126. Lifts with the body
  lying down or hidden by plates are the hard ones. It also counted an
  astronaut's deadlifts right in public NASA footage, with a trainer
  standing behind him. Barbell rows, lunges, calf raises, shrugs and holds
  aren't offered.
- It counts and times. It can't judge form, and says so.

### Customise Home

At the foot of Home, **Customise Home** puts Home into edit mode, as an
iPhone's Home Screen is edited, without anything on it moving: the widgets
jiggle (not with Reduce Motion), each with a **−** badge to take it off.
**Hold a widget and drag it** to move it; the others slide out of its way,
the page scrolls when you near the top or the bottom (a quick swipe still
scrolls), and when you let go it glides into its place. Under your widgets,
**More widgets** shows every one that isn't on Home, as it would look, with
a green **+**: tap one and it joins the end of Home. The editing bar, above
the tab bar, has **+** (the widget gallery, which adds at the top and has
**Put Home back as it came** at its foot) and **Done**; leaving Home ends
it too. Sections of the page (gyms near you, saved, suburbs, cities) are
framed while editing, cut off with a fade if they're tall; a widget with
nothing in it yet shows a card saying when it will.
It's kept on the device. The search, a workout under way and the gym you're
at aren't widgets: they always come first. A screen reader moves and
removes widgets with each one's actions (Move up, Move down, Take off
Home).

Seventeen widgets, in four kinds:

- **Finding a gym**: Quick searches, Gyms near you, Machines and trips,
  Saved gyms, Recently viewed, Browse suburbs, Other cities.
- **Training**: Workout (build one, and Up next), **Last workout** (what,
  when, how much, and Again), This week, **This month** (workouts, time,
  weight lifted and records, as the monthly report counts them), **Muscles
  trained** (when you last trained each, from your log: not whether one's
  ready), **Tools** (interval timer, plates, 1-rep max, exercises).
- **Weather**: Weather (one line) and **Weather by the hour**.
- **You**: Collection, **Body weight** (your latest weigh-in and the change,
  on the device only).

Home starts as it was, with the weather in one line. Each widget says plainly
when there's nothing in it yet, and the limited website leaves out the ones
that need GymGO's server. The list is `apps/mobile/src/lib/homeWidgets.ts`.

### Weather (MET Norway, free, no key)

Home has the weather for where you're searching, in one line: the
temperature and weather now, the area, and when MET Norway made the forecast
("MET Norway, 8:17 pm"). The map has a small circle under its buttons with
the symbol and the temperature; tap it for the words and the source. °C,
or °F in the United States. On Home it's a widget: **Weather** (one line) or
**Weather by the hour** (the next six hours).

The symbols are MET Norway's own for its forecast (from Yr's set, © 2015–2017
Yr, MIT licence: `apps/mobile/assets/weather/LICENSE.txt`), one for each of
its 83 symbol codes, made into 144-pixel WebP pictures by
`node scripts/weather-icons.mjs` (in `apps/mobile`). In dark mode they sit on
a pale disc, as they're drawn for a white page. The map's circle is always
there: with no forecast it shows a thermometer and a dash, and a tap says why
(loading, MET Norway unreachable, or the weather switched off).

It's MET Norway's forecast (Norway's national weather service,
Locationforecast 2.0 at `api.met.no`): free for any use, including an app
that sells a subscription, with credit (CC BY 4.0), which the card and the
circle give. GymGO keeps to its terms: the server says who it is in the
User-Agent (`GymGO/1.0` and `GYMGO_PUBLIC_URL`, or `https://gymgo.site`,
plus `GYMGO_CONTACT_EMAIL` when set), keeps each forecast until its
Expires, asks again with If-Modified-Since, and asks once per map square
for everyone in it.

**Your location stays on your device.** The app sends the server the same
block of map squares it uses to ask for gyms (about 30 km across, the same
for everyone in it), and the forecast is for the middle of your own square
(about 11 km across), so it's called "the Melbourne CBD area", never your
spot. MET Norway sees GymGO's server and that point, not you. The Privacy
Policy says so (version 2026-11-04).

Nothing shows while it loads, if MET Norway can't be reached and there's
no forecast from the last six hours, without an account, or on the website
with no server; never a made-up temperature. To switch it off on a server,
set `GYMGO_WEATHER=off`.

### Sign in with Google and Apple

Both are built, and both are **off until you set them up**, because each
needs you to register GymGO with Google or Apple. **Continue with Google**
shows on the sign-in and create-account page (and Profile's sign-in card)
all the same: until the server has a Google client id, pressing it says
"Sign in with Google isn't on yet. Use your email for now." Once you add
the client id below, the same button signs people in. GymGO checks every
sign-in on the server: the token's signature against Google's or Apple's
published keys, that it was made for your app, that it's in date, and a
one-time code against replay. It never learns a Google or Apple password.
It never quietly joins a Google or Apple sign-in to an existing
email-and-password account with the same address (GymGO doesn't check the
emails people sign up with, so that could be someone else's account); the
account's owner connects Google or Apple from **Account** instead.

**Google** (free):

1. In [Google Cloud Console](https://console.cloud.google.com), make a
   project, then APIs & Services → OAuth consent screen: External, app name
   GymGO, and add yourself as a test user.
2. Credentials → Create credentials → OAuth client ID, once per place you
   run GymGO:
   - **Web application**, for the browser: add `http://localhost:8081` under
     both Authorized JavaScript origins and Authorized redirect URIs, and
     `https://gymgo.site` the same way for the live website.
   - **iOS**, for the Xcode build: the bundle ID is your app id
     (`com.yourname.gymgo`; the Mac launcher prints it).
   - **Android**: package `app.gymgo.local` and your debug key's SHA-1.
3. Put the client ids in `apps/server/.env.local` (make the file):

   ```
   GYMGO_GOOGLE_CLIENT_ID_WEB=1234-abc.apps.googleusercontent.com
   GYMGO_GOOGLE_CLIENT_ID_IOS=1234-def.apps.googleusercontent.com
   ```

   Client ids aren't secrets. Start GymGO again: the server says `Sign in
   with Google: on`, and the Mac launcher remakes the Xcode project so
   Google can hand the sign-in back to the app.

**Apple** needs a paid Apple Developer Program membership ($99 a year): a
free Personal Team can't sign an app that has Sign in with Apple, so it's
off by default and nothing here turns it on for you. With a paid team, add
`GYMGO_APPLE_SIGN_IN=on` to `apps/server/.env.local` and run the Mac
launcher with `--xcode --team YOURTEAMID`: the Xcode project gets the
capability, and the server accepts tokens for your app id. Apple's button
shows on iPhone only (Apple's sign-in on the web and Android needs a
separate Services ID, not set up here).

Until then, email and password work as before. Apple's button doesn't
show; Google's does, and says it isn't on yet when pressed.

### GymGO Pro (subscriptions, through Stripe)

People pay by card, Apple Pay or Google Pay on Stripe's checkout page
(whichever are turned on in Stripe's settings; the Pro page names only those),
or with PayPal through GymGO's own PayPal account, from its own button, once
PayPal's keys are set. On the website, with Stripe's publishable key set, the
Pro page also shows Apple Pay's own button on Apple devices and Google Pay's
elsewhere, which open the wallet in one tap. `docs/PAYMENTS.md` has what to
switch on, and the legal wording PayPal and the wallet buttons need before
they take real payments.

GymGO has two plans. When it first opens it asks **which country is
yours**; you can change it in Profile → Country. **Free** is everything that
tells you the truth about a gym in that country: every gym and city, the
answer for your visit and why, the source behind every fact, prices and hours
where published, reviews, photos, members' machine reports and the workout
builder, plus logging your workouts with the rest timer, plate calculator,
your records and your history. A gym's page opened from a link or your
saved list always opens, wherever the gym is.

**Pro** is for going further and keeping more:

| | Free | Pro |
|---|---|---|
| Gyms worldwide | Your country | Every country, wherever you travel |
| Saved gyms | Up to 10 | Unlimited |
| Compare side by side | 2 gyms | 4 gyms |
| Meet in the middle | You and one friend | Up to 5 of you |
| Workout library | Build and share | Save workouts to your account, reopen them on any device |
| Progress charts | Your records, rep records and history | A chart for every exercise: 1-rep max, heaviest, best set, volume or reps |
| Next-session targets | Last time's numbers | What to lift next, worked out for you |
| Lift goals | One at a time, with how close you are | Up to 20, with about when you'd get there and the sets that mean you're ready |
| Check-up | How many lifts are going up, and one finding | Everything your last 8 weeks say, with what to try and each lift's change |
| Against last time | Last time's numbers beside each set | How far ahead or behind you are, live, set for set |
| Bar path | Reps counted and timed | The line the weight takes on each rep of 16 lifts, and how far it strays |
| Muscle balance | Sets per workout | Every muscle over 4 weeks, 3 months or a year against the span before, on a body map and week by week, and the ones you've missed |
| Warm-up sets | Mark any set as a warm-up; plates for any weight | A warm-up ramp to your weight, with the plates, on the plate calculator or added to a workout |
| Gym notes | — | Your own notes on each gym, on your device |
| Your plates | The usual set | The plates your gym has, for the sums and warm-ups |
| Colour themes | Indigo; light, dark or Dim; the Standard and Minimal looks; text size, bold text, reduce motion, the layout, 12- or 24-hour clock, GymPal's button and side, the Standard map | Twelve accents (Rainbow and Camo too) or your own colour, eighteen looks (Frost, Liquid, Daylight, Aurora, Titanium, Onyx, Paper, Blueprint, Material, Soft, Clay, Retro, Dots, Neon, 8-bit, Comic, Terminal, Classic), corner styles, three more map styles (Muted, Classic, Deep blue) |
| Interval timer | Tabata and EMOM | Your own work, rest and rounds; keep up to 10 |
| 1-rep max | Your estimated max, and 90%, 80% and 70% | Every step from 100% to 50% with plates, and what you could lift for 2 to 12 reps |
| Streak freeze | — | One missed week a month doesn't end your streak |
| Profile ring | Your picture | Ringed in your accent |
| Celebrations | Confetti for a record or a goal met | Your pick: confetti, fireworks, gold stars or emoji |
| Lifetime stats | — | Every kilo, rep and hour added up, your favourites, and what the weight compares to; shareable as a picture |
| Arcade sounds | Marimba and bells | The workout and check-in sounds as chip tunes, picked in Appearance (the cards keep theirs) |
| GymPal, the AI assistant | 20 questions a day | 100 a day from a stronger paid model, longer chats and answers, workouts built in the chat, and (switched on in the chat) answers that know your training |

One plan, tax included:

| | Australia | United States |
|---|---|---|
| Monthly | A$3.99 | US$2.99 |
| Yearly | A$29.99 (save 37%) | US$19.99 (save 44%) |

Pro also has **Build with GymPal** (say what you'd like, "45 minutes,
dumbbells only", and GymPal builds the workout from GymGO's exercises, ready
to start), a **coach's note** from GymPal on a workout you log, and a **Pro
badge** by your name where friends see it (the feed, comments, friends and
challenges). Until Update 358 these were a second, dearer plan. It isn't
sold any more; someone still paying for it counts as Pro and keeps its 300
GymPal questions a day (`MAX_PRICES`, `GYMPAL_PLANS.max`).
There's no Duo or family plan (the owner's call, 24 Nov 2026).

The prices live in `packages/domain/src/plans.ts` (`PRO_PRICES`); change them there and run the setup below again. Existing
subscribers keep the price they signed up at.

**Gift Pro** is a year of Pro paid once (A$29.99 or US$19.99, a year's
price): paying gives a code like `K7QM-2XPH-9RTA` on the Pro screen to send
on, and whoever enters it under **Have a gift code?** gets a year of Pro (a
second gift adds a second year). It doesn't renew. A code someone guesses
is unlikely: 10 tries a day per account, and 31¹² possible codes.

**Partner day passes**: where GymGO has an agreement with a gym, an admin
adds a pass for it (`POST /api/admin/passes`), and the gym's page offers it:
the pass price and GymGO's booking fee shown apart with the total, a day in
the next week, then Stripe's checkout. Paying gives a pass code on the gym's
page to show at reception. **No gym has a pass**: there are no agreements
yet, and GymGO never lists one a gym hasn't made.

Gift prices live in `packages/domain/src/perks.ts`; the setup below
creates them in Stripe beside Pro's. All of this is the owner's to decide,
and is tested only against a pretend Stripe here.

People pay on **Stripe's own checkout page**, so GymGO never sees a card.
They manage or cancel on Stripe's page too (Profile → Manage subscription),
and keep Pro to the end of what they paid for. If Pro ends, nothing they
saved is deleted; they just can't add more than Free allows. Deleting an
account cancels its subscription first.

**Until you connect Stripe, Pro isn't on sale**: the Pro screen shows the
planned prices and says "Not on sale yet". To connect it (test mode, no real
money):

1. Make a free account at stripe.com. Stay in **Test mode**, go to
   Developers → API keys and copy the **Secret key** (it starts `sk_test_`).
2. Copy `apps/server/.env.example` to `apps/server/.env.local` and put the
   key after `STRIPE_SECRET_KEY=`. That file is git-ignored; the key stays on
   your computer and the app never sees it.
3. Create GymGO Pro in your Stripe account (the product, its four prices,
   GymGO's icon for the checkout page and the manage-subscription page).
   This charges nobody:

   ```bash
   npx pnpm@10 --filter @gymgo/server stripe:setup
   ```

4. Start GymGO as usual. The server says `GymGO Pro payments (Stripe): on,
   test mode`. Sign in, open Profile → GymGO Pro, pick a plan, and pay with
   Stripe's test card **4242 4242 4242 4242**, any future date, any CVC.

**Free trial.** A new account can try monthly Pro free for 7 days (3 until
13 Dec 2026), once, in
its first 30 days (`TRIAL_DAYS` and `TRIAL_OFFER_DAYS` in
`packages/domain/src/plans.ts`). The server decides who's offered it (the
account's age, and that it has never had a subscription, a trial included);
the Pro screen shows the offer, the date it runs out and the date of the
first payment, and asks Stripe for the trial only when it showed one. Stripe
takes the card at checkout and charges the monthly price when the trial
ends, unless it's cancelled first. Card networks expect a reminder before a
trial turns into a charge: turn on Stripe's trial-ending email in Settings →
Billing → Subscriptions and emails (Stripe doesn't send it from a sandbox).

Stripe's checkout page wears GymGO's look: its name and icon, the app's
indigo on the pay button, its light grey background, Inter and rounded
corners (`CHECKOUT_LOOK` in `apps/server/src/billing.ts`). GymGO sells Pro
itself, so each checkout turns off Stripe's Managed Payments (Stripe as the
seller), which Stripe now switches on for new accounts and which would
refuse GymGO's renewal terms on the page.

**Webhooks** (recommended): they tell GymGO about renewals, failed payments
and cancellations as they happen. Without them Pro still turns on straight
after checkout, and the app re-checks with Stripe now and then. On your
computer, install the Stripe CLI and run
`stripe listen --forward-to localhost:4000/api/billing/webhook`, then put the
`whsec_…` it prints after `STRIPE_WEBHOOK_SECRET=`.

**Taking real money** needs more than a live key, and none of it is done:

- The server has to be hosted on a public `https://` address, with a webhook
  endpoint added in Stripe for `checkout.session.completed` and
  `customer.subscription.*`. `deploy/` does the hosting
  ([Put GymGO online](#put-gymgo-online-free-hosting)); nothing is on a
  public server yet.
- The Terms of Service, Privacy Policy and Refunds pages exist (`/terms`,
  `/privacy`, `/refunds`) and the Pro screen links them; add their addresses
  to Stripe's public business details too, and have a lawyer read them.
- Stripe's customer emails turned on: receipts, and a reminder before a
  yearly plan renews (see [Legal basics](#legal-basics)). The renewal terms
  are already shown under the buy button.
- Tax: in Australia, registering for GST once turnover reaches A$75,000; in
  the US, sales tax on subscriptions varies by state. Stripe Tax can work it
  out. Prices are set tax-inclusive so what's shown is what's paid.
- **App stores.** Apple and Google have their own rules for selling
  subscriptions inside an app, and they differ by country and change often.
  As of writing, Apple requires its own in-app purchase for digital
  subscriptions except where a country's rules allow links to outside
  payment (the US storefront allows it); Google Play has similar rules with
  its own exceptions. Check both stores' current policies before submitting.
  So a store build hides the buy button unless `EXPO_PUBLIC_NATIVE_CHECKOUT=on`
  is set on purpose; in Expo Go and the browser it's always there.

The setup refuses a live key (`sk_live_…`) unless you add `--live`.

### GymGO online from your PC (free, no card)

Your PC can be GymGO's server for everyone: the GymGO server serves the web
app itself, and a free **Cloudflare Tunnel** gives it a public https
address. Nothing to open on your router, no account needed to start, no
card. It's online while the window stays open and the PC is awake; members'
accounts, photos and workouts are kept on your PC.

1. **Install Cloudflare's tunnel program** (once), then open a new PowerShell:

   ```powershell
   winget install --id Cloudflare.cloudflared
   ```

2. **Go online** (the first time builds the web app, a few minutes):

   ```powershell
   & "$HOME\GymGO\scripts\gymgo.ps1" -Update -Online
   ```

   It prints **GymGO is online at https://…trycloudflare.com**: send that
   link to anyone. Ctrl+C takes GymGO offline. Don't run the normal
   launcher at the same time (both use port 4000).

3. **Keep the PC awake** while it's online: Settings → System → Power →
   Screen and sleep, "When plugged in, put my device to sleep after":
   Never.

What changes when it's online (`scripts/online.mjs`): the web app is the
full GymGO, not the limited website, and asks for an account; the server
has a public address, so it never makes the ready-made Pro test account and
**switches off one made earlier** (its password is printed in this README),
signing it out everywhere; rate limits go by each visitor's own address.
Before you tell people about it, set who runs GymGO for the legal pages
(`GYMGO_LEGAL_NAME`, `GYMGO_CONTACT_EMAIL`), and, for "Forgot password",
`GYMGO_SMTP_URL`, all in `apps/server/.env.local`.

**gymgo.site follows it.** The website asks `https://app.gymgo.site` as each
page opens: while your PC answers there, gymgo.site is the full GymGO
(accounts, reviews, members' photos, GymPal), talking to your PC; while it
doesn't, gymgo.site is the limited version. So it needs the fixed address
below: a quick tunnel's address is new each time, and gymgo.site can't find
it, so with one gymgo.site stays the limited version. See "One website, two
versions" under "The website on GitHub Pages".

**An address that stays the same** (`app.gymgo.site`): the quick tunnel's
address is new each start. For your own, all free:

1. Make a Cloudflare account, **Add a site**: `gymgo.site`, Free plan.
   Cloudflare copies your DNS records. Check the four `A` records for
   `gymgo.site` (GitHub's, `185.199.108-111.153`) and any `www` record are
   there, and set each to **DNS only** (the grey cloud, not orange):
   GitHub Pages keeps the website's https certificate itself. Then in
   Namecheap (Domain List → gymgo.site → Nameservers → Custom DNS) put the
   two nameservers Cloudflare shows. The website keeps working throughout;
   the switch takes from minutes to a day.
2. In Cloudflare: **Zero Trust → Networks → Tunnels → Create a tunnel**,
   type Cloudflared, name it `gymgo`. Copy the token from the install
   command it shows (the long text after `install`); don't run that
   command.
3. On the tunnel, **Public hostname → Add**: subdomain `app`, domain
   `gymgo.site`, service **HTTP** `localhost:4000`.
4. Add to `apps/server/.env.local` (it holds a secret: never share it or
   commit it):

   ```
   CLOUDFLARE_TUNNEL_TOKEN=the-token
   GYMGO_PUBLIC_URL=https://app.gymgo.site
   ```

5. Run `-Online` again: GymGO is at **https://app.gymgo.site**, every
   time, and gymgo.site is the full GymGO whenever it's running.

### Put GymGO online (free hosting)

Everything above runs on your own computer. To have GymGO on the internet,
for friends to use on their phones and for real Pro payments, it needs a
server that's always on. `deploy/` has everything for one machine:

- **The GymGO server** in a container, its database, members' photos and
  backups in `deploy/data`.
- **Caddy** in front of it, which gets and renews an HTTPS certificate by
  itself and serves **the web version of the app** at the same address
  (`https://your-domain`). The server's legal pages are there too
  (`/terms`, `/privacy`, `/refunds`, `/community`).
- **A copy of the database every day**, kept 14 days (the privacy policy
  promises a deleted account leaves the backups within that time).

**A free server: Oracle Cloud's Always Free tier.** It includes an Arm
virtual machine of up to 4 cores and 24 GB of memory, with 200 GB of disk,
free with no time limit (as of writing; check the current offer). Making the
account needs a card to prove who you are; the Always Free resources aren't
charged.

1. Make an account at **cloud.oracle.com**. Pick your home region near your
   users (Sydney or Melbourne for Australia); it can't be changed later.
2. **Compute → Instances → Create instance.** Image: **Ubuntu 24.04**.
   Shape: **Ampere, VM.Standard.A1.Flex**, 2 OCPUs and 12 GB (inside the
   free allowance). Add your SSH public key (or let it make one, and save
   it). Create. If it says it's out of capacity, try another availability
   domain or try again later. Note the instance's **public IP address**.
3. **Open the web ports:** on the instance's page, its subnet → its
   **security list** → **Add ingress rules**: source `0.0.0.0/0`, TCP,
   destination ports `80,443`. (The setup script opens them in the server's
   own firewall.)
4. **A name for it.** A free subdomain from **duckdns.org**: sign in, add a
   name, and set it to the instance's IP, giving `gymgo-yourname.duckdns.org`.
   Or point a domain you own at the IP (an `A` record).
5. **Sign in to the server and set it up.** On your computer (PowerShell
   on Windows, Terminal on a Mac):

   ```bash
   ssh ubuntu@YOUR.SERVER.IP
   git clone https://github.com/ashenkodituwakku/GymGO.git
   cd GymGO && git checkout claude/friendly-johnson-9rzxrj && cd deploy
   bash setup.sh        # installs Docker, then makes deploy/.env
   nano .env            # set GYMGO_DOMAIN and GYMGO_PUBLIC_URL (and the rest you use)
   bash setup.sh        # builds and starts GymGO (a few minutes the first time)
   ```

   If the repository is private, GitHub asks for a password when cloning:
   use a personal access token (GitHub → Settings → Developer settings →
   Personal access tokens) with read access to it.
6. Open `https://your-domain`: that's GymGO's web app. `https://your-domain/terms`
   shows the terms with the details you put in `.env`.

Then, as you need them:

- **Phones:** build the app pointed at the hosted server. On a Mac:
  `GYMGO_SERVER_URL=https://your-domain bash ~/GymGO/scripts/gymgo-mac.sh --xcode`.
  For any other build, set `EXPO_PUBLIC_API_URL=https://your-domain`.
  (Expo Go, through the launcher, keeps using the server on your computer.)
- **Stripe:** in Stripe, **Developers → Webhooks → Add endpoint**:
  `https://your-domain/api/billing/webhook`, with the events
  `checkout.session.completed` and `customer.subscription.created`,
  `.updated` and `.deleted`. Put its signing secret in `.env` as
  `STRIPE_WEBHOOK_SECRET`, and add your Terms, Refunds and Privacy page
  addresses in Stripe's public business details. Then
  `sudo docker compose up -d` to restart with the new settings.
- **Email** (password reset links and bug reports): set `GYMGO_SMTP_URL`
  as in [Report a bug](#report-a-bug).
- **Make yourself a moderator:**
  `sudo docker compose exec app node --import tsx src/cli.ts moderator you@example.com`.
- **Update** to the latest GymGO, keeping all data: `bash update.sh`.
- **Or let it update itself:** `bash autoupdate.sh --install` (once, in
  `deploy`). Every hour, at 23 minutes past, it looks for a newer commit
  on the branch. It updates only once GitHub's checks on that commit have
  finished with none failed, and only as a fast-forward (a server with
  changes of its own is left alone). What it did is in
  `~/gymgo-autoupdate.log`; `bash autoupdate.sh --remove` stops it. It puts
  each new commit live within the hour, so if you'd rather choose when,
  keep running `bash update.sh` yourself.
- **Logs:** `sudo docker compose logs -f app`.
- **Backups off the server.** The daily copies sit on the same disk, so
  copy the whole data folder somewhere else now and then (photos included).
  From your computer:
  `scp -r ubuntu@YOUR.SERVER.IP:GymGO/deploy/data ./gymgo-data-backup`.
  To restore a copy: `sudo docker compose stop app`, copy a file from
  `data/backups/` over `data/gymgo.db`, delete `data/gymgo.db-wal` and
  `data/gymgo.db-shm`, then `sudo docker compose start app`.
- **Keeping the free server.** Oracle may reclaim an Always Free instance
  that sits almost idle (low processor, network and memory use) for a week.
  Upgrading the account to Pay As You Go keeps the same free allowance and
  avoids that; set a budget alert in Oracle's billing settings to be sure
  nothing is ever charged.
- **On a network that inspects HTTPS** (some offices), the build can't
  download packages until it trusts that network's certificate. Give it as
  a build secret named `extra_ca`: add `secrets: [extra_ca]` under each
  service's `build:` in an override file, with a top-level
  `secrets: { extra_ca: { file: /path/to/certificate.pem } }`.

Other free options work too, as long as the machine keeps its disk: the
same `deploy/` folder runs on any Linux server with Docker. Google Cloud's
free e2-micro has only 1 GB of memory, too little to build the web app on
it; build the images on another machine and copy them over.

### The website on Netlify

GymGO's website is at **https://gymgo.site**, on Netlify (project
`gymgowebsite`). It's the app's own code, exported for the browser by
`scripts/netlify-build.sh`, which `netlify.toml` runs. A few things differ
from the app:

- **The limited version, for now.** `netlify.toml` sets
  `EXPO_PUBLIC_LIMITED=on` (`apps/mobile/src/lib/limited.ts`): the website
  runs with no GymGO server, on the real gyms built into the app (major
  cities in the US, Australia and Europe, from OpenStreetMap), with every
  built-in city open, since Pro can't be bought there. Demo mode is off and
  hidden. A banner on every screen says how many cities are built in and
  that accounts and reviews come with the full version; Profile says what
  the full version adds. What needs the server is left out rather than
  offered: members' photos and reports, reviews, notes, owners' claims, day
  passes, Search this area, places with no gyms built in, friends,
  leaderboards, saved workouts and the training log, bug reports and
  offline country packs. Delete that line (and set `GYMGO_SERVER_URL`) to
  show the full app. More cities: `packages/world-data` (see its README).
- **No account needed.** `netlify.toml` sets `EXPO_PUBLIC_ACCOUNT=optional`,
  so the website can be used as a guest; signing in is only for what the
  server keeps. gymgo.site (on GitHub Pages), the app, and GymGO on your computer need an account
  (`apps/mobile/src/lib/accountRule.ts`). Delete that line to lock the
  website too.
- **No server yet.** Without one the website works on its own: the gyms
  built into the app, saved gyms and training kept in that browser, and no
  signing in, reviews, members' photos or Pro. To connect a server, run it
  somewhere public (see "Put GymGO online" above) with `GYMGO_PUBLIC_URL`
  set to `https://gymgo.site`, then in Netlify add the environment variable
  `GYMGO_SERVER_URL` with the server's own address and deploy again. The
  website then passes `/api` and the legal pages on to it, as Caddy does,
  so the browser only ever talks to gymgo.site.

What else the website has:

- **Build plugins** (`netlify.toml`; Netlify installs them itself).
  *Lighthouse* scores every deploy's performance, accessibility, best
  practices and SEO, shown in the deploy's summary; it reports and never
  fails a deploy until you give it thresholds. *Sitemap* writes
  `sitemap.xml` for search engines. Netlify's Next.js plugin is told to
  stand aside, as the site isn't a Next.js one.
- **How it looks when shared or saved.** `apps/mobile/public` holds the
  page template (its description, and the preview a shared link shows),
  the preview picture, the icons for adding the site to a home screen, and
  `robots.txt`. The build adds the site's own address where one is needed.
  To change the pictures, edit `apps/mobile/scripts/site-images.mjs` and run
  `node scripts/site-images.mjs` in `apps/mobile`.

### The website on GitHub Pages

The website can be published free on GitHub Pages, as long as the
repository is public; use it while Netlify's credits are used up, or
instead of Netlify. `.github/workflows/pages.yml` builds it with
`scripts/pages-build.sh` on every push to `claude/friendly-johnson-9rzxrj`
that changes the app, and publishes it to
**https://ashenkodituwakku.github.io/GymGO/** (gymgo.site now: see the end
of this section).

Two settings come first, once, by an owner of the repository on GitHub:

1. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
2. **Settings → Environments → github-pages → Deployment branches and
   tags:** add `claude/friendly-johnson-9rzxrj`. Pages lets only the
   default branch publish until a branch is added here.

Then push again, or open the failed run under **Actions** and choose
**Re-run all jobs**.

How it differs from Netlify:

- **It lives under `/GymGO/`** until a custom domain is set. The build is
  told the path (`GYMGO_BASE_URL`, read in `apps/mobile/app.config.js`) and
  puts it in front of every link.
- **No rewrites.** A gym's link opened directly (`/GymGO/gym/…`) gets
  `404.html`, which is the app again and shows the right screen; the
  browser sees a 404 status, so search engines list only the home page.
- **No headers, no plugins, no server of its own.** Pages can't send the
  headers in `netlify.toml` or pass `/api` on to a server, and there's no
  Lighthouse or sitemap plugin. The full version talks to the server at
  its own address instead (below).

**One website, two versions.** As a page opens, it asks the GymGO server
whether it's on (`GET /api/health`, started in the page itself so the
answer is ready by the time the app has downloaded; up to 3 seconds):

- **It answers:** the full GymGO, talking to that server: accounts,
  reviews, members' photos, Pro, GymPal. It needs an account, as the app
  does: every page asks you to sign in first and then takes you where you
  were going. The legal pages and Report a problem stay open.
- **It doesn't** (off, asleep, or no answer in time): the limited version,
  with the gyms built in and its banner, asking the server nothing more. A
  sign-in made in the full version is kept, untouched, for when it's back.
- **It changes while a page is open:** the page asks again when you come
  back to its tab, every five minutes while it's in view, and when the full
  version can't reach the server. A bar across the top then offers the
  other version (**Switch** opens the page again); it never swaps by
  itself, in case you're in the middle of something.

The server is whatever answers at **https://app.gymgo.site**: a hosted one
("Put GymGO online") or your PC ("GymGO online from your PC"). A server
whose `GYMGO_PUBLIC_URL` is a gymgo.site address lets gymgo.site talk to it
by itself (`originsFor` in apps/server/src/app.ts); any other website has to
be named in `GYMGO_ALLOWED_ORIGINS`. Until that address exists, every visit gets the limited version, as
before. For a different address, set the repository variable
`GYMGO_SERVER_URL` (Settings → Secrets and variables → Actions →
Variables) and push again, or set it to `none` for the limited version only.
gymgo.site is built from the latest push and the server runs what it last
fetched, so keep them in step: `bash update.sh` in `deploy` on a hosted
server (or `bash autoupdate.sh --install` once), `-Update -Online` on a PC.

To put it on **gymgo.site** instead: in Settings → Pages set the custom
domain to `gymgo.site`, and at the domain's registrar point it at GitHub
(the four `A` records GitHub's custom-domain guide lists, or a `CNAME` for
`www` to `ashenkodituwakku.github.io`), replacing Netlify's. The next build
drops the `/GymGO` path by itself. Doing that takes gymgo.site off Netlify.

### The older website

The first version of GymGO was a Next.js website, and it's still in the
repository. Start it with `gymgo -OldWebsite` (or `pnpm dev`) and open
**http://localhost:3000**. New work goes into the app.

---

A gym discovery and comparison pilot for inner Sydney. It answers three
questions that a map pin and an "open now" badge do not: does this gym have the
equipment I need, what will the visit actually cost, and can a visitor get in at
the hour I want to train?

The organising principle is that **"unknown" is a real answer**. A blank field is
never a no, a missing fee is never A$0, and a fact past its recheck target stops
counting as confirmed. Every result is one of three things, and the difference is
always visible:

| Tier | Meaning |
|---|---|
| **Confirmed match** | Every stated requirement is met by evidence we checked recently. |
| **Needs confirmation** | Could work, but something is unknown, stale or conditional. |
| **Does not match** | A stated requirement is contradicted by what we know. |

## Running it

Requires Node 20.9+ and pnpm. Nothing here needs an API key, a credential, or a
paid service.

```bash
pnpm install

pnpm app          # server + app: opens the browser, QR code for Expo Go
pnpm server       # just the server (http://localhost:4000)
pnpm dev          # website: http://localhost:3000
pnpm build        # website production build
pnpm start        # serve the website production build

pnpm verify       # typecheck + lint + unit tests, every package
pnpm test         # unit tests only
pnpm test:e2e     # website: fresh build + Playwright at 3 viewports
```

Start here: [`/search?q=Surry+Hills&budget=30&date=2026-09-23&time=19:00&eq=squat_rack&eq=cable_station&eq=dumbbells&db=40&r=5`](http://localhost:3000/search?q=Surry+Hills&budget=30&date=2026-09-23&time=19:00&eq=squat_rack&eq=cable_station&eq=dumbbells&db=40&r=5)
— the reference task: a gym near Surry Hills with a squat rack, cable station
and dumbbells to at least 40 kg, admitting a visitor at 7pm for under A$30.

### Signing in

The local development adapter has no passwords: it exists so the permission
rules can be exercised. Go to `/account` and pick an account.

| Account | What it can do |
|---|---|
| Sam (member) | Review, suggest corrections, claim a gym |
| Jo (gym operator) | Starts with nothing; must claim a branch and be approved |
| Ali (moderator) | Decide corrections and reviews. Cannot see ownership evidence |
| Robin (administrator) | Decide ownership claims and see their evidence |

It is refused in a production build unless two separate environment variables
are set deliberately, and when they are, every page carries a warning banner.

### Configuration

Everything is optional; see `apps/web/.env.example`. Without any of it the app
runs with honest "not configured" states rather than fake successes.

| Variable | Effect |
|---|---|
| `GYMGO_DATA_SOURCE` | `demo` (default outside production) or `none` |
| `GYMGO_AUTH_ADAPTER` | `local-dev` or `disabled` (default in production) |
| `NEXT_PUBLIC_MAP_STYLE_URL` | A MapLibre style document; without it the map says so |
| `NEXT_PUBLIC_MAP_TILE_URL` + `NEXT_PUBLIC_MAP_ATTRIBUTION` | A raster basemap. Attribution is required, not optional |
| `NEXT_DIST_DIR` | Build output directory, so a build does not clobber a running dev server |

## Layout

```
packages/domain/     Framework-free rules. No React, no Next, no I/O.
                     The phone and the website run the same search from
                     here, so a pin's colour and a row's verdict can't drift.
packages/melbourne-data/  23 real inner-Melbourne gyms, every fact linked to
                     where it was read (gym websites, OpenStreetMap).
packages/usa-data/   1,044 real gyms in 40 US cities, map-only, from
                     OpenStreetMap. scripts/generate.ts rebuilds it.
packages/au-data/    1,256 more Australian gyms the same way (Sydney,
                     Brisbane, Perth, Adelaide, Canberra, Gold Coast,
                     Hobart, and Melbourne beyond the researched 23), plus
                     Revo Fitness and T1 Fitness from their own websites.
packages/eu-data/    600 real gyms in 15 European cities, map-only, the
                     same way (scripts/fetch.py, then scripts/generate.ts).
packages/osm/        What counts as a gym on OpenStreetMap, and how a mapped
                     gym becomes a map-only record: one copy, used by both
                     generators and by the server's "Search this area".
packages/demo-data/  17 fictional Sydney gyms covering the edge cases.
apps/server/         The API: accounts, saved gyms, reviews, moderation, on
                     Node's built-in SQLite. Free, local, no external services.
apps/mobile/         The iOS and Android app (Expo, React Native).
  src/app/           Tabs (Home, Explore, Saved, Profile), gym page,
                     Compare and Workout.
  src/components/    Map, pins, sheets, place card, filters, body picker.
  src/lib/           The app's voice (copy.ts), theme, filter state,
                     cities (places.ts), location, workout generator.
apps/web/            The earlier Next.js website pilot.
  src/app/           Pages and the /api/v1 server API.
  src/server/        Config, persistence, repositories, auth, moderation.
  e2e/               Playwright specs at 390 / 768 / 1440 px.
deploy/              GymGO online: the server and Caddy (HTTPS, the web app)
                     in Docker, with setup and update scripts.
docs/                Architecture, data model, API, status, launch checklist,
                     and UPDATES.md: every update, numbered.
SECURITY.md          Reporting problems, what's in place, running it safely.
```

## What is and is not done

Every update so far, numbered from the first, is in `docs/UPDATES.md`.

`docs/STATUS.md` separates *implemented locally*, *tested locally*,
*externally integrated*, *native-tested*, *deployed* and *store-approved*, and
does not collapse them into "production ready". Read it before quoting any of
this as finished.

In short: the app runs on your PC in the browser, with a real local server
and database behind it. Its iOS and Android bundles compile, but it has
**not** been run on a real phone or simulator yet. The Melbourne gyms are
real, with sources; most of their details are unknown because the gyms don't
publish them. The other Australian and the US gyms are real but map-only,
from OpenStreetMap, and nobody has checked that each one is still trading;
members' reports are how their prices and door rules get filled in. Nothing
is deployed, and nothing has been submitted to an app store. No gym has been
contacted, and no customer research has been done — the whole product
thesis is still a hypothesis.

## Real data, and what "unknown" means

The 23 Melbourne gyms are real. Names and map positions come from
OpenStreetMap (© OpenStreetMap contributors, ODbL). Prices, hours and
equipment come only from each gym's own website, read on 23 September 2026,
and every fact in the app links to the page it came from. What a gym doesn't
publish is shown as unknown, not guessed. That is why most of them show
**Call first** 📞: for example, no gym states whether a first-time visitor needs
an induction, so none can honestly be a sure thing yet. Nothing here was
supplied by or agreed with the gyms, and none of them has been contacted.

Prices and hours count as current for 30 days after they were checked. After
that the app flags them as due for a recheck.

The 1,044 US gyms are real places on OpenStreetMap, fetched on 24 and 25
September 2026 (© OpenStreetMap contributors, ODbL). The script keeps gyms and fitness
studios you can walk into and drops what the map marks private, gyms inside
hotels, apartment blocks, offices and campuses, generic "Fitness Center"
rooms, and yoga, pilates, barre, cycling, dance and climbing studios. It then
keeps the 40 nearest each city centre. Everything from the map is labelled
community-reported, not checked. Opening hours are used only when they're
mapped in a simple form, and count as member hours, never guest hours. No
US gym is called open for business on the map's word alone.

## Demo data

The 17 Sydney gyms in `packages/demo-data/` are invented. In the phone app,
turn on **Demo mode** in Profile to see them (the older website shows them
when you search a Sydney suburb such as Surry Hills). None of the names,
addresses, prices, hours, equipment or reviews describe a real business. Every
record is flagged `isDemoData`, the interface says so on every page, and
production ingestion refuses records carrying the flag.
