# Pigment and light · 墨与光

[Water solver](physics.md) · [Layer implementation](../engine/ink.mjs) · [Preset parameters](../engine/presets.mjs)

## Mass accounting

For each pigment j the sheet inventory is the sum of surface Aⱼ, mobile Pⱼ and fixed Fⱼ over the lattice. Count material actually transferred at the contact. A dry brush or a gold inclusion can prevent transfer. Film-release channels are transient fluxes. The optical archive records what has already been counted in F.

- [Surface](../engine/shaders/surface.glsl) exchanges water across the four axial and four diagonal links with respective weights 2/3 and 1/6 and carries suspended material with it. Sizing limits infiltration. Clear water produces a decaying pressure pulse. Contact from compressed bristles increases local retention.
- [Pore water](../engine/shaders/lbm-collide-stream.glsl) moves through eight links. Edge exposure increases evaporation and draws replenishing flow. Evaporation removes water only.
- [Pigment](../engine/shaders/advect-pigment.glsl) uses eight neighbours. Each axial link carries weight 0.8, each diagonal link 0.2. The ratio of four to one cancels the fourth-order directional error in the isotropic diffusive limit. Obstruction, alignment, particle size and the cost of leaving depressions alter mobility. Coarse particles settle preferentially in hollows. A fraction of the released dose binds on contact. Drying and slow flow increase further deposition.
- In mixed precision, mobile mass is rounded before the difference is credited to the FP32 fixture. Fixed pigment cannot return to suspension. Rewetting may still move the unbound fraction.

Each directed pigment coefficient is capped at 0.233 times its link weight before applying mobility. The weights sum to four. A small-particle wall pathway uses only the remaining budget on a shared link. It transfers differences in mobile mass capped by both local water and an adsorption scale. Opposing cells compute the same link coefficient and opposite flux. It cannot create a fringe on a dry sheet. The receding meniscus increases capture in constricted pores. The wall film can defer a bounded fraction of that step’s capture for fine particles. Its per-channel capacity is the smaller of 0.52 times local wetness and 0.00048 times (0.6 + 0.72 × channel openness). Once local wetness reaches zero the deferred amount also vanishes. No mass can leave the fixture. For a quantitative comparison, measure concentrations from the mass fields independently of display zoom and exposure.

A 16 × 16 cell tile maps to one texel of an occupancy mask. This gives 112 × 64 texels on a wide sheet and 64 × 64 on a square. Every 128 iterations the GPU distinguishes occupied tiles from tiles still in motion. An initial region larger than 262,144 cells also triggers a scan on the first iteration. The check includes the older water and pressure buffers. The computation can skip a verified empty strip between two active regions. The bounds grow by a cell per step to account for propagation. A dry archive remains available when a new contact wakes the sheet.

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

The transparent state stores (F, B, 1 − P) = (0, 0, 0). Zero mass increments pass through unchanged. Display and archive share this operation. Resolve the dry stack per lattice cell before interpolation, then apply mobile and surface pigments. This keeps a dry boundary stable at fractional zoom and lets paper relief respond to the current view. Wetness darkens the substrate and controls a bounded highlight derived from film slope and fibre relief. Pore water gradients give a low-slope approximation to swelling. Returning air weakly restores diffuse scattering as the film recedes, with separate contributions from each local fixed pigment. Swelling changes the lighting while the lattice stays fixed. The fitted coefficients are in relative units.

## Metal coverage

The foil raster and the optical metal use the same seeded polygons and tear function. A 2W × 2048 scalar coverage field drives hydrophobic sizing. In final colour, the dry and mobile samples are weighted over unsealed pores. A second instanced draw only on gold stock resolves the opaque facets at screen resolution, with edge coverage from the pixel footprint and weak variation from the underlying pulp. The draw does not add pigment or trigger another Kubelka–Munk pass.

## Microscopic optical paths

The [display shader](../engine/shaders/render-km.glsl) resolves two effects separately. A mass distribution comes from the transport solver. The lateral path of light in the paper also affects the shape seen by a microscope. Here the aperture and path lengths are fitted to the procedural substrate. They describe an effective optical column in lattice units.

When pixels per pore rise from 1.08 to 3.8 the resolved model gradually replaces point sampling of the ordered dry stacks. The observation aperture integrates the linear basis functions over an interval in each axis. In the interior the nonnegative weights sum to one and reproduce a linear ramp. The aperture spans at most 0.96 of a pore and narrows with the local sizing. Relief, optical coverage and an additional taper change the relative weights, which are normalized before display. Sealed gold sites are excluded. The dry projection is evaluated only on existing dry support, never fed back to the solver. Views of water, velocity and mass retain their field values.

For a fractional path through a column, let `F` be front reflectance, `B` back reflectance and `P` squared transmission. Acting on a backing of reflectance `x`, the combined stack is the linear fractional map represented by

```text
M = [ P − FB    F ]
    [ −B        1 ]
M(x) = ((P − FB)x + F) / (1 − Bx)
z = 1 − P + FB
d = sqrt(max(z² − 4FB, 0))
a = 1 + (d − z)/2
s = (1 − (P/a²)^h) / d             when d approaches 0 use h/a
M^h / a^h = I + s(M − aI)
```

All terms are per colour channel. This expression avoids dividing by transmission in opaque regions. At `h = 1` it is the original stack. A path of length two is a stack placed on top of a second copy of itself. A fractional power of an ordered stack models an effective optical column, without recovering its individual historical layers. The path adjustment uses the residual relief and blockage between the 2W × 2048 fibre sheet and the W × 1024 pore average. Fibre ridges shorten the path and mineral-bearing hollows lengthen it. This is phenomenological and does not purport to resolve individual powder grains.

## Checks · 验证

The [layer test](../tests/dry-layers.mjs) compares rendered pixels over existing dry overlaps as distant contacts start and finish. This checks order retention separately from mass conservation. The [ink invariants](../tests/ink-invariants.mjs) cover pigment inventories and three controls. Turning off edge enhancement retains ordinary evaporation. Disabling filtering affects pore access, particle mobility and capture together. The uniform-sheet control removes local material variation from selected transport terms while preserving sizing.

同一颜料的表层、流动层和固着层共同计入质量，光学底层与瞬时释放通道不重复计数。清水可推走未固着的悬浮颜料，已固着部分不重新溶解。[复湿测试](../tests/rewet.mjs)检查湿墨移动与干墨稳定性。8× 是观察倍率，微距光学只改变成像，不增加格点或向求解器写回颜料。
