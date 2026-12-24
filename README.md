# Studio 01

Run `npm ci` and `npm run dev` to explore the studio. `npm run build` creates the production app in `dist/`. Serve that directory over HTTP, including the `maps/` directory and WebP startup frames.

To smoke-test a production build, run `npx playwright install chromium` and then `node tools/check.cjs`. The test exercises both desktop and touch controls. Set the `CAPTURE` environment variable to a directory to save the rendered views.

## Controls

- Drag to orbit. Right-drag or drag with two fingers to pan. Scroll or pinch to zoom.
- The camera menu includes **Full studio** for the lighting rig and **Close-up** for the tabletop.
- Select the speaker to play music, the lamps to change the practical lighting, or the neon sign to toggle it. The toolbar provides the same controls, plus dimmers and automatic orbit.
- Keyboard: arrow keys to orbit, `+` and `-` to zoom, `R` to restore the front view, `Space` to toggle automatic orbit, `M` for music and `F` for fullscreen.

## Scene

The React entry point is `src/App.tsx`. `src/studio/set.ts` assembles the procedural Three.js models. Geometry is in meters; Y points up. Camera moves do not require a network connection. The tone, light intensity and specular response are evaluated at runtime. `public/maps/visibility.png` contains occlusion and softbox visibility, not a finished rendering. The WebP files are first frames used during startup and if WebGL 2 is unavailable.

The walnut, parquet, knit and velvet maps are adapted from the CC0 Poly Haven assets `walnut_veneer_02`, `herringbone_parquet`, `knitted_fleece` and `velour_velvet`. The other maps, graphics and music are procedural. Fonts are packaged locally via Fontsource.

## Optional Asset Regeneration

The checked-in assets are ready to use. If changing the geometry or the softbox positions, first run `npx playwright install chromium`, then start the Vite server on port 5173. In another terminal:

1. Run `node tools/bake.cjs 128` to integrate hemispherical occlusion and the visibility of each softbox. This offline tool uses g++, OpenMP, Embree 3 and libpng. On Debian the development packages are `libembree-dev` and `libpng-dev`. Lower the sample count for drafts.
2. Run `bash tools/previews.sh` to render the updated camera frames in Chromium.