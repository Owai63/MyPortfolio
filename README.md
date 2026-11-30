# ENGINEERED REALITY — Portfolio v7 ("Field datasheet")

Cinematic, high-end portfolio for **Muhammad Owais Iqbal Malik** — Embedded
Systems & IoT Engineer. Concept: **"I build systems that leave the lab."**

The page reads like an instrument and its datasheet: silkscreen-cream ink on
anodised black, phosphor-cyan for signal, amber for work in progress, hairline
rulers and viewfinder brackets for structure — around a **procedural WebGL
workbench**, a dark electronics bench carrying the instruments, screens and
hardware the work was actually built on.

The bench is one continuous room the page moves the camera through, and each
work chapter is staged where that project actually happened — on the mat, on a
screen, or out on the floor behind the bench. Opening a case study lifts the
device onto an inspection stage and takes it apart as you scroll.

### What v7 changed

* **New design system** — Archivo (expanded for display), Martian Mono for
  every readout and label, IBM Plex Sans Arabic for RTL; a warm/cool palette
  and shared mixins (`styles/_tokens.scss`) for labels, rulers, brackets and
  panels.
* **Phones first** — a bottom **dock** (Work · Experience · Contact · CV ·
  Ask AI/Search) where a thumb already is; a header that tucks away while
  reading; a sticky **chapter bar** in the work section; collapsible project
  details, role bullets and skill groups. The home page is ~20 % shorter on a
  phone while showing more.
* **⌘K / Ctrl+K command palette** (also "/") — jump to any section or project
  and search projects **by technology** ("LoRa", "PyTorch", "BLE"), copy the
  email, switch language, open the CV or the assistant.
* **Hero datasheet** — the five-second read (focus → evidence) along the foot
  of the first screen; the whole hero fits a 1280×720 laptop.
* **MYMO2 system schematic** — the featured system drawn as a block diagram
  of the components its record names, with telemetry and FOTA traffic moving
  along the links.
* **Career-span chart** in Experience (every bar is a link to its role;
  colours validated for the dark surface), roles grouped by employer.
* **Capabilities with evidence** — each group links to the case studies that
  prove it ("Proven in"), plus an Applied ML & Computer Vision group built from
  the violence-detection and wheelchair records.
* **Case studies** — breadcrumb, spec header, sticky contents rail with
  scroll-spy, previous/next navigation; fixed the horizontal overflow the v6
  page had on every screen size.
* **Project index search** (name or technology, both languages).
* **The assistant only appears when its server answers** `/api/health`, so
  the static mirror never shows a chat that can only fail.
* **Graceful no-3D mode** — with reduced motion, no WebGL or a low-power
  device, the device windows show each project's illustration instead of a
  hole onto a still photograph, and case studies skip the canvas entirely.
* **RTL camera framing** — the 3D framing now mirrors with the layout, so in
  Arabic the device sits opposite the copy instead of under it.
* **Lighter images** — project illustrations served as WebP (9.7 MB → 0.65 MB).

## Stack

React 18 · Vite 5 · TypeScript · React Three Fiber + drei (Three.js) · GSAP
ScrollTrigger · Lenis · Framer Motion (loader only) · React Router · SCSS
Modules + a CSS-custom-property design system.

## Commands

```bash
npm install        # install dependencies
npm run dev        # development server (http://localhost:5173)
npm run build      # production build → dist/   (runs tsc then vite build)
npm run preview    # preview the production build
npm run typecheck  # tsc -b --noEmit

npm run fallback   # re-render the static hero still from the live scene (dev server must be running)
npm run og         # re-render the Open Graph share image
npm run photos     # OPT-IN: downscale pics/ into public/assets/photos/ — see "Reference photographs"

npm run translate        # fill any missing English→Arabic strings (needs GEMINI_API_KEY)
npm run translate:check   # CI gate: exit 1 if any English string has no translation
npm run server            # Node/Express server: serves dist/ + the /api/chat proxy
```

**Development:** `npm run dev` · **Production build:** `npm run build`

## Structure

