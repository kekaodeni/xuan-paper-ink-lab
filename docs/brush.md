# Brush contact · 笔与势

[Public API](../engine/README.md) · [Stroke implementation](../engine/brush-physics.mjs) · [Mouse input](../engine/mouse-nib.mjs)

The brush uses a parameterized cone and 24 bending bundles. The axis is derived from the two tilt angles. Applied load changes the cross section at the sheet. Drag and elastic lag turn the bundles over a finite distance. The model approximates a tuft rather than solving each hair separately.

## From input to paper

- Send ordered points in lattice coordinates and milliseconds. Explicit pressure selects tablet input. Omit pressure for a mouse, including the first sample.
- Mouse input estimates speed from displacement over time, resamples by arc length and filters local contact positions. Sustained motion is required to reload after braking. This limits sensitivity to pixel steps, duplicate events and brief pauses.
- The recent uncommitted path supplies the live tip. Chord length relative to travel, direction, duration and end velocity determine release. A straight downward sweep unloads gradually. A bend reduces that weight. The final contact stays within the measured path.
- Each bundle sweeps geometry between contacts. The [deposit shader](../engine/shaders/brush-deposit.glsl) compares the transfer gap with local ridge height. Dry or separated bundles skip low regions. Gold-covered cells reject transfer.
- Finite supply depletes water, belly and tip at different rates. A fresh tip can carry a second pigment. Call `dip()` to refill. In continuous mode the belly keeps feeding while the tip contribution changes along the stroke.

The studio sends the same brush API both live input and [four procedural scores](../studio/scores.mjs). [Paper friction](../studio/friction.mjs) uses short bipolar pulses. The separate [music control](../studio/ambience.mjs) synthesizes sparse string partials and reduces their gain during audible strokes. Neither audio control changes simulation state.

## 实测约束

鼠标速度只能用于估计提按。稳定横画、急折、快撇和短距离甩腕分别用[笔势测试](../tests/gestures.mjs)测量成画宽度与笔心。另有[慢速抖动](../tests/slow-mouse.mjs)、[离纸一致性](../tests/contact-release.mjs)和[耗墨守恒](../tests/brush.mjs)测试。输入夹具只包含数值坐标和时间信息。
