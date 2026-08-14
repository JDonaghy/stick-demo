# stick-demo

A stick figure walks in from the left, plants a seed, and a tree grows — the
whole scene rendered as ASCII art. Refresh to watch it again; it comes out a
little different every time.

**Live:** https://jdonaghy.github.io/stick-demo/

## How it's drawn

The scene is composed as an SVG and handed to [Canvas UI][cui]'s `ASCII Object`
component, which extrudes it and re-renders it as shape-matched ASCII on a
WebGL canvas. Each frame regenerates the SVG and swaps it in, so the ASCII is
genuinely derived from the geometry rather than hand-drawn frame by frame.

## Running it locally

```bash
npm install
npm run dev
```

`npm run build` produces the static bundle that GitHub Actions publishes to
Pages.

## Why it exists

A toy, and a small end-to-end test of the [claude-coordinator][cc] pipeline: an
intake request became a GitHub issue, a queued worker built it, and it went
through review and merge like any other change.

[cui]: https://github.com/DavidHDev/canvas-ui
[cc]: https://github.com/JDonaghy/claude-coordinator
