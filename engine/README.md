# Xuan Paper Ink Lab · Engine

A WebGL 2 ink solver in native ES modules. Copy this entire directory, including `shaders/`, to any HTTP origin. The entry module exports `createInkEngine`, `papers` and `pigments`. It imports no studio code, fonts, images, audio, npm runtime or CDN. Keep the [MIT license](LICENSE) with copies. The module resolves shader URLs relative to itself.

## First stroke

Serve the following HTML next to the copied directory. Set the canvas backing dimensions explicitly. A square displays the full sheet at zoom 1.

```html
<canvas id="sheet" width="1024" height="1024"></canvas>
<script type="module">
import { createInkEngine } from './engine/index.mjs'
const canvas = document.querySelector('#sheet')
const ink = await createInkEngine(canvas, { paper: 'half-sized', seed: 1701 })
ink.beginStroke({ x: 170, y: 410, time: 0, pressure: .12 },
  { belly: 'indigo', tip: 'oil-soot', size: 96, water: .55 })
for (let i = 1; i <= 64; i++) {
  const u = i / 64
  ink.moveStroke({ x: 170 + 680*u, y: 410 + 130*Math.sin(Math.PI*u),
    time: 8*i, pressure: .03 + .84*Math.sin(Math.PI*u) })
}
ink.endStroke()
ink.dropWater(560, 490, 35)
let last = performance.now()
function frame(now) {
  ink.step(Math.min(.05, Math.max(0, now-last)/1000))
  ink.render()
  last = now
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
</script>
```

The engine owns its WebGL context and GPU resources. Await creation before handling input. A host application should retain the animation request ID, cancel it and remove input listeners before calling `dispose()`. Dispose and recreate after context loss. The engine does not persist artwork or handle resizing. To export, render into the desired backing size and call `canvas.toBlob` in the same task. The simulation stays at 1024².

## Constructor

`await createInkEngine(canvas, options = {})` creates one engine per drawing surface. It rejects on failure to fetch or compile shaders, invalid presets or unsupported GPU targets. Use HTTP with JavaScript MIME types for .mjs and readable same-origin GLSL files, or configure CORS. Direct file URLs are unsuitable.

| Option | Default | Meaning |
|---|---|---|
| paper, pigment | raw-xuan, pine-soot | IDs below |
| seed, fiberAngle | 1701, 0 | Procedural paper seed and rotation in radians |
| precision | fp16 | fp16 or fp32. Mixed mode keeps the rest population, film and fixed pigment at FP32 |
| substeps | 3 | Integer 1–8, iterations per 1/60 s tick |
| omega | 1 | Relaxation in (0, 1] |
| capillary, evaporation | 0.18, 1 | Suction in [0, 2], nonnegative evaporation multiplier |
| waterOnly | false | Skip brush and pigment allocation. Use dropWater, advance, step, views 0–2 and water/paper readback only |
| uniformSheet | false | Ablation of local material variation in transport |
| edgeEvaporation, filtering | true, true | Disable separately for ablations |

Instrumentation hooks are internal. `installGuard(device)` returns an object with `inspect(textures)` called after each iteration. `auditBrush(data, bellyIndex, tipIndex)` synchronously reads a deposited rectangle. Both can distort performance.

## Paper and pigment

Each exported preset dictionary is keyed by ID. Treat its entries as read-only. Optical constants are compiled into the shader at construction. A new paper clears existing fluid and ink. A pigment selection affects future inputs only.

| Paper | Fibres | Sizing | Model |
|---|---:|---:|---|
| raw-xuan | 32,768 | .018 | Absorbent bark and straw |
| half-sized | 35,600 | .39 | Intermediate spread |
| sized-alum | 39,000 | .982 | Restricted transport |
| hemp-bark | 20,900 | .035 | Coarse, strongly oriented network |
| gold-flecked | 32,768 | .018 | Local hydrophobic foil on raw stock |

| Pigment | Relative size | Character |
|---|---:|---|
| pine-soot | .17 | Cool carbon |
| oil-soot | .34 | Dense, warm black |
| indigo | .07 | Mobile blue |
| ochre | .72 | Mineral with partial retention on ridges |
| cinnabar | 1 | Rapid settling in depressions |

See [presets.mjs](presets.mjs) for RGB absorption K and scattering S. These are relative artistic fits. The additional brush ID `water` is a solvent and cannot be passed to setPigment.

## Input and lifecycle

