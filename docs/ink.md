# Pigment and light · 墨与光

[Water solver](physics.md) · [Layer implementation](../engine/ink.mjs) · [Preset parameters](../engine/presets.mjs)

## Mass accounting

For each pigment j the sheet inventory is the sum of surface Aⱼ, mobile Pⱼ and fixed Fⱼ over the lattice. Count material actually transferred at the contact. A dry brush or a gold inclusion can prevent transfer. Film-release channels are transient fluxes. The optical archive is a subset of F, never extra pigment.

- [Surface](../engine/shaders/surface.glsl) exchanges water across four links and carries suspended material with it. Sizing limits infiltration. Clear water produces a decaying pressure pulse. Contact from compressed bristles increases local retention.
- [Pore water](../engine/shaders/lbm-collide-stream.glsl) moves through eight links. Edge exposure increases evaporation and draws replenishing flow. Evaporation removes water only.
- [Pigment](../engine/shaders/advect-pigment.glsl) uses four paired transport links. Obstruction, alignment, particle size and the cost of leaving depressions alter mobility. Coarse particles settle preferentially in hollows. A fraction of the released dose binds on contact. Drying and slow flow increase further deposition.
- In mixed precision, mobile mass is rounded before the difference is credited to the FP32 fixture. Fixed pigment cannot return to suspension. Rewetting may still move the unbound fraction.

## Reflectance

[Optical shader](../engine/shaders/render-km.glsl) evaluates a finite Kubelka–Munk layer for each linear RGB channel. K and S are the mass-weighted sums of fitted absorption and scattering coefficients. Empty layers pass through unchanged. With small denominator guards omitted, the calculation is

```text
a = 1 + K/S
b = sqrt(a² − 1)
t = exp(−b S)
D = a (1 − t²) + b (1 + t²)
R = (1 − t²)/D
T = 2 b t/D
output = R + T² substrate/(1 − R substrate)
```

At the start of a pigmented stroke or drop, the [archive](../engine/shaders/archive.glsl) adds only the increment since the last dry checkpoint. Wet cells keep their previous checkpoint. For a dry stack with front reflectance F, back reflectance B and squared transmittance P, a new symmetric layer (R, T) above it gives

```text
d = 1 − R F
F′ = R + T² F / d
B′ = B + P R / d
P′ = P T² / d²
output = F′ + P′ substrate / (1 − B′ substrate)
```

The transparent state stores (F, B, 1 − P) = (0, 0, 0). Zero mass increments pass through unchanged. Display and archive share this operation. Resolve the dry stack per lattice cell before interpolation, then apply mobile and surface pigments. This keeps a dry boundary stable at fractional zoom and lets paper relief respond to the current view. Wetness darkens the substrate and controls a bounded highlight derived from film slope and fibre relief. The coefficients use relative units, not spectrometer measurements.

## 验证

同一颜料的表层、流动层和固着层共同计入质量，光学底层与瞬时释放通道不重复计数。清水可推走未固着的悬浮颜料，已固着部分不重新溶解。[消融测试](../tests/ink-invariants.mjs)分别关闭边缘蒸发、纤维过滤及局部纸张变化。[复湿测试](../tests/rewet.mjs)检查湿墨移动与干墨稳定性。