```
index.html                 Vite entry (meta, OG, fonts)
src/
  main.tsx  App.tsx         bootstrap + router (lazy case studies)
  data/content.ts           SINGLE SOURCE OF TRUTH — all copy/facts, no invented claims
  styles/                   tokens + global design system
  lib/                      quality tiering, media queries, reveal, Lenis, scroll choreography
  three/
    BenchStage.tsx          capability gate: live scene, or the static still
    SceneFallback.tsx       still image for no-WebGL / low-tier / reduced-motion
    sceneState.ts           mutable state shared between scroll and the render loop
    bench/
      BenchCanvas.tsx       renderer, lighting rigs, camera rig, post-processing
      Workbench.tsx         scene graph; bench mode and inspect mode
      layout.ts             where every prop stands + derived screen poses
      cameraPath.ts         the camera stations the page is choreographed against
      assembly.ts           one displacement model for both assemble and explode
      textures.ts           every surface map, drawn on a 2D canvas at startup
      materials.ts          shared bench materials + per-device material sets
      parts/                PCB, populated components, wires, LEDs, radio, shells
      props/                desk, chair, light, dressing, monitors, laptop,
                            instruments, and the room behind the bench
      screens/              the console programs the bench screens run
      devices/              one model per chapter + the registry that stages them
  components/
    Nav                     header + phone menu sheet (scroll-spy, hide-on-scroll)
    MobileDock              phone control strip (sections · CV · assistant)
    CommandPalette          ⌘K / Ctrl+K / "/" — sections, projects by tech, actions
    Loader, RouteFallback
    chat/ChatWidget         the assistant (health-gated)
    ui/                     Button, Icon, Led, Reveal, SectionHeading,
                            SectionLink, TagList, Toaster
    sections/               Hero, Work, FeaturedSystem (schematic), Experience,
                            Capabilities, About, Closing, Contact, Footer
    visuals/ProjectVisual   project illustration (or code-rendered SVG)
  lib/                      overlays (palette/chat events + health probe),
                            scroll, search, periods, status, useLiveScene,
                            useActiveSection, useFocusTrap, useLocalTime, …
  routes/                   Home, AllProjects, CaseStudy, NotFound
public/assets/generated/    conceptual art + the rendered hero still
public/assets/photos/       reference photographs (absent by default — see below)
```

## Homepage order

