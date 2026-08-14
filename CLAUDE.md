# stick-demo

A toy. A stick figure walks in from the left, stops, plants a seed, and a tree
grows — the whole scene rendered as ASCII art. Refresh and it plays again, a
little different each time. Hosted on GitHub Pages.

## The one architectural decision

The scene is drawn with **[Canvas UI](https://github.com/DavidHDev/canvas-ui)'s
`ASCII Object` component**, vanilla target. Do not hand-roll an ASCII renderer,
and do not swap in a different component without the operator saying so.

`AsciiObject` is a **single-object viewer**, not a scene graph. It takes one
asset (`src`), extrudes it, and renders it as shape-matched ASCII. Everything
below follows from that.

### Why this component and not `Asciify`

Canvas UI has two ASCII components and only one of them is usable here.

- **`Asciify`** is an HTML-in-canvas component. Those need Chrome with the
  `chrome://flags/#canvas-draw-element` flag, or an origin-trial token bound to
  the domain. Everyone else gets a degraded WebGL-overlay fallback. A page whose
  entire point is "open it and watch" cannot be gated on a browser flag.
- **`ASCII Object`** is in the 3D-effects tier, which the upstream README lists
  as working everywhere with no flag. That is the one we use.

### How the scene is built

Compose the **entire scene into a single SVG** — ground line, stick figure,
seed, tree — and hand it to the component. Animate by regenerating that SVG and
calling `instance.setOptions({ src })`.

- Generate the SVG as a string in JS, wrap it in a `Blob`
  (`type: "image/svg+xml"`), and pass `URL.createObjectURL(blob)`. Object URLs
  are an explicitly supported input. **Revoke each URL** once the next frame has
  loaded or the page will leak one blob per frame.
- The component fetches `src` and sniffs the format from the bytes, so the SVG
  string must actually start with `<svg` (leading XML declarations and
  whitespace are tolerated; a leading comment is not).
- Aim for a **deliberately low frame rate, ~8–12fps**. Re-extruding geometry per
  frame is not free, and chunky timing suits ASCII anyway. If that stutters,
  reduce the number of `src` swaps and interpolate `xOffset` / `scale` between
  them instead — those are cheap, they do not reload the asset.
- Keep the SVG viewBox **identical across every frame**, so the ground line and
  figure stay in register and the scene does not jump.

### Options that must be set

Defaults are tuned for a showcase object, not a scene:

- `floatIntensity: 0` and `rotationIntensity: 0` — the default bob and idle rock
  make a walking figure look like it is floating in space.
- `orbit: false`, `zoom: false` — this is a scene you watch, not a model viewer.
  A stray drag should not spin the ground line away.
- Leave `dracoDecoderPath` alone but never ship a Draco-compressed GLB: it is
  the one option that would fetch from `gstatic.com` at runtime. With SVG input
  it is never touched, and the page stays network-free after load.

## Build and hosting

Vite + TypeScript. `three` is a real runtime dependency, bundled locally.

Pages deploys from the **`build` GitHub Actions workflow**, not from a branch,
so build output is never committed. Do not add `dist/` to git.

**The workflow must keep running on `pull_request`, not only on pushes to
`main`.** This repo is driven by claude-coordinator, whose merge gate treats "the
repo declares workflows but this PR reported zero checks" as a blocked merge
(`checks_absent`). A workflow that only triggers on `main` therefore wedges every
PR. Build on both; gate the deploy job on `main` alone.

## No test suite — this repo is exempt

The fleet's usual bar is "every behavior-changing PR ships a black-box test."
**stick-demo is explicitly exempt**, by the operator's decision. A review must
not reject a PR for lacking tests.

The CI build is the automated signal — it proves the thing compiles and bundles.
Everything beyond that is a human loading the page and watching the scene. Do
not add a test framework, a test command, or a Playwright suite.

## Randomisation

Same beats every load — walk → plant → grow — but the details vary. Seed the
variation once per page load and derive everything from it: tree canopy shape
and branch angles, where along the ground the seed goes, walk speed, and the
`charset` / `color` / `cellSize` of the ASCII rendering itself. The scene should
be recognisably the same story and visibly a different drawing.

## Scope rules for workers

- **Do not edit `README.md` or `CLAUDE.md`.** The coordinator owns both.
- Vendored Canvas UI source lands under `src/canvasui/` and is **upstream code**
  — keep it as-copied, note the upstream path and commit it came from, and do not
  reformat it. Adapt via options, not by editing the engine.
- Canvas UI is **MIT + Commons Clause**. Keep the upstream licence header with
  the vendored file. (The clause only restricts selling the library itself, so a
  free hosted toy is squarely fine.)
- Do not add analytics, a service worker, a PWA manifest, issue templates, or
  any other repo furniture. It is a toy.
- Respect `prefers-reduced-motion`: render the final frame of the scene
  immediately instead of animating.
- It should look good on a phone — size the canvas to the viewport rather than
  letting the page scroll sideways.
