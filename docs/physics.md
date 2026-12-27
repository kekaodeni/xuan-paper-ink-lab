# Paper and water · 纸与水

[Engine API](../engine/README.md) · [Ink transport](ink.md) · [Brush contact](brush.md)

The studio simulates a 7:4 sheet on 1792 × 1024 square cells. The [engine](../engine/index.mjs) accepts a width W from 1024 to 2048 in increments of 16. Its default remains 1024. The height is always 1024. A 2W × 2048 raster supplies paper relief. A full-resolution studio export therefore contains 3584 × 2048 pixels. A wider sheet adds pores and fibres at the original scale.

Record the dimensions, seed, material, orientation, brush or drop history, precision, solver settings and iteration count to repeat an experiment. All lengths and rates below use lattice units.

## Fibre network

[Paper generation](../engine/paper-gen.mjs) draws each primary ribbon with 32 segments. A second draw adds nine-segment fines. The square starts with 3.75 fines per primary ribbon, rounded to a whole instance. The [vertex program](../engine/shaders/fiber.glsl) varies curvature, width, length and orientation across three populations. Long bark ridges, intermediate strands and short straw fibres contribute additively. Low-frequency formation modulates the deposited density. Short curled strands, floc variation and intermittent screen impressions rotate in material coordinates. Additional sources outside the nominal sheet cover the corners when the fibres rotate.

For a horizontal unrotated sheet each population with square count N gets `ceil(N × (W − 1024) / 1190)` extra instances. The denominator includes the existing guard band. These counts describe generated ribbons, including partial fibres at the edges.

| Stock | Square primary | 7:4 primary | 7:4 fines |
|---|---:|---:|---:|
| Raw Xuan and gold-flecked Xuan | 32,768 | 53,916 | 202,185 |
| Half-sized Xuan | 35,600 | 58,576 | 219,658 |
| Alum-sized Xuan | 39,000 | 64,170 | 240,637 |
| Hemp bark | 20,900 | 34,389 | 128,957 |

[Material baking](../engine/shaders/paper.glsl) stores height, obstruction B, capacity C and sizing S. Increasing fibre density raises B and lowers C. Orientation is accumulated separately. Gold leaf has its own coverage and reflection field. [Grid construction](../engine/shaders/paper-grid.glsl) averages each 2×2 footprint and derives local channel openness and hollows from a wider neighbourhood. Magnification does not change this physical grid.

## One pore step

[Solver](../engine/shaders/lbm-collide-stream.glsl) · [Evaporation](../engine/shaders/evaporate-fix.glsl)

1. D2Q9 populations use weights 4/9 at rest, 1/9 on axes and 1/36 on diagonals. Water density ρ is the sum of populations. Local saturation h = ρ/C may exceed one.
2. For a neighbour y = x − eᵢ, compute a shared transmission T in [0,1] from saturation, obstruction, sizing and alignment. A smooth saturation gate limits entry into dry pores. A flooded pore can transport across the local grain. Boundaries and completely sized links reflect.
3. Pull one exact lattice cell at a time. Each incoming population is T fᵢ(y) + (1 − T) fₒₚₚ(x). Both directions use the same transmission. Streaming uses integer fetches and never interpolates distributions.
4. Evaporation scales the water populations proportionally. The surface layer supplies new water with equilibrium weights. The ink solver combines saturation, density and rewet pressure gradients, divided by h(x) + h(y) + 0.25. An exposed-edge term drives replenishment. The water-only control uses a saturation gradient with denominator h(x) + h(y) + 0.42.
5. Damp momentum in sparse cells. Limit the equilibrium velocity to 0.16 lattice units per step and fade it near zero density. Start from the second-order equilibrium weight wᵢ max(0, 1 + 3v + 4.5v² − 1.5|u|²), where v = eᵢ·u. Sum these weights for the normalization factor. In ink mode redistribute 0.86(1 − S)³ of the resting weight among opposite pairs according to the local fibre tensor. This preserves the sum and introduces no net impulse. Relax the moving populations toward the corrected equilibrium by ω in (0,1].
6. Store the eight moving populations separately from the FP32 macroscopic state. In mixed precision, the rest population absorbs the moving populations’ rounding residual. The next step swaps the two targets.

The ink solver combines the mean and the larger of the two endpoint obstructions. Throats with low patency saturate later. A second, limited transmission path remains along aligned, damp channels before a pore fills. Its strength depends only on symmetric endpoint quantities and a doubled-angle tensor, so reversing a link leaves its transmission unchanged. The velocity in the ink branch rolls off by a factor of 1 / √(1 + |u|² / 0.0225) before the common safety cap.

The capillary slider scales one part of the force. In the ink model an additional pressure response survives at zero slider setting, weighted by (1 − S)³. The `uniformSheet` control replaces local pore properties and suppresses directional terms while retaining sizing. The water-only control isolates the water balance and omits the surface, pigments and evaporation.

The engine accumulates elapsed seconds into 60 Hz ticks. Three substeps per tick are the default. Changing the substep count changes spread per second. Compare runs at a fixed iteration count with `advance()`. The [wide-sheet check](../tests/panorama.mjs) exercises the rectangular lattice.

## Further reading

- Chu and Tai, *Real-Time Painting with an Expressive Virtual Chinese Brush*, IEEE Computer Graphics and Applications (2004). Brush contact and elastic deformation.
- Chu and Tai, *MoXi: Real-Time Ink Dispersion in Absorbent Paper*, ACM Transactions on Graphics (2005). Lattice transport in a porous sheet.
- Curtis et al., *Computer-Generated Watercolor*, SIGGRAPH (1997). Edge accumulation and optical composition.

These papers inform the model. The discrete parameters and diagnostic tests here are specific to this implementation. See the [engine notes](../engine/README.md) for bibliographic links.

## 物理边界

纸面由三种尺度的主纤维和一层卷曲短纤细料共同生成，按相邻四个纹素的均值构造物理网格。毛细迁移使用对称的局部通透率、部分反弹和连续干湿门控。吸力、阻塞、蒸发与定向系数均为模拟参数，不能直接换算为实物纸张的孔径或渗透率。参见[守恒测试](../tests/physics-invariants.mjs)和[网格测试](../tests/paper-grid.mjs)。