| Call or property | Contract |
|---|---|
| setPaper(id, angle?) | Rebuild sheet, clear solver and pending brush. Omitted angle uses the constructor angle |
| setPigment(id) | Select the default belly and ink drop pigment |
| dropInk(x=512, y=512, r=30, load=1, water=1) | Inject at the film. Nonnegative load and positive water |
| dropWater(x=512, y=512, r=30) | Add solvent without pigment. Both drop radii must be in (0, 1024] |
| beginStroke(point, settings={}) | Ends an existing stroke, then starts a new one |
| moveStroke(point) | Send ordered samples between begin and end |
| endStroke() | Commit remaining contact. Safe if idle |
| dip(), reservoir | Refill, or read a snapshot of remaining water, belly and tip fractions. Finite supply persists across strokes |
| step(dt=1/60) | Accumulate nonnegative seconds at 60 Hz, run substeps per whole tick and return iteration count |
| advance(count=1) | Run an exact nonnegative integer number of solver iterations, independent of the clock accumulator |
| substeps | Read/write. Increasing it speeds transport and drying per display second |
| setPhysics(values) | Set capillary [0,2], resistance [0,2], evaporation [0,4], weight [0,2]. Omitted fields reset to .18, 1, 1, 1 respectively |
| render(options={}) | Flush and draw once, including the live mouse preview. Does not step time |
| dry() | End contact and force a drying pass |
| clear() | Cancel contact, reset time remainder, water and pigment. Use dip separately to replenish |
| frames, caps | Render count and device capabilities, including renderer, MRT limit, max texture size and extensions |
| read(i=2, layer='water', rect=[0,0,1024,1024]) | Synchronous GPU readback. Returns an RGBA Float32Array |
| dispose() | Release GPU buffers, programs and targets. Do not reuse the instance |

Coordinates are lattice units from the lower left, x and y in [0, 1024]. For a full square use `x = 1024*(clientX-left)/width` and `y = 1024*(bottom-clientY)/height`. For an arbitrary viewport, offset from its centre, invert Y, scale by `1024/(min(width,height)*zoom)` and add the camera centre. Use the same aspect ratio for CSS and backing dimensions.

Points accept `{x,y,time,pressure,tiltX,tiltY}`. Time is in milliseconds, starting at zero or a monotonic event timestamp. Omission advances by 16 ms. Omit pressure throughout a mouse stroke to enable inferred force. Passing zero selects explicit tablet force, so avoid passing the default mouse pressure. Tilt is in degrees, clamped to ±75. End on pointerup or cancellation.

Settings accept `size` 1–240 (48), `water` 0–1 (.55), `load` 0–3 (1), `belly` (selected pigment), `tip` (belly), and `supply` continuous or finite (continuous). Pass different tip and belly IDs to load two colours. A mouse preview includes an uncommitted tail. Call endStroke before a final mass measurement.

## Inspection and readback

`render({view:2, split:.5, zoom:8, center:[512,512]})` shows the painting to the left of the fractional divider and velocity to the right. Defaults are view 0, split 0, zoom 1 and the sheet centre. Use positive zoom, normally 1–8.

| View | Output |
|---:|---|
| 0 | Finite-layer Kubelka–Munk reflectance, relief and wet film |
| 1 | Fibre structure, moisture and trapped pigment |
| 2 | Pore velocity arrows and speed |
| 3 | Red surface film, green pore water, blue fixed mass |
| 4 | Red pigment and cyan pore water, overlap appears bright |
| 5 | Additional diagnostic for fixed mass, outside the five studio shortcuts |

Use a valid attachment index and integer rectangle [x,y,width,height] inside the lattice. Rows start at the bottom. Extra channels in R/RG textures are padding. Readback stalls rendering.

| Layer | Attachment indices |
|---|---|
| water | 0 axial, 1 diagonal, 2 rest population / density / velocity X / velocity Y |
| paper | 0 height / blocking / capacity / sizing, 1 orientation, 2 network orientation / channel / hollow |
| film | 0 first four pigments, 1 fifth / water film / infiltrated water / released fifth, 2 released first four, 3 rewet pressure and contact |
| mass | 0 mobile first four, 1 mobile fifth, 2 fixed first four, 3 fixed fifth |

Pigment order follows the table. Sum film and mobile and fixed pigment once each. Exclude release buffers and the optical archive.

## Solver boundaries

The 2048² raster is area-averaged onto a 1024² transport lattice. Each substep exchanges film water, infiltrates, streams and relaxes nine distributions, transports pigment and transfers retained mass into the fixture. In lattice units, ρ = Σ fᵢ and ρu = Σ fᵢcᵢ before forcing. Relaxation blends the streamed populations with a nonnegative, mass-normalized equilibrium. Rounded moving populations leave a residual in the FP32 resting channel. Dry pigment remains in place during rewetting. Dry layers retain their order through a per-cell RGB transfer function. The archive stores front and back reflectance, one minus squared transmittance and the five FP32 mass checkpoints. Each of the two 1024² archive buffers uses 56 MiB. Only pigment fixed since the checkpoint contributes a new layer. Pigments that share a wet interval can still mix.

WebGL 2, EXT_color_buffer_float, four draw buffers and 2048² textures are required. Streaming uses nearest sampling. Display interpolation uses shader fetches, so float-linear filtering is optional. The full engine uses multiple large floating-point targets. Test the intended GPU, especially on mobile. The release checks cover desktop Chrome on Windows only.

### Model references

- [Chu & Tai, Real-Time Painting with an Expressive Virtual Chinese Brush, 2004](https://doi.org/10.1109/MCG.2004.37)
- [Chu & Tai, MoXi, 2005](https://isgwww.cs.uni-magdeburg.de/~stefans/npr/entry-Chu-2005-MRT.html)
- [Curtis et al., Computer-Generated Watercolor, 1997](https://www.eecs.umich.edu/courses/eecs498-2/papers/curtis97.pdf)

The full repository includes docs/physics.md, docs/ink.md, docs/brush.md and tests/standalone.mjs.
