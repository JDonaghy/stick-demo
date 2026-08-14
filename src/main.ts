// Entry point: seed the story, build one frame's worth of SVG at a time, and
// hand each to Canvas UI's ASCII Object as an object URL. See CLAUDE.md for
// why this component (vanilla ASCII Object, not Asciify) and why the whole
// scene is one SVG regenerated per frame rather than a scene graph.

import { createAsciiObject } from "./canvasui/AsciiObjectVanilla";
import { buildScene, pickViewport, renderScene, TOTAL_FRAMES } from "./scene";
import { freshSeed, Rng } from "./random";

const FRAME_INTERVAL_MS = 100; // 10fps — deliberately chunky, matches ASCII

const CHARSETS = [
  " .:-=+*#%@",
  " .,:;+=xX$&@",
  " .'`^,:;-~+<>i!lI?/\\|()1{}[]#%@",
  " .oO0#@",
  " ░▒▓█",
] as const;

const ACCENT_COLORS = ["#39ff14", "#00e5ff", "#ffb000", "#f5f5f5", "#ff6b57", "#c792ea"] as const;

function pickAsciiStyle(rng: Rng) {
  const colored = rng.chance(0.5);
  return {
    charset: rng.pick(CHARSETS),
    cellSize: rng.int(7, 11),
    cellAspect: rng.float(0.55, 0.68),
    colored,
    color: colored ? "#ffffff" : rng.pick(ACCENT_COLORS),
    contrast: rng.float(1.3, 1.8),
    edgeContrast: rng.float(2.2, 3.4),
  };
}

function main() {
  const canvas = document.getElementById("stage");
  if (!(canvas instanceof HTMLCanvasElement)) return;

  const seed = freshSeed();
  const rng = new Rng(seed);

  const viewport = pickViewport(window.innerWidth, window.innerHeight);
  const scene = buildScene(rng, viewport);
  const style = pickAsciiStyle(rng);

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let activeUrl: string | null = null;
  const pendingRevoke: string[] = [];

  const toBlobUrl = (svg: string) => URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));

  const firstSrc = toBlobUrl(renderScene(scene, reducedMotion ? 1 : 0));
  activeUrl = firstSrc;

  const instance = createAsciiObject(
    { canvas },
    {
      src: firstSrc,
      charset: style.charset,
      cellSize: style.cellSize,
      cellAspect: style.cellAspect,
      colored: style.colored,
      color: style.color,
      contrast: style.contrast,
      edgeContrast: style.edgeContrast,
      background: "",
      scale: 3.2,
      cameraDistance: 4.4,
      fov: 60,
      xOffset: 0,
      yOffset: -0.15,
      floatIntensity: 0,
      rotationIntensity: 0,
      orbit: false,
      zoom: false,
      autoRotate: false,
      onLoad: () => {
        while (pendingRevoke.length) {
          const url = pendingRevoke.pop();
          if (url) URL.revokeObjectURL(url);
        }
      },
    },
  );

  if (!instance || reducedMotion) return;

  function showFrame(svg: string) {
    const url = toBlobUrl(svg);
    if (activeUrl) pendingRevoke.push(activeUrl);
    activeUrl = url;
    instance!.setOptions({ src: url });
  }

  let frameIndex = 0;
  const timer = window.setInterval(() => {
    frameIndex += 1;
    const s = frameIndex / (TOTAL_FRAMES - 1);
    showFrame(renderScene(scene, s));
    if (frameIndex >= TOTAL_FRAMES - 1) {
      window.clearInterval(timer);
    }
  }, FRAME_INTERVAL_MS);
}

main();
