# Night Shift | Yejju Sathya Sai

[![OctoCounts](https://api.octocounts.com/badge/ysathyasai/night-shift-portfolio/branch/main)](https://octocounts.com/github/ysathyasai/night-shift-portfolio/tree/main)

A driveable, full-screen Three.js portfolio set across a rooftop district. Start at the workshop and explore twelve stops, including the AI Terminal, the featured-project console, Links Yard, Build Garage, Radio Booth, Field Lab, the Signal Run time trial, and Maker Mile.

## Run locally

No package install or build is needed. Serve the static files from the project folder and open <http://localhost:4173>:

```sh
python3 -m http.server 4173 --directory dist
```

Use **WASD or the arrow keys** to move on a keyboard, or the on-screen direction controls on touch. Drag to look. Double-tap **W**, **↑**, or the touch up arrow to boost in free drive. Press **E** at a station or link sign. A hard impact wrecks the truck until you press **R** or tap **Recover truck**. Driving off an open rooftop edge is the only crash that respawns the truck automatically. The map shows your cart’s actual position, and its shortcuts and guided tour reach the same content without driving. Find ten profile signs, try linked-list traversal in the Field Lab, or drive the Field Sprint and Night Circuit timed courses. Both courses have ordered gates, medal thresholds, and best times stored only in the current browser. Menu opens on hover on desktop, on keyboard focus, or on tap. Reduced motion and data-saving settings open the lightweight portfolio by default. If WebGL2 is unavailable, the portfolio stays usable. Sound starts with an intentional garage launch; mute it from Sound and the site remembers your choice. Radio Booth offers five browser-synthesized tracks.

The home page shows the garage illustration and a short welcome without loading Three.js. **Start engine** plays a skippable shutter and headlight reveal, then opens the driveable 3D garage with a middle camera and no welcome text on top of the driving view. The single Menu is for Projects, About, Contact, the view switch, and the chat. StudyHub is featured under Projects. **Static portfolio** (#portfolio) and direct station links don’t start 3D. Use **3D garage** (#play) to opt in from there. On phones, open **Options → View** for High, Middle, and Close. On desktop use the View picker or **C**. Nearby districts are built as you approach, cached for return visits, and removed from the render scene when you leave. The lighter renderer limits pixel density, lowers decorative detail and stops ambient redraws while idle. Chess and Journey load only when you visit or preview their links.

## Wayfinder

Open **Map**, select one of the twelve stops, and choose **Set route**. Gold arrows mark the drivable route; the HUD shows remaining distance and updates if you take a different road. **Open stop** appears on arrival. The route planner uses the same collision map as the cart, loads only when requested, and does not use an external maps API.

## Maker Mile

Follow the north skyway through **Pocket Lab** and **Chess Arcade** and take the return span back toward the radio. Both are available from the district map. Pocket Lab is a four-step replay of Sai's Android TinyLlama experiment, not live inference. Chess Arcade hosts a full, same-device two-player game with see-and-tap moves, typed notation, local resume and PGN download. The documented finish of his Python terminal chess game is still available as a separate puzzle. The browser loads the BSD-licensed chess.js 1.4.0 rules engine only at Chess Arcade. Each exhibit links back to the original write-up through its field note.

## Portfolio chat (optional)

Visit **AI Terminal** beside the opening workshop, choose it from the map, or use **Ask the portfolio** in the menu or static homepage. Suggested questions have instant, prewritten answers. Dude, the portfolio guide, answers other questions one at a time, and can acknowledge unclear or unsupported questions without guessing. On Netlify, it can answer with Google Gemini using only the facts in `dist/portfolio-guide.mjs`. The browser links only to the portfolio pages listed there. If the function or Gemini is unavailable, the guide shows curated portfolio excerpts labeled **Dude · offline guide**. The site does not save chats or send previous turns to Gemini, but Google processes the current question on enabled deployments. Don’t use the chat for private information or for contacting Yejju Sathya Sai. See [Google's Gemini API terms](https://ai.google.dev/gemini-api/terms) for provider data use.

To enable Gemini on the Git-connected Netlify project:

1. In Netlify project configuration, add `GEMINI_API_KEY` (from Google AI Studio) as a secret for **Functions** only. Set it for the intended deploy context, typically Production only. Don’t put it in GitHub, `netlify.toml`, the publish folder, or a browser variable. Netlify environment changes require a new deploy.
2. The default is [Gemini 3.5 Flash-Lite](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite). An optional `GEMINI_MODEL` in the same scope can select another compatible text model that supports GenerateContent and structured JSON output. The checked-in function deploys from Netlify’s default `netlify/functions/` directory; a static-only upload cannot enable Gemini.
3. Use a dedicated Google project and review its [Gemini quotas](https://ai.google.dev/gemini-api/docs/rate-limits) and spending controls before opening public access. The [Netlify rate rule](https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/) allows six requests per minute per IP, per domain. This is not an account-wide spending cap; a shared domain quota requires Netlify Enterprise with High-Performance Edge.
4. On the Netlify deploy, open **Ask the portfolio** and choose **StudyHub**. Confirm the instant answer is labeled **Dude · prewritten** and opens the case study. Then type a different portfolio question and verify **Dude · AI**. In the deploy's post-processing logs, confirm Netlify installed the rate rule. A static local run can test the fallback, and `node --test scripts/portfolio-chat.test.mjs` tests the function with a mocked provider and no credentials.

## Contact form (optional)

Create a form in Formspree, verify the recipient inbox, and copy its public URL in the form `https://formspree.io/f/<form-id>`. A browser form only needs this **public endpoint**, not an API key or any other secret. To prepare a separate deployable folder, run with Node.js 22 or newer:

```sh
cp .env.example .env
# Set FORMSPREE_ENDPOINT in .env or leave it blank.
# Optional: set PORTFOLIO_PORTRAIT=assets/your-photo.webp after adding the image to dist/assets/.
node --env-file=.env scripts/prepare-site.mjs
```

When the host sets the environment variable for you, run `node scripts/prepare-site.mjs` instead. This prepares `site-output/` without modifying the tracked files in `dist/`. A blank endpoint leaves the form disabled. After deployment, send one test message and confirm it actually reaches the inbox. Never commit a real `.env` or put API tokens in browser code.

## Deploy

For the existing Netlify production project, link this repository’s `main` branch and use the checked-in `netlify.toml`. Keep `FORMSPREE_ENDPOINT` and the portrait settings in Netlify build environment variables. An uploaded WebP portrait can be Base64-encoded in five build-only chunks, `PORTFOLIO_PORTRAIT_1` through `PORTFOLIO_PORTRAIT_5` (up to 3,000 characters each), with its SHA-256 in `PORTFOLIO_PORTRAIT_SHA256`. The production build stops rather than replacing the live site without contact or portrait settings.

- **Any static host:** publish `dist/` as-is to leave contact disabled, or publish the generated `site-output/` if you configured Formspree. The site's entry point is `index.html`. Assets use relative paths, so the site can also live at a subpath.
- **GitHub Pages:** if you choose to enable Pages, run the prepare script and publish `site-output/` as the Pages artifact from your own workflow. Alternatively, copy only the **contents** of `site-output/` (including `.nojekyll`) to a publication branch and select that branch's root in **Settings → Pages**. Keep the source on your normal branch; don't commit `site-output/` there. Creating the source repository does not publish the site.

## Behind the scenes

Creative reference: [Bruno Simon’s portfolio](https://bruno-simon.com/) and its [published implementation](https://github.com/brunosimon/folio-2025). The compact menu and expandable timeline also take inspiration from [Aditya Ramesh’s portfolio](https://adeeteya.me/). Night Shift has original geometry and synthesized audio; Bruno’s code, models and soundtrack are not bundled.

## Source

- `dist/signal-run.mjs` and `dist/race-overlay.mjs`: ordered directional checkpoints, splits and local time-trial records.
- `dist/journey.mjs` and `dist/retro-nav.mjs`: verified personal milestones and the keyboard/touch station dock.
- `dist/world.mjs` and `dist/district.mjs`: Three.js scene, navigation, and world geometry.
- `dist/vendor/`: Vendored Three.js and its MIT license.
- `dist/social.mjs` and `dist/places.mjs`: verified outbound profiles, branded 3D signs and interactive stations. Brand silhouettes are from [Simple Icons](https://github.com/simple-icons/simple-icons) (CC0, trademarks remain their owners’) and [Bootstrap Icons](https://github.com/twbs/icons) (MIT, LinkedIn glyph).
- `dist/radio.mjs` and `dist/station-audio.mjs`: procedural radio, cues and UI.
- `dist/workbench.mjs` and `dist/workbench.css`: featured case studies, reconstructed walkthroughs, and live GitHub archive controls. StudyHub screenshot crops come from the capstone report linked in the public StudyHub README.
- `dist/index.html`, `style.css`, and `app.js`: portfolio content, layout, contact form, and public GitHub repository feed.
- `dist/portfolio-chat.mjs`, `dist/portfolio-guide.mjs`, and `netlify/functions/portfolio-chat.mjs`: chat UI, public sources and static fallback, and the server-side Gemini endpoint.
- `scripts/prepare-site.mjs`: optional self-host output and Formspree configuration. Run the unit tests with `node --test scripts/*.test.mjs`. With Python Playwright installed and the site served locally, run `python scripts/garage-first.browser.py http://localhost:4173` for Chromium smoke tests.
