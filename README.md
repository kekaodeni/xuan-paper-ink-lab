[![A brush lays down an ink ring on gold-flecked Xuan, followed by a split view of cinnabar and pore flow](docs/showcase/ink.gif)](docs/showcase/cover.png)

# 墨理 · Xuan Paper Ink Lab

**Paint on a sheet of simulated Xuan paper. Pull the divider across a wet stroke to see where the water goes.**

**[Open the live studio](https://kekaodeni.github.io/xuan-paper-ink-lab/)** · [简体中文](README.zh-CN.md) · [Engine API](engine/README.md) · [Validation](docs/release.md) · [Still cover](docs/showcase/cover.png) · [MIT](LICENSE)

A browser studio and a standalone WebGL 2 engine. The studio plays four live brush scores. Take over at any time with a mouse, trackpad or pen. The engine builds the sheet from curved fibres, then moves water and pigment through it separately. No scanned paper, blur-based spread, build step or runtime packages.

## Open the studio

From the repository root, run `npm start` with Node.js 20+ and open [the studio](http://127.0.0.1:4179/). No install is needed. A static HTTP server at the project root also works at `/studio/`. Use a browser with WebGL 2, floating-point render targets and four draw buffers.

[Landscape](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=1) · [Bamboo](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=2) · [Gold and seal](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=3) · [永](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=4) · [Blank sheet](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=0)

![Mountain washes in the studio](docs/showcase/studio.png)

Drag to paint. Hold **Shift** for clear water, scroll to zoom and hold **Space** while dragging to pan. Pick a second colour for the tip or let the brush run dry. The speaker and note controls independently enable paper friction and sparse synthesized strings. Both start off. Changing paper clears the sheet. Export a 2048² PNG before switching. Shared URLs preserve settings, not hand-drawn marks.

## One drop, twenty-five outcomes

Each cell starts with a radius of 30 lattice units and the same ink and water dose. Columns change paper. Rows change pigment. Every cell runs for eight simulated seconds with seed 1701.

![Five paper stocks by five pigments](docs/showcase/matrix.png)

A drop spreads through raw Xuan, stays compact on alum-sized paper and follows the local fibre field on hemp. Gold leaf blocks wetting. The three views below sample the same cinnabar drop at one second.

![Cinnabar on gold-flecked paper at eight times magnification](docs/showcase/microscope.png)

## Inside a stroke

Press **1–5** for the painting, fibre microscope, velocity, layer channels and water–pigment separation. Open **Physics Lab** to drag the split, change magnification up to 8× or adjust the solver.

![Physics Lab showing a wet edge and its velocity vectors](docs/showcase/lab.png)

| GPU work | What changes |
|---|---|
| Sheet creation | Rasterize 20,900–39,000 curved fibres at 2048². Average 2×2 samples for the transport grid |
| Brush contact | Sweep 24 bending bundles. Pressure, tilt, speed, remaining liquid and ridge height modulate transfer |
| Surface film | Exchange water and pigment along links, infiltrate by sizing and evaporate |
| Pore flow | Stream and relax D2Q9 populations with partial reflection and capillary forcing |
| Pigment transport | Filter five mobile masses and accumulate immobile deposits in FP32 |
| Display | Composite ordered dry layers, mobile colour and film with finite-layer Kubelka–Munk reflectance, then shade wetness and relief |

The 1024² solver defaults to three substeps per 1/60 s tick. Render once after stepping. Zoom changes the camera. It does not refine the lattice. The model uses relative parameters and experimental closures. Its coefficients are not laboratory measurements or a literal reproduction of any one paper.

## Use just the engine

Copy [engine/](engine/) including its shaders and license. Save this next to it as HTML and serve over HTTP. The left half shows the painting and the right half shows pore velocity.

```html
<canvas width="1024" height="1024"></canvas>
<script type="module">
import { createInkEngine } from './engine/index.mjs'
const ink = await createInkEngine(document.querySelector('canvas'), {
  paper: 'gold-flecked', pigment: 'cinnabar'
})
ink.dropInk(512, 512, 48)
ink.dropWater(554, 500, 24)
let last = performance.now()
function frame(now) {
  ink.step(Math.max(0, Math.min(.05, (now - last) / 1000)))
  ink.render({ view: 2, split: .5, zoom: 5 })
  last = now
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
</script>
```

See the [API and stroke example](engine/README.md) for pressure input, finite supply, inspection buffers and cleanup. [Standalone verification](docs/validation/standalone.json) loads the renamed directory in isolation and blocks requests outside the test origin.

## Measured performance

One six-second Chrome 159 run on Windows, RTX 3070 Ti Laptop GPU, ANGLE D3D11. Headless Chrome used GPU acceleration with its blocklist bypassed. The 1600 × 1000 viewport contained a 776² drawing buffer. Synthetic mouse input, split fibre view, paper sound on, music off, 77.53% initial wet coverage. Frame intervals include browser scheduling and are not GPU kernel timings.

| Draws | Draw FPS | P95 | P99 | Over 20 ms |
|---:|---:|---:|---:|---:|
| 991 | 165.01 | 6.2 ms | 6.3 ms | 0 |

[Frame samples](docs/validation/studio-load.json) · [Regression report](docs/release.md). Performance varies with hardware, active area, precision and substeps. Mobile performance has not been established.

## Reproduce

Development checks use Node.js 22.12+ and installed Chrome. Set `CHROME_PATH` outside the default Windows location. Puppeteer is development-only. Both showcase commands require GPU access. Motion encoding also uses FFmpeg. The audit works in a checkout or an extracted archive.

```sh
npm ci
npm run test:all
npm run test:pages
npm run audit:release
npm run showcase
npm run showcase -- --motion
```

The full suite tests the standalone engine, both documentation examples, conservation, ablations, brush gestures, lift, jitter, layout, audio and frame pacing. Results go to `test-results/`. No network access is needed after the development dependencies and Chrome are installed.

## Sources and license

- Chu & Tai · [Real-Time Painting with an Expressive Virtual Chinese Brush](https://doi.org/10.1109/MCG.2004.37) · IEEE CG&A, 2004
- Chu & Tai · [MoXi: Real-Time Ink Dispersion in Absorbent Paper](https://isgwww.cs.uni-magdeburg.de/~stefans/npr/entry-Chu-2005-MRT.html) · SIGGRAPH, 2005
- Curtis et al. · [Computer-Generated Watercolor](https://www.eecs.umich.edu/courses/eecs498-2/papers/curtis97.pdf) · SIGGRAPH, 1997

[Water equations](docs/physics.md) · [Ink and optics](docs/ink.md) · [Brush mechanics](docs/brush.md). [cloud-lab](https://github.com/lovisdotio/cloud-lab) inspired the separation between engine and interactive laboratory. The ink implementation is independent.

[MIT](LICENSE) © 2026 Xuan Paper Ink Lab contributors.
