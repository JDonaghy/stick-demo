import { defineConfig } from "vite";

// GitHub Pages project site: https://jdonaghy.github.io/stick-demo/
export default defineConfig({
  base: "/stick-demo/",
  build: {
    target: "es2022",
    // The vendored AsciiObjectVanilla.ts statically imports three's
    // GLTFLoader/DRACOLoader (for the GLB input path we don't use). Vite
    // bundles the Draco decoder assets it references as a result, which
    // trips the default chunk-size advisory even though nothing here ever
    // loads a GLB and the decoder code never runs. Raise the limit instead
    // of code-splitting a single-file vendored engine we're told not to edit.
    chunkSizeWarningLimit: 1000,
  },
});
