# Night Shift | Yejju Sathya Sai

[![OctoCounts](https://api.octocounts.com/badge/ysathyasai/night-shift-portfolio/branch/main)](https://octocounts.com/github/ysathyasai/night-shift-portfolio/tree/main)

**[Open Night Shift](https://ysathyasai.netlify.app/)** · [Static portfolio](https://ysathyasai.netlify.app/#portfolio) · [Start driving](https://ysathyasai.netlify.app/#play)

[![Night Shift portfolio preview: an orange pickup inside a rooftop workshop](dist/assets/night-shift-share-v1.jpg)](https://ysathyasai.netlify.app/)

I wanted a portfolio you could drive through without making anyone play a game to see my work. Night Shift opens at a rooftop garage. **Start engine** puts you behind the wheel; **Menu → Static portfolio** takes you straight to the projects, writing, and contact links. The static view needs no 3D engine and is the default when the browser reports reduced motion or data saving. If WebGL 2 is unavailable, you can still browse the portfolio.

**Contents:** [What to try](#what-to-try) · [Driving controls](#driving-controls) · [Quick start](#quick-start) · [How it works](#how-it-works) · [Deployment](#deployment)

## What to try

- **[The Workbench](https://ysathyasai.netlify.app/#projects):** Read the [StudyHub case study](https://ysathyasai.netlify.app/#projects/studyhub) for my contributions, real screenshots, and the Android release. The GitHub archive loads separately when you open it.
- **[Signal Run](https://ysathyasai.netlify.app/#lookout):** Run Field Sprint or Night Circuit through ordered checkpoints. Your best times stay in the current browser. In free drive, **Map → Set route** puts gold arrows on the road to a stop and updates the route if you take a different road.
- **Maker Mile:** [Pocket Lab](https://ysathyasai.netlify.app/#pocket) replays my Android TinyLlama experiment (not live inference). [Chess Arcade](https://ysathyasai.netlify.app/#chess) has same-device two-player and four browser-only bot opponents targeting 400, 1000, 1500, and 1800 engine Elo, with legal move hints, typed notation, and PGN export. Stockfish 19 Lite loads only when a bot game starts. Fixed search budgets and move selection reuse [measured engine presets](dist/vendor/chess-opponent/SOURCES.md), not human-platform ratings. The two-player game resumes on reload, while bot games last for the open page. The original mate-in-one puzzle is still there.
- **[Ask the portfolio](https://ysathyasai.netlify.app/#chat):** Ask about a project or choose a suggested question for an instant, prewritten answer. It works without the 3D garage.

## Driving controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | WASD or arrow keys | Hold the direction buttons |
| Look around | Drag with the mouse | Drag the scene |
| Boost (free drive only) | Double-tap W or ↑ | Double-tap the up arrow |
| Open a nearby stop | E | Enter |
| Change camera | C or **View** | **Options → View** |
| Reset or recover | R | **Reset cart** or **Recover truck** |

The camera starts at **Middle**. Choose **High** to see more of the rooftops or **Close** to frame the pickup. A hard impact during a boost wrecks the truck; it stays where it crashed until you recover it. **Only an actual fall off an open roof edge respawns it automatically.** You can go over one while boosting; ordinary bumps don’t wreck the truck. Use **Menu → Static portfolio** to leave the game.

## Quick start

Clone the repository and serve the static files over HTTP. No npm install or bundler is needed.

```sh
git clone https://github.com/ysathyasai/night-shift-portfolio.git
cd night-shift-portfolio
node scripts/prepare-site.mjs
python -m http.server 4173 --bind 127.0.0.1 --directory site-output
```

Open <http://127.0.0.1:4173>. The build fetches and verifies the two Stockfish files; the browser fetches them only when a bot game begins. Use `python3` in place of `python` if that is your Python 3 command.

## Run the checks

Run these commands from the repository root in PowerShell, Bash, or a similar shell. Use Node.js 22 and Python 3. The browser runner starts its own local server and shuts it down when the checks finish. No deploy credentials are needed.

```sh
node scripts/prepare-site.mjs
node --test "scripts/*.test.mjs"
python -m pip install playwright==1.62.0
python -m playwright install chromium
python scripts/run-browser-checks.py
```

On Linux, use `python -m playwright install --with-deps chromium` if system libraries are missing. On Windows, if Node reports a permissions error while creating the deployment test’s symlink fixture, run the Node tests in WSL or on Linux instead.

The [GitHub Actions workflow](.github/workflows/portfolio-checks.yml) runs the build, Node tests, and the same Chromium suites on pull requests targeting `main` and when changes land on `main`. Browser tests use a local static server and mock the contact form and chatbot requests. The [reading-path check](scripts/reading-assets.browser.py) also verifies which resources stay off the initial page, and that the portrait, race and directions load when needed.

## How it works

| Where | What it does |
| --- | --- |
| [`dist/garage-start.js`](dist/garage-start.js) and [`dist/world.mjs`](dist/world.mjs) | Three.js loads when someone starts driving or chooses a 3D activity, not when they read a case study. The scene uses original geometry and browser-synthesized audio. |
| [`dist/district.mjs`](dist/district.mjs), [`dist/locality.mjs`](dist/locality.mjs), and [`dist/quality.mjs`](dist/quality.mjs) | Nearby districts are built as you approach and cached for the return trip. Distant detail gives way to lightweight landmarks; the lighter mode caps pixel density and skips ambient redraws when idle. |
| [`dist/roam.mjs`](dist/roam.mjs) and [`dist/wayfind.mjs`](dist/wayfind.mjs) | The truck and the route planner use the same road and collision data. No external maps API is needed. |
| [`dist/workbench.mjs`](dist/workbench.mjs) and [`dist/portfolio-guide.mjs`](dist/portfolio-guide.mjs) | Project case studies and the public facts used by the chat and its static fallback. |

### Reproduce the routing comparison

```sh
node scripts/route-search-benchmark.mjs
```

The benchmark compares A* with straight-line distance against the same half-unit grid search with its heuristic set to zero (Dijkstra). It checks all 156 ordered pairs between spawn and the 12 stations. The two searches match pre-smoothing graph costs on the 128 non-direct pairs; the other 28 are clear-segment shortcuts. A* expands 120,102 nodes versus 511,639 (76.5% fewer). Spawn to Radio Booth takes 208 versus 2,486 expansions at the same graph cost. Returned segments pass the static collision check. These are node counts on this map, not elapsed time, frame rate, or device performance.

### Three paths through the app

```text
index.html ── app.js (hash routing)
  ├─ #portfolio, #projects/...  → HTML and on-demand exhibit modules
  ├─ Start engine / #play       → garage-start.js → world.mjs → Three.js
  └─ #chat                      → portfolio-chat.mjs → local guide or /api/portfolio-chat
```

- **Fast to read, richer when you drive.** Cold links to the portfolio and case studies make no Three.js requests. Race and route styles wait for the relevant 3D path; the About portrait is fetched only when About opens. The shared link-icon catalog waits for the Links Yard or the 3D garage; the profile URLs work without it. An explicit garage launch submits its first WebGL frame from the Middle driving camera. During play, sustained CPU-side rendering cost lowers the backing canvas scale. Inexpensive draws can restore sharpness once the truck is parked, without changing camera framing or scheduling extra draws. See the [startup check](scripts/garage-reveal.browser.py) and [resolution tests](scripts/quality.test.mjs).
- **One collision model for the truck and map.** The route planner derives a 0.5-unit grid from the same driveable surfaces and obstacles used by the truck. A* searches the grid, then segment checks permit shortcuts only where the truck can actually travel. The [routing tests](scripts/wayfind.test.mjs) cover collision clearance and route progress.
- **Two reply paths in Dude.** Suggested questions resolve locally, with no API call. For other questions, the Netlify function validates the request and asks Gemini for a plain-text answer and known source IDs. The browser maps those IDs to links from the shared source catalog and uses the offline guide if the request fails. The API key stays server-side. See the [function tests](scripts/portfolio-chat.test.mjs) and [browser compatibility check](scripts/chat-compat.browser.py).

**Inspiration:** [Bruno Simon’s 3D portfolio](https://bruno-simon.com/) and [Aditya Ramesh’s portfolio](https://adeeteya.me/). Night Shift does not bundle their code, models, or soundtrack. [Three.js](dist/vendor/three.LICENSE) (MIT) and [chess.js](dist/chess-engine.LICENSE) (BSD-2-Clause) are vendored. Profile marks use [Simple Icons](https://github.com/simple-icons/simple-icons) (CC0) and [Bootstrap Icons](https://github.com/twbs/icons) (MIT); trademarks remain with their respective owners.

## Deployment

- **Static hosting:** Publish `dist/` to run without a contact form or live AI replies. For a contact form, copy [`.env.example`](.env.example) to `.env`, set the public `FORMSPREE_ENDPOINT`, and run `node --env-file=.env scripts/prepare-site.mjs`. Publish the generated `site-output/`, including its `.nojekyll` file if using GitHub Pages. The tracked files in `dist/` stay unchanged.
- **Netlify:** The connected production project builds `main` using [`netlify.toml`](netlify.toml) and publishes `site-output/`. Production requires the contact endpoint and a portrait: either a `PORTFOLIO_PORTRAIT` path to a file under `dist/assets/` or the build-only WebP chunks `PORTFOLIO_PORTRAIT_1` through `PORTFOLIO_PORTRAIT_5` (up to 3,000 characters each) with `PORTFOLIO_PORTRAIT_SHA256`. A configured endpoint is not proof of delivery; test that messages reach the inbox.
- **Optional live chat:** Set `GEMINI_API_KEY` as a **Functions-only secret** in the desired Netlify deploy context, then redeploy. The [function](netlify/functions/portfolio-chat.mjs) defaults to Gemini 3.5 Flash-Lite; `GEMINI_MODEL` can select another model that supports structured JSON output. Never place the key in the browser, repository, or `netlify.toml`. The endpoint's Netlify rate rule is six requests per minute per IP and domain, not a spending cap. Check your Google quotas and confirm the rule is installed before enabling public use.

**Chat privacy:** Suggested answers and the offline guide are local. On an AI-enabled deployment, Google processes the current typed question with public portfolio facts. Night Shift does not save chats or send previous turns to Gemini. Don't put private information in the chat; use the [contact page](https://ysathyasai.netlify.app/#contact) to reach me. See the [Gemini API terms](https://ai.google.dev/gemini-api/terms) for provider data use.
