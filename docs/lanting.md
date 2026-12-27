# 天朗氣清 · The fourth scroll

[Play the score](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=4) · [Brush contact](brush.md) · [中文说明](#图版与复演)

## Source and attribution

The four characters come from a single vertical line of the **Shenlong copy of Wang Xizhi’s *Lanting Xu*** (王羲之《兰亭序》神龙本). The [Palace Museum, Beijing](https://www.dpm.org.cn/collection/handwriting/228279.html) holds this ink-on-paper scroll. Its attribution to the Tang copyist **Feng Chengsu** (冯承素) is traditional and has been debated. The reference preserves a copy of Wang’s writing.

The only image used for the lettering was [Wikimedia Commons, File:LantingXu.jpg](https://commons.wikimedia.org/wiki/File:LantingXu.jpg). The file page credits the Linyi municipal website and records an upload by A-cai on 4 February 2006. Commons identifies this faithful reproduction of a two-dimensional public-domain work as **PD-Art (PD-old-100-expired)**. See the [Commons reuse note](https://commons.wikimedia.org/wiki/Commons:Reuse_of_PD-Art_photographs) for differences between jurisdictions. The [MIT license](../LICENSE) covers the project code. It does not change the status of the original work or its reproduction.

| Source detail | Value |
|---|---|
| [Original JPEG](https://upload.wikimedia.org/wikipedia/commons/f/f1/LantingXu.jpg) | 4513 × 1480 pixels |
| SHA-256 of that JPEG | `b2cb481ea097d5fc8188389f787eb9b45369d8ad0489e02b17a80d9697a2eb54` |
| Source line | After 是日也 and before 惠風和暢 |
| Crop from the upper left | x ∈ [2810, 2960), y ∈ [345, 845), yielding 150 × 500 pixels |

## Reading the ink

The table uses rows relative to the top of that crop. The last row of each interval is excluded. The scan runs from top to bottom. The new horizontal composition reads from right to left.

| Character | Rows | Measured points | Gesture knots | Brush contacts | Entry (s) |
|---|---|---:|---:|---:|---:|
| 天 | [10, 122) | 161 | 29 | 4 | 0.160 |
| 朗 | [122, 232) | 319 | 64 | 10 | 2.364 |
| 氣 | [232, 366) | 320 | 69 | 10 | 6.346 |
| 清 | [366, 500) | 319 | 64 | 10 | 10.164 |

1. **Measure.** Endpoints, turns and branches at crossings were marked by hand on the source line. Offline cross-sections normal to each proposed path located the uninterrupted span of ink. Centre estimates were constrained at junctions. Width estimates used a distance field on a sixfold interpolated grid with a red-channel ink boundary near 104/255. Unobscured stretches guided the estimate through overlaps. The [measurements](../studio/lanting.mjs) preserve 1,119 samples.
2. **Phrase.** The [gesture score](../studio/phrasing.mjs) selects 226 knots by sample index, with intended contact widths and local offsets. Curves follow the direction of writing, opening small counters and tapering tips. Several written forms can share a continuous contact. A crossing alone cannot determine which line came first.
3. **Perform.** The [playback code](../studio/shanju.mjs) scales and places each character, resamples by distance and derives pressure, tilt and elapsed time from width, heading and curvature. Each character starts with a fresh finite supply of oil soot on half-sized paper. The 34 contacts end before the two cinnabar impressions. The score lasts about 15 seconds. Drying continues on the simulation clock.
4. **Seal.** The project’s [seal designs](../studio/seals.mjs) combine a red-letter 山月 at the upper right with a white-letter 墨 at the lower left. They are original additions to the horizontal composition.

The image provided evidence of shape and width. Stroke order, pressure, tilt, timing and fluid load are interpretive choices. At 8× the viewer sees the simulated paper and pigment. The source image, fonts and texture files are never loaded to draw the lettering. The studio submits ordinary brush samples to the same engine used for freehand input.

## 图版与复演

第四卷「天朗氣清」取形自北京[故宫博物院藏《冯承素行书摹兰亭序卷》](https://www.dpm.org.cn/collection/handwriting/228279.html)，即传唐冯承素摹王羲之《兰亭序》神龙本。摹者归属尚有争议。唯一取形图版为 Wikimedia Commons 的 [File:LantingXu.jpg](https://commons.wikimedia.org/wiki/File:LantingXu.jpg)，标注为公有领域二维作品的忠实再现 **PD-Art**。原图尺寸、摘要和取样窗口见上表。

四字在原帖同一竖行，上承「是日也」，下接「惠風和暢」。离线辨读笔路、测量墨迹宽窄后，将四字按从右向左的次序重新布置在 7:4 横幅上。笔顺、提按、倾角、蘸墨和疾徐均为据墨迹作出的演绎。右上「山月」朱文印、左下「墨」白文印为本项目另刻。

播放时仅传入笔路与用墨参数，逐笔驱动真实的纸面模拟。画字无需加载原帖图像、外部字体或贴图。8× 显微镜放大的是引擎实时生成的纸纹与墨迹，原帖本身的细节仍以数字图版的分辨率为限。