Loader → Hero (+ datasheet) → **01 Work** (six chapters on the bench, the MYMO2
schematic, more builds) → **02 Experience** (career chart + roles) →
**03 Skills** → **04 About** (education, medals, credentials) → Closing
(philosophy over the bench's last shot) → **05 Contact** (+ open to) → Footer.
Nav: Work · Experience · Skills · About · Contact.

## Case studies

`/work/mymo2` · `/work/shooting-range` · `/work/device-management` ·
`/work/lifecycle-database` · `/work/violence-detection` (+ `/work/wheelchair`).

## Bilingual (English ⇄ Arabic)

English is the only side that is authored. Arabic is generated **once, at build
time**, into a flat map (`src/i18n/ar.json`) that ships inside the bundle — the
browser never translates anything at runtime, so there is no per-visitor cost
and no half-translated first frame.

```bash
npm run translate         # translates only what's new; existing strings are never re-sent
npm run translate:check   # fails if any English string is missing an Arabic counterpart
```

`src/i18n/surface.ts` defines "every English word on the site" (content, ui,
copy, image alt text). **Never hardcode visible English in a component** — it
would bypass the surface and stay English forever. Hand-approved wording lives
in `src/i18n/curated.ar.ts` and always wins over machine output (all v7 copy
was translated there by hand, so the v7 changes needed no API calls).

See [`BILINGUAL_CHATBOT_SETUP.md`](./BILINGUAL_CHATBOT_SETUP.md) for the full guide.

## Deployment

The same codebase deploys to two places. `VITE_BASE` is the only difference —
it is why every `public/` path in TypeScript goes through `src/lib/asset.ts`
rather than a hardcoded leading slash.

| Target | Build | Serves | Chat assistant |
|---|---|---|---|
| **GitHub Pages** — [owai63.github.io/MyPortfolio](https://owai63.github.io/MyPortfolio/) | `VITE_BASE=/MyPortfolio/ npm run build` | static `dist/` | ✗ (static host, no backend) |
| **Node server** (droplet) | `npm run build` | `npm run server` → `dist/` + `/api/chat` | ✓ |

Pages deploys automatically from `main` via `.github/workflows/static.yml`.
The build needs no secrets, because translations are pre-generated and committed.
`GEMINI_API_KEY` is only required by the Node server, for the chat assistant.

## Content integrity

Core portfolio content comes from the previous site (`_backup_original_v5/`). The violence-detection case study is based on the owner's later technical report and genuine held-out RTX 4050 results. **No unsupported metric, technology, client, or product claim was invented.** Read **[`CONTENT_AUDIT.md`](./CONTENT_AUDIT.md)** before publishing; it records the remaining naming, credential, and date checks.

## Companion docs

- [`CONTENT_AUDIT.md`](./CONTENT_AUDIT.md) — discrepancies, unverified claims, privacy, moved content.
- [`PERFORMANCE_NOTES.md`](./PERFORMANCE_NOTES.md) — bundle, adaptive quality, render-loop hygiene.

## Accessibility & performance highlights

Semantic landmarks, logical headings, keyboard nav + visible focus, skip link,
focus-trapped menu / palette / phone assistant (combobox pattern in the
palette), `prefers-reduced-motion` throughout, complete no-WebGL/static
fallback, code-split 3D, adaptive DPR/quality, off-screen render pause, no
allocation in the render loop, GSAP/ScrollTrigger cleanup, no layout shift, no
horizontal overflow at any width. Details in `PERFORMANCE_NOTES.md`.

## Secrets

No tokens are committed. `.env*`, `*.token`, and provider token files are
git-ignored. Do not paste any Hugging Face / Higgsfield token into source —
keep it in an ignored `.env` only.

## The workbench scene

Everything in the scene is generated in code — there are no model files and no
texture downloads. Solder mask, copper routing, silkscreen designators, the
printed rating label, wood grain and the cutting mat are all rasterised onto a
2D canvas once at startup; the geometry is assembled from primitives. That is
a few tens of kilobytes of JavaScript instead of several megabytes of GLB and
PNG, it stays sharp at any zoom, and — because every part is a named object
rather than a baked mesh — the exploded views come free.

### How each chapter is staged

`three/bench/devices/registry.tsx` is the single place that decides this. Every
chapter declares where it happens, and the camera path is generated from that —
so the moves mean something rather than being six variations on a push-in.

| Chapter | Staged | What it does |
| --- | --- | --- |
| MYMO2 tracker | mat | Unit assembles on the cutting mat and powers up — status LED on a firmware double-blink, antenna radiating. The monitor behind it draws the unit's own live track. |
| Shooting range | room | The camera turns away from the bench to a section of track laid on the lab floor. The controller case *is* the thing that moves: it rides a carriage with a training target bolted on beside it, driven by a pinion in the rack between the rails, while command packets arc out from the laptop on the bench behind the camera. Wheels, pinion and encoder all turn at the carriage's own measured speed and reverse with it. |
| Device management | mat (illustrative) | A provisioning fixture: a tray of eight trackers and four target-control nodes takes a staged OTA rollout from a two-radio gateway — each unit's LED and progress bar run download → verify → reboot → done, one unit fails its integrity check, **rolls back** and retries — while a phone on a stand runs the BLE configurator against a node. The monitor behind runs the same rollout from the dashboard side. |
| Lifecycle database | bench, right end (illustrative) | A records station: a tracker wearing the chapter-01 label and its SIM carrier card on a scan pad, a handheld scanner reading the label, a small server with drive-activity LEDs, and an operations display where that device's record comes up — masked IMEI/ICCID, customer, installation and config state, service history. The display is drawn off the station's own clock, so the record lands as the read does. |
| Detection | bench, beside the laptop (illustrative) | A CCTV camera on a test stand feeds a rolling buffer of sixteen 112² frames that rides over the laptop lid and hops into the RTX 4050 laptop, whose screen shows R(2+1)D-18 raw vs smoothed scores against the 0.285 threshold, 12.7 ms mean clip latency and a hysteresis alert state that stays CLEAR through a one-clip spike. Neutral shapes only: no boxes round people, no identities, nothing depicted. |
| Brain-controlled wheelchair | room | The camera turns roughly 180° away from the bench to the floor behind it, the room light comes up as the bench light drops, and the chair drives a demonstration run: electrodes fire on the EEG headset, a command packet crosses to the controller, the wheels turn. |

The console programs (`three/bench/screens/programs.ts`) are drawn on a 2D
canvas rather than in GLSL. A shader can fake the look of a console but not its
content, and it is the content — unit IDs ticking over, a rollout stalling and
retrying — that makes a screen read as software doing work. They are pure
functions of elapsed time, redrawn at 10fps and only while their chapter is on
screen.

### The models

Two devices are modelled from photographs of the real hardware:

* **MYMO2 / VTM300 tracker** — moulded ABS shell, the unit's actual printed
  markings, the Quectel carrier board, u.FL coax and film antenna, and the
  keyed vehicle harness.
* **Shooting-range target runner** — the ruggedised transit case (control
  board behind its polycarbonate guard, battery, fuse block, motor driver on
  its heatsink, loom and whip antenna) bolted to a bogie, with the brushed DC
  gearmotor and its rack pinion out in the open underneath, and the training
  target standing at the downrange end of the deck.

The wheelchair is modelled to the project rather than to a photograph, and its
EEG headset sits on a lab stand rather than on a mannequin — a headless figure
in a wheelchair is an unpleasant image, and the equipment on a stand says the
same thing about the work.

The three systems chapters (03–05) have no photographed product, so each stages
the system its case study describes out of generic hardware —
`FleetFixture`, `RecordsStation` and `CctvAnalytics` in
`three/bench/devices/`. Their windows (and case-study stages) are labelled
*"Live 3D · illustrative scene"* (`ILLUSTRATIVE_SCENES` in
`data/projectVisuals.ts`); the modelled devices keep *"Live 3D ·
reconstruction"*: built to the real hardware, but reconstructions, not
photographs. `devices/DevRig.tsx`, the generic rig those chapters used to
share, is no longer referenced and can be deleted.

### Reference photographs

`npm run photos` converts the originals in `pics/` into web-sized WebP under
`public/assets/photos/`, which the bench monitors will then display next to the
matching device.

**This is opt-in and nothing depends on it.** Those photographs are of real
production hardware and carry a unit serial number, a setup QR code and a
regulatory certification number, so publishing them is a disclosure decision
rather than a build step. Without them the monitors show the generated console
artwork and the site is complete.
