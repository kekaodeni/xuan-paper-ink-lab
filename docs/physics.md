# Paper and water · 纸与水

[Engine API](../engine/README.md) · [Ink transport](ink.md) · [Brush contact](brush.md)

The simulator uses lattice units. A 1024² cell grid covers one sheet. The 2048² raster supplies the optical detail. Seed, paper, dose, solver mode and iteration count are part of an experiment.

## Fibre network

[Paper generation](../engine/paper-gen.mjs) rasterizes 20,900 to 39,000 instances of a curved strip, depending on stock. The [vertex program](../engine/shaders/fiber.glsl) varies curvature, width, length and orientation across three populations. Long bark ridges, intermediate strands and short straw fibres contribute additively. Low-frequency formation modulates the deposited density.

[Material baking](../engine/shaders/paper.glsl) stores height, obstruction B, capacity C and sizing S. Increasing fibre density raises B and lowers C. Orientation is accumulated separately. Gold leaf has its own coverage and reflection field. [Grid construction](../engine/shaders/paper-grid.glsl) averages each 2×2 footprint and derives local channel openness and hollows from a wider neighbourhood. Magnification does not change this physical grid.

## One pore step

[Solver](../engine/shaders/lbm-collide-stream.glsl) · [Evaporation](../engine/shaders/evaporate-fix.glsl)

1. D2Q9 populations use weights 4/9 at rest, 1/9 on axes and 1/36 on diagonals. Water density ρ is the sum of populations. Local saturation h = ρ/C may exceed one.
2. For a neighbour y = x − eᵢ, compute a shared transmission T in [0,1] from saturation, obstruction, sizing and alignment. A smooth saturation gate limits entry into dry pores. A flooded pore can transport across the local grain. Boundaries and completely sized links reflect.
3. Pull one exact lattice cell at a time. Each incoming population is T fᵢ(y) + (1 − T) fₒₚₚ(x). Both directions use the same transmission. Streaming uses integer fetches and never interpolates distributions.
4. Evaporation scales the water populations proportionally. The surface layer supplies new water with equilibrium weights. The ink solver combines saturation, density and rewet pressure gradients, divided by h(x) + h(y) + 0.25. An exposed-edge term drives replenishment. The water-only control uses a saturation gradient with denominator h(x) + h(y) + 0.42.
5. Damp momentum in sparse cells. Limit the equilibrium velocity to 0.16 lattice units per step and fade it near zero density. Start from the second-order equilibrium weight wᵢ max(0, 1 + 3v + 4.5v² − 1.5|u|²), where v = eᵢ·u. Apply the fabric correction, normalize to the available mass and relax by ω in (0,1].
6. Store the eight moving populations separately from the FP32 macroscopic state. In mixed precision, the rest population absorbs the moving populations’ rounding residual. The next step swaps the two targets.

The engine accumulates elapsed seconds into 60 Hz ticks. Three substeps per tick are the default. Changing the substep count changes spread per second. Compare runs at a fixed iteration count with `advance()`. The water-only conservation test disables the ink layers and their evaporation.

## 物理边界

纸面以三种尺度的曲线纤维生成，按相邻四个纹素的均值构造物理网格。毛细迁移使用对称的局部通透率、部分反弹和连续干湿门控。吸力、阻塞、蒸发与定向系数均为模拟参数，不能直接换算为实物纸张的孔径或渗透率。参见[守恒测试](../tests/physics-invariants.mjs)和[网格测试](../tests/paper-grid.mjs)。
