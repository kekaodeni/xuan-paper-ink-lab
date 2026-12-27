# Xuan Paper Ink Lab · Engine

A WebGL 2 ink solver in native ES modules. Copy this entire directory, including `shaders/`, to any HTTP origin. The entry module exports `createInkEngine`, `papers` and `pigments`. It imports no studio code, fonts, images, audio, npm runtime or CDN. Keep the [MIT license](LICENSE) with copies. The module resolves shader URLs relative to itself.

## First stroke

Serve the following HTML next to the copied directory. Set the canvas backing dimensions explicitly. This 7:4 scroll uses the same 1792 × 1024 lattice as the studio. For the square default, omit `gridWidth`, use a 1024 × 1024 canvas and adapt the stroke coordinates.

```html
<canvas id="sheet" width="1792" height="1024"></canvas>
<script type="module">
import { createInkEngine } from './engine/index.mjs'
const canvas = document.querySelector('#sheet')
const ink = await createInkEngine(canvas, { gridWidth: 1792, paper: 'half-sized' })
ink.beginStroke({ x: 250, y: 410, time: 0, pressure: .12 },
  { belly: 'indigo', tip: 'oil-soot', size: 96, water: .46 })
for (let i = 1; i <= 64; i++) {
  const u = i / 64
  ink.moveStroke({ x: 250 + 1200*u, y: 410 + 130*Math.sin(Math.PI*u),
    time: 8*i, pressure: .03 + .84*Math.sin(Math.PI*u) })
}
ink.endStroke()
ink.dropWater(940, 500, 35)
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

The engine owns its WebGL context and GPU resources. Await creation before handling input. A host application should retain the animation request ID, cancel it and remove input listeners before calling `dispose()`. Dispose and recreate after context loss. The engine does not persist artwork or handle resizing. To export, render into the desired backing size and call `canvas.toBlob` in the same task. The simulation keeps the lattice chosen at construction, independent of the canvas backing size.

## Constructor

`await createInkEngine(canvas, options = {})` creates one engine per drawing surface. It rejects on failure to fetch or compile shaders, invalid presets or unsupported GPU targets. Use HTTP with JavaScript MIME types for .mjs and readable same-origin GLSL files, or configure CORS. Direct file URLs are unsuitable.

| Option | Default | Meaning |
|---|---|---|
| paper, pigment | raw-xuan, pine-soot | IDs below |
| gridWidth | 1024 | Integer width W, a multiple of 16 in [1024, 2048]. Height is fixed at 1024. Omit for the original square |
| seed, fiberAngle | 1701, 0 | Procedural paper seed and rotation in radians |
| precision | fp16 | fp16 or fp32. Mixed mode keeps the rest population, film and fixed pigment at FP32 |
| substeps | 3 | Integer 1–8, iterations per 1/60 s tick |
| omega | 1 | Relaxation in (0, 1] |
| capillary, evaporation | 0.18, 1 | Suction in [0, 2], nonnegative evaporation multiplier |
| waterOnly | false | Skip brush and pigment allocation. Use dropWater, advance, step, views 0–2 and water/paper readback only |
| uniformSheet | false | Ablation of local material variation in transport |
| edgeEvaporation, filtering | true, true | Disable separately for ablations |

A wider sheet adds columns of square cells. Changing the grid width requires a new instance. Resizing a canvas changes only the projection. The solver never silently reduces its resolution.

## Exporting a painting

Finish any pending contact before a final export. Render the optical view, request the PNG in the same task and restore the previous backing size. This example uses the variables from the first stroke and returns a Promise for the file. A 7:4 sheet exports at 3584 × 2048.

```js
function exportPainting(canvas, ink, previousView = {}) {
  const { width, height } = canvas
  ink.endStroke()
  try {
    canvas.width = 2 * ink.gridWidth
    canvas.height = 2 * ink.gridHeight
    ink.render()
    return new Promise((resolve, reject) => canvas.toBlob(
      blob => blob ? resolve(blob) : reject(new Error('PNG encoding failed')), 'image/png'))
  } finally {
    canvas.width = width
    canvas.height = height
    ink.render(previousView)
  }
}
```

The following instrumentation hooks are internal. `installGuard(device)` returns an object with `inspect(textures)` called after each iteration. `auditBrush(data, bellyIndex, tipIndex)` synchronously reads a deposited rectangle. Both can distort performance.

## Paper and pigment

Each exported preset dictionary is keyed by ID. Treat its entries as read-only. Optical constants are compiled into the shader at construction. A new paper clears existing fluid and ink. A pigment selection affects future inputs only.

Counts below refer to the unrotated square. The **primary ribbons** carry the long bast, middle-length and straw populations. The generator adds 3.75 short, curled fibrils per ribbon (122,880 on raw paper), rounded to whole instances. Wider or rotated sheets extend the sampling domain at the same areal density in fibre space, preserving the central generators. `grip`, `wick` and `crown` in the presets are dimensionless contact parameters.

| Paper | Primary ribbons | Sizing | Model |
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
| dropInk(x=W/2, y=512, r=30, load=1, water=1) | Inject at the film. Nonnegative load and positive water |
| dropWater(x=W/2, y=512, r=30) | Add solvent without pigment. Both drop radii must be in (0, 1024] |
| beginStroke(point, settings={}) | Ends an existing stroke, then starts a new one |
| moveStroke(point) | Send ordered samples between begin and end |
| endStroke() | Commit remaining contact. Safe if idle |
| dip(), reservoir | Refill, or read a snapshot of remaining water, belly and tip fractions. Finite supply persists across strokes |
| step(dt=1/60) | Accumulate nonnegative seconds at 60 Hz, run substeps per whole tick and return iteration count |
| advance(count=1) | Run an exact nonnegative integer number of solver iterations, independent of the clock accumulator |
| substeps | Read/write. Increasing it speeds transport and drying per display second |
| setPhysics(values) | Set capillary [0,2], resistance [0,2], evaporation [0,4], weight [0,2]. Omitted fields reset to .18, 1, 1, 1 respectively |
| render(options={}) | Flush and draw once, including the live mouse preview. Does not step time |
| dry() | End contact and force a drying pass. In water-only mode this clears the fluid |
| clear() | Cancel contact, reset time remainder, water and pigment. Use dip separately to replenish |
| paperDrag(x, y, dx=1, dy=0) | Relative sliding resistance at a lattice position and direction of travel. The direction is normalized in the engine. It samples a (W/4) × 256 CPU cache of the current paper, built once per sheet. Zero for water-only solvers |
| settled | Read-only idle hint for an ink engine. True after clear or once no active contact, film, transient head, suspended pigment or flowing water remains. May lag drying by one 128-step scan interval plus a ping-pong update. False in water-only mode |
| gridWidth, gridHeight | Read-only lattice dimensions in cells. Width W, height 1024 |
| textureStorage | Live and peak engine texture payload in bytes (`bytes`, `peak`), plus the number of live colour attachments. Excludes driver alignment, host storage and the canvas |
| frames, caps | Render count and device capabilities, including renderer, MRT limit, max texture size and extensions |
| read(i=2, layer='water', rect=[0,0,W,1024]) | Synchronous GPU readback. Returns an RGBA Float32Array |
| dispose() | Release GPU buffers, programs and targets. Do not reuse the instance |

Coordinates are lattice units measured from the lower left. X is in [0, W] and Y in [0, 1024]. For a fitted sheet use `x = W*(clientX-left)/width` and `y = 1024*(bottom-clientY)/height`. For an arbitrary viewport, offset from its centre, invert Y, divide by `min(width/W, height/1024)*zoom` and add the camera centre. Use the same aspect ratio for CSS and backing dimensions.

Points accept `{x,y,time,pressure,tiltX,tiltY}`. Time is in milliseconds, starting at zero or a monotonic event timestamp. Omission advances by 16 ms. Omit pressure throughout a mouse stroke to enable inferred force. Passing zero selects explicit tablet force, so avoid passing the default mouse pressure. Tilt is in degrees, clamped to ±75. End on pointerup or cancellation.

The studio sets the initial water level to 46%. The library keeps its own defaults for existing callers. Settings accept `size` 1–240 (48), `water` 0–1 (.55), `load` 0–3 (1), `belly` (selected pigment), `tip` (belly), and `supply` continuous or finite (continuous). Pass different tip and belly IDs to load two colours. A mouse preview includes an uncommitted tail. Call endStroke before a final mass measurement.

A tablet can lay down a stationary impression before the first move. Omitting pressure on the initial point selects the mouse model for the stroke. While a contact is pending, rendering includes its provisional dose without consuming the reservoir twice. Finish the stroke before taking an inventory. The contact support and torsion are approximations in lattice units.

Once `settled` is true, a host can stop drawing unchanged frames. Still request a render after a clear, paper change, resize, view change or fresh input. `step` continues to report **logical** iteration counts even if a quiescent solver can skip GPU work. `dry()` can complete before the next occupancy scan.

## Inspection and readback

`render({view:2, split:.5, zoom:8, center:[ink.gridWidth/2,512]})` shows the painting to the left of the fractional divider and velocity to the right. Defaults are view 0, split 0, zoom 1 and the sheet centre `[W/2,512]`. Use positive zoom, normally 1–8.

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

The (2W) × 2048 raster is area-averaged onto a W × 1024 transport lattice. Each substep exchanges film water, infiltrates, streams and relaxes nine distributions, transports pigment and transfers retained mass into the fixture. In lattice units, ρ = Σ fᵢ and ρu = Σ fᵢcᵢ before forcing. Relaxation blends the streamed populations with a nonnegative, mass-normalized equilibrium. Rounded moving populations leave a residual in the FP32 resting channel. Dry pigment remains in place during rewetting. Dry layers retain their order through a per-cell RGB transfer function. The archive stores front and back reflectance, one minus squared transmittance and the five FP32 mass checkpoints. Each of the two archive buffers uses 56 MiB at 1024² or 98 MiB at 1792 × 1024. Only pigment fixed since the checkpoint contributes a new layer. Pigments that share a wet interval can still mix.

WebGL 2, EXT_color_buffer_float, four draw buffers and support for (2W) × 2048 textures are required. Streaming uses nearest sampling. Display interpolation uses shader fetches, so float-linear filtering is optional. The full engine uses multiple large floating-point targets. Check available GPU memory on the actual deployment device. A narrow CSS viewport still allocates a full solver.

### Model references

- [Chu & Tai, Real-Time Painting with an Expressive Virtual Chinese Brush, 2004](https://doi.org/10.1109/MCG.2004.37)
- [Chu & Tai, MoXi, 2005](https://researchportal.hkust.edu.hk/en/publications/moxi-real-time-ink-dispersion-in-absorbent-paper-2/)
- [Curtis et al., Computer-Generated Watercolor, 1997](https://grail.cs.washington.edu/wp-content/uploads/2015/08/curtis-1997-cgw.pdf)

The full repository includes docs/physics.md, docs/ink.md, docs/brush.md and tests/standalone.mjs.
