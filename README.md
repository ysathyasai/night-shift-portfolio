# Night Shift | Yejju Sathya Sai

A driveable, full-screen Three.js portfolio set across a rooftop district. Start at the workshop and explore seven stops, including the featured-project console, Links Yard, Build Garage, and Radio Booth.

## Run locally

No package install or build is needed. Serve the static files from the project folder and open <http://localhost:4173>:

```sh
python3 -m http.server 4173 --directory dist
```

Use **WASD or the arrow keys** to move on a keyboard, or the on-screen direction controls on touch. Drag to look. Press **E** at a station or link sign and **R** to recover the cart. The map and guided tour reach the same content without driving. The fly-in is skippable and respects reduced motion. The same geometry can be drawn by a Canvas fallback when WebGL2 is unavailable. Sound is off by default; the Radio Booth lets you select any of three original, browser-synthesized tracks.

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

- **Any static host:** publish `dist/` as-is to leave contact disabled, or publish the generated `site-output/` if you configured Formspree. The site's entry point is `index.html`. Assets use relative paths, so the site can also live at a subpath.
- **GitHub Pages:** if you choose to enable Pages, run the prepare script and publish `site-output/` as the Pages artifact from your own workflow. Alternatively, copy only the **contents** of `site-output/` (including `.nojekyll`) to a publication branch and select that branch's root in **Settings → Pages**. Keep the source on your normal branch; don't commit `site-output/` there. Creating the source repository does not publish the site.

## Behind the scenes

Creative reference: [Bruno Simon’s portfolio](https://bruno-simon.com/) and its [published implementation](https://github.com/brunosimon/folio-2025). Night Shift has original geometry and synthesized audio; Bruno’s code, models and soundtrack are not bundled.

## Source

- `dist/world.mjs` and `dist/district.mjs`: Three.js scene, navigation, and world geometry.
- `dist/paint.mjs`: Canvas renderer. Vendored Three.js and its MIT license are in `dist/vendor/`.
- `dist/radio.mjs` and `dist/station-audio.mjs`: procedural radio, cues and UI.
- `dist/workbench.mjs` and `dist/workbench.css`: reconstructed featured walkthroughs and live GitHub archive controls.
- `dist/index.html`, `style.css`, and `app.js`: portfolio content, layout, contact form, and public GitHub repository feed.
- `scripts/prepare-site.mjs`: optional self-host output and Formspree configuration. Run all checks with `node --test scripts/*.test.mjs`.
