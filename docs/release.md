# Xuan Paper Ink Lab 2.0.0 · Verification

[Studio](https://kekaodeni.github.io/xuan-paper-ink-lab/) · [Release](https://github.com/kekaodeni/xuan-paper-ink-lab/releases/tag/v2.0.0) · [English](../README.md) · [简体中文](../README.zh-CN.md)

## Replay the four scrolls

| Direct link | Paper | Score duration | Look for |
| --- | --- | ---: | --- |
| [破墨](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=1) | Raw Xuan | 57.37 s | Clear water entering wet mountain washes, the distant boat and the vertical 山月 seal |
| [劲竹](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=2) | Hemp bark | 21.36 s | Fibres breaking up the dry culms, then dark leaves and a white-letter 墨 seal |
| [金笺春信](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=3) | Gold-flecked | 48.61 s | Flow around leaf at 8×, plum, two sparrows and the 春 seal |
| [天朗氣清](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=4) | Half-sized Xuan | 15.03 s | Four ink loads across the calligraphy and two cinnabar seals |
| [Physics Lab](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=0&paper=gold-flecked&pigment=cinnabar&view=2&zoom=8&split=0.5) | Gold-flecked | Interactive | Click the drop tool and drag the split |

Durations describe the programmed scores. Real playback includes paper generation, fixed ticks and frame scheduling. The [fourth scroll](lanting.md) derives from the public-domain [File:LantingXu.jpg](https://commons.wikimedia.org/wiki/File:LantingXu.jpg), the Shenlong copy held by the Palace Museum, traditionally attributed to Feng Chengsu. Its brush dynamics are reconstructed. The reference plate and fonts are absent from the runtime.

## Reproduce

Use Node.js ≥22.12, npm and a hardware-accelerated Chrome installation. Set `CHROME_PATH` if the browser is outside the Windows default. Run from the repository root.

```sh
npm ci
npm run test:all
npm run test:pages
npm run audit:release
```

- [Standalone](validation/standalone.json) copies only the engine to a temporary HTTP root. It tests both precision modes, square and wide, drawing and readback. [Examples](../tests/examples.mjs) executes the README snippets.
- [Numerics](validation/summary.json) summarizes the water control, three ablations and pigment transport. [Layer isolation](validation/dry-layers.json) compares old overlap pixels during remote pen-down, movement, release, drops and subsequent steps at two scales.
- [Load](validation/studio-load.json) and [local subpath](validation/pages.json) retain selected measurements. The latter includes four real-time playbacks, audio peaks, five seal regions, exported PNG dimensions and hashes of the runtime source set. For deployment verification set `PAGES_URL=https://kekaodeni.github.io/xuan-paper-ink-lab/` in the environment and rerun `npm run test:pages`. The script reads deployed files, normalizes line endings, compares them to the checkout and writes a separate local report.
- `npm run showcase` regenerates [the matrix](showcase/matrix.png) and [the microscope](showcase/microscope.png). Both use seed 1701, an isolated square lattice and identical drop input. The 25 samples advance for 2.50 simulated seconds. The paired 8× crops show a second experiment at 1.00 s. The [scrolls](../README.md) use the studio’s wide lattice.

## What the measurements mean

Five wet pigments were injected in each precision mode. For each pigment the relative drift is |M(t)/M(0) − 1|, summed over the surface, flow and fixed layers before taking the ratio. The table reports the maximum across pigments and steps 180, 600 and 1440. The last column is the fixture change in a rewet test.

| Lattice | Mode | Maximum sampled drift | Fixture change |
| --- | --- | ---: | ---: |
| 1024 × 1024 | FP16 | 1.227 × 10⁻⁷ | 0 |
| 1024 × 1024 | FP32 | 2.291 × 10⁻⁷ | 0 |
| 1792 × 1024 | FP16 | 1.199 × 10⁻⁷ | 0 |
| 1792 × 1024 | FP32 | 2.276 × 10⁻⁷ | 0 |

These labels describe the transport configuration. Pigment inventory includes 32-bit storage in both modes. The drift figures measure these scenes only. In the dry-layer test, none of the 22 sampled events per mode changed any protected pixel at either scale.

| Raw Xuan control | Normal | With the named effect disabled |
| --- | ---: | ---: |
| Boundary coefficient of variation at 1440 steps, uniform paper | 0.0448 | 0.00455 |
| Water radius minus pigment radius at 540 steps, filtration | 2.04 cells | −3.90 cells |
| Front/interior deposition at 1440 steps, edge transport | 1.13 | 0.68 |

See [transport and optics](ink.md), [capillary solver](physics.md) and [brush](brush.md) for definitions, approximations and references. These are rendered numerical experiments in lattice units. They do not establish material constants for historic paper.

## Performance and limits

The [load test](../tests/studio-load.mjs) used Chrome 159.0.8154.113 on Windows with an RTX 3070 Ti Laptop GPU via ANGLE D3D11. The 1600 × 1000 page contained a 1050 × 600 drawing buffer. The 1792 × 1024 solver ran with split inspection, brush audio, continuous synthetic mouse moves and 77.8% initial wet coverage. Over 6005.4 ms it drew 988 frames and took 1083 simulation steps. Frame intervals reached 6.2 ms at p95 and 6.4 ms at p99, with none above 20 ms. The measured 164.5 draws/s are refresh-dependent. This short sample excludes initialization, video recording, PNG encoding and sustained thermal load.

The engine counts texture allocations, excluding browser, driver and display buffers. For the wide canvas it reports about 770.5 MiB resident and 826.5 MiB at startup in the default mode. A large sheet may exceed a mobile device’s resources. Use `?format=square&demo=0` for the smaller sheet. The automated performance check requires more than 58 draws/s and at least 1030 steps over its six-second window.

## 中文复核说明

先运行上方命令。独立引擎、物理与画室测试可在本地复现，子路径报告记录本地 HTTP 服务的结果。把环境变量 `PAGES_URL` 设为正式画室根地址后，另行核对线上四卷、声音输出、导出、换纸、清空及代码一致性。测试文件写入被忽略的 `test-results/`。录制、性能采样与内容验收分开进行。

表中守恒误差取五种颜料在三个时刻的最大相对偏差。两种精度都含 32 位颜料存储。消融表分别展示纸纹、过滤与边缘输运的影响。实测帧率仅代表上述单机短时负载，显存统计未计浏览器和驱动开销。第四卷取形依据与笔路演绎见[图版说明](lanting.md)。
