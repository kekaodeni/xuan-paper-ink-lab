# Validation · 验证报告

**[Live studio · 在线画室](https://kekaodeni.github.io/xuan-paper-ink-lab/)**

[破墨](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=1) · [劲竹](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=2) · [落印](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=3) · [永字](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=4) · [空白画纸](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=0)

Run locally with `npm start` and open [localhost](http://127.0.0.1:4179/).

[Engine isolation](validation/standalone.json) · [Numerical and interaction checks](validation/summary.json) · [Frame intervals](validation/studio-load.json)

The suite ran on Windows with Node 24.19.0, Chrome 159.0.8154.110 and an RTX 3070 Ti Laptop GPU via ANGLE D3D11. Headless Chrome used GPU acceleration with the browser blocklist bypassed. This is one desktop measurement. Test other browsers, GPUs and display densities separately.

## Reproduce

Install Chrome and Node 22.12 or later. Set `CHROME_PATH` if Chrome is outside the default Windows location. Run from the project root.

```sh
npm ci
npm run test:all
npm run test:pages
npm run audit:release
```

The full suite exited with status 0. Tests use temporary loopback servers. Keep `STUDIO_URL` unset to exercise the bundled studio. Fresh diagnostics and screenshots go to `test-results/`. The linked JSON files record the measured run. No Git checkout is required.

| Check | Observation |
|---|---|
| Standalone import | Served the engine at /ink/ with no studio access. Loaded 9 ES modules and 16 shaders. FP16 and FP32 each drew ink, water and a stroke, advanced 36 steps, rendered all five views and restored blank paper with no GL errors |
| Documentation | The two quick starts match. Both the split-view example and the engine stroke example rendered in Chrome |
| Water | Four 600-step runs. Zero fault pixels and a maximum sampled relative drift of 6.58 × 10⁻⁷ |
| Transport | Tested edge evaporation, filtering, uniform paper and rotated fibres. The hemp spread ratio changed from 1.56 to 0.62 under rotation. Fixed pigment loss on rewetting was zero |
| Brush | 600 frames. Peak sampled relative pigment error was 1.23 × 10⁻⁷ in mixed precision and 1.80 × 10⁻⁷ in FP32 |
| Mouse | The corresponding errors were 6.48 × 10⁻⁹ and 3.82 × 10⁻⁹. All 14 release cases preserved the visible footprint. Jitter, pauses, corners and 150–200 ms wrist sweeps passed |
| Studio | Checked panel layout at 430, 600 and 1440 px, ten header widths, eight sound toggle transitions, friction envelopes, takeover, sharing and 2048² PNG export. No captured page errors |
| Load | 991 draws and 1083 physical iterations in 6005.6 ms. 165.01 draws/s, P95 6.2 ms, P99 6.3 ms, maximum 6.6 ms |

The [load test](../tests/studio-load.mjs) uses a 1600 × 1000 viewport and 776² backing buffer, a 1024² simulation, three substeps, 77.53% initial wet coverage, synthetic mouse strokes, a fibre split at 47%, paper friction on and music off. The timing includes browser scheduling.

## Dry overpainting · 干墨叠色

Run `npm run test:layers` for the [pixel regression](../tests/dry-layers.mjs) alone. The [results](validation/dry-layers.json) cover oil soot → cinnabar, the reverse order, oil soot → cinnabar → oil soot and indigo → ochre → pine soot. The engine dries each layer before the next application. Each group is checked against its original crop after the other groups are drawn.

At each of 22 checkpoints per precision, compare a 775 × 224 colour crop and a 192 × 192 detail at 8×. Across short and long strokes, release, a drop, flow and switching views, no RGB pixel changed. Opposite two-colour orders kept distinct centre values of (167, 56, 40) and (13, 11, 10) on this device. The test compares within a run, allowing device-specific shading.

在两种精度下，远处短笔和长笔从按下到抬起、滴墨、继续渗流及切换视图后，未触碰的干墨区域均保持原色。已干层的光学归档使用固定大小的 FP32 缓冲，显存用量比原先增加 72 MiB。详见[叠色方程](ink.md)。

## GitHub Pages

[Browser report](validation/pages.json) · [Test](../tests/pages.mjs)

The Pages check opened all four scores to completion, observed nonzero Web Audio output, changed the split from 55% to 54% and reopened the shared settings at 8×. All 16 shader assets loaded. No failed requests, HTTP errors or JavaScript errors were recorded. Audio was measured inside the browser, before device output. The frame timings above come from the local load test.

By default, `npm run test:pages` serves a local project subpath. To check the live deployment, set `PAGES_URL` to `https://kekaodeni.github.io/xuan-paper-ink-lab/` before running it.

## 素材与复测

在根目录运行 `npm run showcase` 重绘[封面](showcase/cover.png)、[画室](showcase/studio.png)、[矩阵](showcase/matrix.png)、[显微图](showcase/microscope.png)和[分屏](showcase/lab.png)。运行 `npm run showcase -- --motion` 以 FFmpeg 编码[十秒动图](showcase/ink.gif)。这两条命令会覆盖对应的宣传文件。

动图前六秒取自洒金墨环与落印轨迹，后四秒切换到独立朱砂滴墨的流场和纤维视图。模拟按固定时钟推进，动图以 20 FPS 编码，与上表中的实时绘制帧率分开计量。笔迹与纸张来自引擎，标题和分屏线由 Canvas 2D 排版。

测试使用数值输入夹具。笔心厚度、边界形态和运动连续性使用客观阈值判定，不能替代对实际手写体验的评价。
