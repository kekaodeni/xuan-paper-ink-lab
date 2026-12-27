[![墨理 · Xuan Paper Ink Lab 2.0](docs/showcase/cover.png)](https://kekaodeni.github.io/xuan-paper-ink-lab/)

# 墨理 · Xuan Paper Ink Lab

**[Paint in the studio](https://kekaodeni.github.io/xuan-paper-ink-lab/)** · [简体中文](README.zh-CN.md) · [Films & downloads](https://github.com/kekaodeni/xuan-paper-ink-lab/releases/tag/v2.0.0) · [Engine API](engine/README.md)

Draw a wet stroke and watch the water outrun the pigment. Drag the split line across its edge to see what the fibres hold back. The same WebGL 2 engine drives your brush and the four live scrolls.

[![Four live scrolls · accelerated excerpts](docs/showcase/ink.gif)](https://github.com/kekaodeni/xuan-paper-ink-lab/releases/tag/v2.0.0)

## Four scrolls, one brush

Select a title to start the live score or open a picture at 3584 × 2048. Touch the paper at any time to take over. Both sound controls start off. Enable the brush for paper friction and the second channel for sparse, original synthesized harmonics.

| [破墨 · Mist on the river](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=1) | [劲竹 · Bamboo and rock](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=2) |
| :--- | :--- |
| [![破墨](docs/showcase/hills.webp)](docs/showcase/hills.webp) | [![劲竹](docs/showcase/grove.webp)](docs/showcase/grove.webp) |
| Water opens up the far ridge on raw Xuan. | A drying brush splits along the hemp grain. |
| **[金笺春信 · Spring on gold](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=3)** | **[天朗氣清 · Clear skies, pure air](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=4)** |
| [![金笺春信](docs/showcase/spring.webp)](docs/showcase/spring.webp) | [![天朗氣清](docs/showcase/shanju.webp)](docs/showcase/shanju.webp) |
| Plum blossom and sparrows around gold leaf. | Four characters on half-sized Xuan, finished with two seals. |

**Calligraphy source.** 天朗氣清 follows four consecutive characters from the Shenlong copy of Wang Xizhi’s *Lanting Xu*, traditionally attributed to Feng Chengsu (Tang dynasty), Palace Museum, Beijing. The offline reference is the public-domain [Wikimedia Commons plate, File:LantingXu.jpg](https://commons.wikimedia.org/wiki/File:LantingXu.jpg) (PD-Art). Pressure, tilt and timing are interpretive. The studio loads no external fonts, textures or facsimiles. [Source and reconstruction](docs/lanting.md)

## Try an experiment

![Wide studio on raw Xuan](docs/showcase/studio.png)

Start on a [blank sheet](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=0) with the studio’s 46% water setting. Try the same mark with a wetter brush. Hold Shift to add clear water while the stroke is still wet. Dry it, change pigment, then cross the first mark. A mouse, trackpad or pressure pen works.

Open [Physics Lab](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=0&view=2&paper=gold-flecked&pigment=cinnabar&zoom=8&split=0.5) and use the drop tool. Keys 1–5 cycle through the painting, fibres, flow, layers and water–pigment separation. The microscope integrates a finite aperture over the simulated sheet.

![Split view of cinnabar on gold](docs/showcase/lab.png)

| Same drop · five papers × five pigments | Cinnabar · 8× optics and fibre structure |
| :--- | :--- |
| [![5 × 5](docs/showcase/matrix.png)](docs/showcase/matrix.png) | [![8×](docs/showcase/microscope.png)](docs/showcase/microscope.png) |

## Run locally

Use Node.js 22.12+ and a recent browser with WebGL 2 and `EXT_color_buffer_float`. Serve the repository over HTTP. The studio has no build step or runtime packages.

```sh
npm start
# http://127.0.0.1:4179/
```

### Embed the engine

Copy [engine/](engine/) beside this HTML file, including its shaders and license. The default lattice is 1024². Set `gridWidth` for a wide sheet. [API, coordinates and disposal](engine/README.md)

```html
<canvas width="1792" height="1024"></canvas>
<script type="module">
import { createInkEngine } from './engine/index.mjs'
const ink = await createInkEngine(document.querySelector('canvas'), {
  gridWidth: 1792, paper: 'gold-flecked', pigment: 'cinnabar'
})
ink.dropInk(896, 512, 48)
ink.dropWater(938, 500, 24)
function frame() {
  ink.step()
  ink.render({ view: 2, split: .5, zoom: 5 })
  if (!ink.settled) requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
</script>
```

## Inside a stroke

| Stage | Work on the GPU |
| --- | --- |
| [Paper](docs/physics.md) | Bake curved bark and straw ribbons, short fines and sizing. Reduce 3584 × 2048 detail to 1792 × 1024 material cells. |
| [Contact](docs/brush.md) | Deposit water and pigment along the swept bristle tracks using pressure, tilt and local height. |
| [Transport](docs/ink.md) | Couple a surface film to a D2Q9 pore lattice. Filter pigment, evaporate water and fix particles. |
| Optics | Composite ordered dry and wet layers with a Kubelka–Munk model, relief and wet reflections. Resolve the selected view once per displayed frame. |

### Measured on one laptop

Chrome 159 · Windows · RTX 3070 Ti Laptop · ANGLE D3D11. A 1600 × 1000 window, 1050 × 600 canvas, 1792 × 1024 simulation, split view and brush audio. Synthetic continuous pointer input for 6.01 s, starting with 77.8% of the sheet wet.

| Measurement | Result |
| --- | ---: |
| Draws per second | 164.5 |
| Frame interval p95 / p99 | 6.2 / 6.4 ms |
| Allocated texture storage / initialization peak | 770.5 / 826.5 MiB |

This short, refresh-limited sample excludes recording and PNG export. On memory-constrained devices try the [square studio](https://kekaodeni.github.io/xuan-paper-ink-lab/?format=square&demo=0). [Reproduction, limits and numerical data](docs/release.md)

```sh
npm ci
npm run test:all
npm run test:pages
npm run audit:release
```

Tests use Chrome and Puppeteer Core. Set `CHROME_PATH` to the browser executable outside the default Windows installation. The performance gate is hardware dependent.

[MIT license](LICENSE) · [Share card](docs/showcase/social.png) · [Model and references](docs/physics.md)
