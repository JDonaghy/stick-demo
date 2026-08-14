# stick-demo

A toy. One ASCII-art scene, animated in the browser, hosted on GitHub Pages.

A stick figure walks in from the left, stops, plants a seed in the ground, and a
tree grows. Refresh and it plays again — a little different each time.

## The deliverable is ONE file

`index.html` at the repo root. Self-contained: HTML, CSS and JavaScript all
inline in that single file. GitHub Pages serves it raw from `main`, with no
build step of any kind.

That constraint is the whole architecture, and it is not negotiable:

- **No build step.** No npm, no bundler, no transpiler, no `package.json`.
  Whatever is committed is exactly what the browser runs.
- **No dependencies.** No CDN `<script>`/`<link>` tags, no web fonts, no
  images, no `fetch()`, no network requests at all. The page must render
  identically with the network disconnected after load.
- **No extra files.** Do not add a `src/`, an `assets/`, or a stylesheet.
  If you are reaching for a second file, you have left the scope of this repo.

## No `.github/workflows/` — deliberately

Do not add a GitHub Actions workflow. This is not an oversight and it is not an
invitation to "fix" it.

Pages is configured as **deploy-from-branch** (`main`, root), so a merge to
`main` publishes the site with no workflow needed. Adding any workflow file
flips this repo to "declares CI" in the coordinator's merge gate
(`CiStore.expects_checks`), and a PR that then reports zero checks blocks the
merge queue with `checks_absent`. A toy does not get to wedge the merge queue.

## No test suite — this repo is exempt

The coordinator fleet's usual bar is "every behavior-changing PR ships a
black-box test." **stick-demo is explicitly exempt from that bar**, by the
operator's decision, and a review must not reject a PR for lacking tests.

Verification here is a human loading the page and watching the scene. There is
no test harness, no test command, and none should be added.

## Scope rules for workers

- **Do not edit `README.md` or `CLAUDE.md`.** The coordinator owns both.
- Do not add a licence, a code of conduct, issue templates, or any other repo
  furniture. It is a toy.
- Do not add analytics, a service worker, or a PWA manifest.

## Style

- The scene is **ASCII art**, rendered as monospace text — a `<pre>` (or a
  grid of them) whose contents are swapped per frame. Do not draw with SVG,
  `<canvas>`, CSS shapes, or emoji. Box-drawing characters are fine; the point
  is that it reads as terminal art.
- The whole scene shares one fixed character grid, so the ground line, the
  figure, and the tree all stay in register as frames advance. Pick the grid
  dimensions once and keep every frame the same size — a frame that changes
  width makes the page jump.
- Fixed timing driven by JS, not CSS keyframe animation, so the phases can be
  sequenced (walk → plant → grow) and randomised.
- It should look good on a phone. Scale the font so the grid fits the viewport
  width rather than letting the page scroll sideways.
- Respect `prefers-reduced-motion`: when set, render the final frame of the
  scene immediately instead of animating.
