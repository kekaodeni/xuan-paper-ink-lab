# Brush contact · 笔与势

[Public API](../engine/README.md) · [Stroke implementation](../engine/brush-physics.mjs) · [Mouse input](../engine/mouse-nib.mjs)

The brush uses a parameterized cone and 24 bending bundles. The axis is derived from the two tilt angles. Applied load changes the cross section at the sheet. Drag and elastic lag turn the bundles over a finite distance. A torsional state follows the turn between the shaft and the trailing tuft. Each bundle exchanges strain with its neighbours and bends in response to local relief. This reduced model leaves individual hairs unresolved.

## From input to paper

- Send ordered points in lattice coordinates and milliseconds. The origin is at bottom left. The tablet angles `tiltX` and `tiltY` are in degrees, limited to ±75°. Explicit pressure selects tablet input. Omit pressure for a mouse, including the first sample.
- Mouse input estimates speed from displacement over time, resamples by arc length and filters local contact positions. Sustained motion is required to reload after braking. This limits sensitivity to pixel steps, duplicate events and brief pauses.
- The recent uncommitted path supplies the live tip. Chord length relative to travel, direction, duration and end velocity determine release. A straight downward sweep unloads gradually. A bend reduces that weight. A separate check of the last 1.62 tuft widths detects sustained diagonal exits even if the stroke has doubled back. The firm approach to the bend and the release are evaluated separately. The final contact stays within the measured path.
- Time across the first 0.46 brush widths and lateral drift set the entry load, roll and shear of a mouse stroke. The outer bundles lose part of their liquid bridge as load recedes. Pressure-bearing strokes keep a continuous centre. The lookahead geometry is transient and does not change stored input.
- A stationary load uses sections of the compressed cone. Their integration does not carry tangential momentum into the first sliding segment. Subpixel mouse displacements blend this impression out as the path becomes long enough to sweep. Both preview and release run the same geometry.
- A (W/4) × 256 contact field (448 × 256 in the studio), reduced from the transport grid on paper change, carries height and orientation. Reversing travel keeps the friction scalar constant. Turning across the grain changes it. The high-resolution deposit still tests each pore of the W × 1024 lattice.
- Each bundle sweeps geometry between contacts. The [deposit shader](../engine/shaders/brush-deposit.glsl) compares the transfer gap with local ridge height. In the [vertex stage](../engine/shaders/brush-vertex.glsl), seven weighted sites integrate the longitudinal load and the contact area within a pore. On each axis the weight intervals partition one cell. Their midpoints give a zero weighted displacement. Dry or separated bundles skip low regions. The local transfer factor is `smoothstep(gap − .105, gap + .105, height)`. Sizing at or above .9999 blocks the transfer entirely.
- Finite supply depletes water, belly and tip at different rates. A fresh tip can carry a second pigment. Call `dip()` to refill. In continuous mode the belly keeps feeding while the tip contribution changes along the stroke.

## Water at contact

The studio opens at 46% water. This is a dimensionless brush setting. It affects the solvent deposited with the pigment before any surface flow, infiltration or drying. The standalone engine keeps its default of 55%.

The [brush model](../engine/brush-physics.mjs) uses the paper’s `wick`, the belly load, local force and speed to estimate water held between the bristles. In finite mode `water` and `ink` below already include the remaining reservoir fractions. Define `sat` as clamping to [0, 1].

```text
bridge = sat((water − 0.455) / 0.315)
binder = sat((ink − 0.085) / 0.44)
retained = sat(2.4 × (wick − 0.1)) × binder × (1 − bridge² × (3 − 2 × bridge))
dwellRelease = (0.42 + 0.58 × force) / (1 + (pace / 0.33)⁴)
heldWater = (0.74 − 0.145 × wick) × retained × (1 − dwellRelease)
```

A pure water belly sets `binder` to zero. The additional retention goes to zero by 77% effective water. Heavy pressure and slow motion release more solvent. At `wick = .09` alum-sized paper bypasses the additional hold. Direct water drops enter the surface layer separately. The [pore solver](physics.md) and [optical projection](ink.md) use the resulting fields at every zoom.

In finite mode each traversed segment of length `ds` consumes a distance equivalent of `ds × (.35 + .84 × force) × (.89 + .19 × wick) / √(size/48)`. Call that distance `d`. Water, belly and tip reserves are multiplied by `exp(−d/L)` with L equal to 670, 463 and 163 respectively. These fractions control subsequent doses. Pigment accounting starts with the dose actually accepted at the paper.

## Sound and playback

The studio sends manual input and [four wide scores](../studio/repertoire.mjs) through the same brush API. The [fourth score](lanting.md) uses a reconstruction of historical ink traces. A stylus supplies both angles. A mouse side load follows the filtered path tangent.

[Paper friction](../studio/friction.mjs) excites two filtered voices with short bipolar pulses. Travel, speed, pressure, nearby foil and the direction-dependent resistance modulate both voices. The moving wet brush keeps a soft lower band. The fine band rises continuously with dryness. Under finite supply, playback and freehand both scale wetness by the remaining water. Stopping and lifting release the envelope. A seal supplies a single press. The independent [music control](../studio/ambience.mjs) synthesizes sparse string partials and reduces their gain during strokes. Both controls start off. The engine itself creates no audio graph.

## Checks · 验证

鼠标速度只能用于估计提按。稳定横画、急折、快撇和短距离甩腕分别用[笔势测试](../tests/gestures.mjs)测量成画宽度与笔心。另有[慢速抖动](../tests/slow-mouse.mjs)、[离纸一致性](../tests/contact-release.mjs)、[耗墨守恒](../tests/brush.mjs)与[笔纸声](../tests/friction.mjs)测试。画室初始含水 46% 是归一化的出水控制量，不能直接换算为纸张质量含水率。
