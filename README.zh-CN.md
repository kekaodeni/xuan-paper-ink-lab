[![墨理 · Xuan Paper Ink Lab 2.0](docs/showcase/cover.png)](https://kekaodeni.github.io/xuan-paper-ink-lab/)

# 墨理 · Xuan Paper Ink Lab

**[进入画室](https://kekaodeni.github.io/xuan-paper-ink-lab/)** · [English](README.md) · [有声实录与下载](https://github.com/kekaodeni/xuan-paper-ink-lab/releases/tag/v2.0.0) · [引擎接口](engine/README.md)

落一笔湿墨，看水先行，墨粒留在纤维之间。把分屏线拖到墨边，便能看见渗流和固着的分界。自由挥毫与四卷实演共用一套 WebGL 2 引擎。

[![四卷实录 · 加速节选](docs/showcase/ink.gif)](https://github.com/kekaodeni/xuan-paper-ink-lab/releases/tag/v2.0.0)

## 一笔入画，四卷入纸

点击卷名观看逐笔实演，点击图片查看 3584 × 2048 成画。随时在纸上按下即可接管。笔纸声与「留白雅乐」默认关闭，可分别开启，两路声音均由画室实时合成。

| [破墨](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=1) | [劲竹](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=2) |
| :--- | :--- |
| [![破墨](docs/showcase/hills.webp)](docs/showcase/hills.webp) | [![劲竹](docs/showcase/grove.webp)](docs/showcase/grove.webp) |
| 生宣上以水破墨，山岚里留一叶孤舟。 | 借麻皮纸的长纤维，在竹竿上带出飞白。 |
| **[金笺春信](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=3)** | **[天朗氣清](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=4)** |
| [![金笺春信](docs/showcase/spring.webp)](docs/showcase/spring.webp) | [![天朗氣清](docs/showcase/shanju.webp)](docs/showcase/shanju.webp) |
| 一枝红梅，两只小雀，洒金处见墨液绕行。 | 半生熟宣上行书四字，以朱文「山月」引首，白文「墨」压角。 |

**第四卷溯源**　「天朗氣清」取自故宫博物院藏、传唐冯承素摹王羲之《兰亭序》神龙本中连续四字。离线参照 [Wikimedia Commons 公有领域高清图版 File:LantingXu.jpg](https://commons.wikimedia.org/wiki/File:LantingXu.jpg)（PD-Art）。提按、倾角、疾徐为演绎重构。画室运行时不加载外部字体、贴图或原帖图像。[图版与复演说明](docs/lanting.md)

## 从画室到显微镜

![生宣宽幅画室](docs/showcase/studio.png)

从[空白画纸](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=0)起笔，先试画室默认的 46% 含水，再调湿重画。趁墨未干按住 Shift 以清水破墨，吹干后换色交叠。可用鼠标、触控板或压感笔。

打开 [Physics Lab](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=0&view=2&paper=gold-flecked&pigment=cinnabar&zoom=8&split=0.5)，点击「滴墨」。按 1–5 依次查看成画、纤维、毛细流场、三层分布与水墨分离。8× 显微镜按有限孔径采样同一张纸。

![洒金宣与朱砂分屏](docs/showcase/lab.png)

| 同一滴墨 · 五纸 × 五墨 | 朱砂 · 8× 成画与纤维 |
| :--- | :--- |
| [![5 × 5](docs/showcase/matrix.png)](docs/showcase/matrix.png) | [![8×](docs/showcase/microscope.png)](docs/showcase/microscope.png) |

## 本地运行

建议 Node.js 22.12 以上版本，浏览器需支持 WebGL 2 与 `EXT_color_buffer_float`。通过 HTTP 提供文件即可运行画室，无需构建或安装运行时依赖。

```sh
npm start
# http://127.0.0.1:4179/
```

### 单独接入引擎

将 [engine/](engine/) 连同着色器与许可放在这份 HTML 旁。引擎默认 1024²，传入 `gridWidth` 即可使用宽幅。[接口、坐标与资源释放](engine/README.md)

```html
<canvas width="1792" height="1024"></canvas>
<script type="module">
import { createInkEngine } from './engine/index.mjs'
const ink = await createInkEngine(document.querySelector('canvas'), {
  gridWidth: 1792, paper: 'gold-flecked', pigment: 'cinnabar'
})
ink.dropInk(896, 512, 48)
ink.dropWater(938, 500, 24)
function frame() {
  ink.step()
  ink.render({ view: 2, split: .5, zoom: 5 })
  if (!ink.settled) requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
</script>
```

## 一笔之内

| 阶段 | GPU 上的工作 |
| --- | --- |
| [造纸](docs/physics.md) | 弯曲的皮料、草浆与微细短纤维形成纸面，结合施胶度，将 3584 × 2048 细节汇入 1792 × 1024 物理网格。|
| [触纸](docs/brush.md) | 依据提按、倾角和纸面起伏，沿毛束扫掠轨迹转移水和颜料。|
| [输运](docs/ink.md) | 液膜向 D2Q9 毛细层供水，纤维过滤颜料，水分蒸发后墨粒固着。|
| 成画 | 以 Kubelka–Munk 模型依序叠合干湿色层，计算纸面起伏与湿光。每显示帧合成一次所选视图。|

### 单机实测

Windows，Chrome 159，RTX 3070 Ti Laptop，ANGLE D3D11。窗口 1600 × 1000，画布 1050 × 600，物理网格 1792 × 1024，开启分屏与笔纸声。起始湿润面积 77.8%，连续注入指针轨迹 6.01 秒。

| 指标 | 结果 |
| --- | ---: |
| 每秒绘制帧数 | 164.5 |
| 帧间隔 p95 / p99 | 6.2 / 6.4 ms |
| 纹理存储估算 / 初始化峰值 | 770.5 / 826.5 MiB |

该短时采样受屏幕刷新率限制，未同时录制或导出 PNG。显存紧张时可切换[方幅画室](https://kekaodeni.github.io/xuan-paper-ink-lab/?format=square&demo=0)。[复现条件、边界与数值数据](docs/release.md)

```sh
npm ci
npm run test:all
npm run test:pages
npm run audit:release
```

测试使用 Chrome 和 Puppeteer Core。非 Windows 默认安装路径需设置 `CHROME_PATH` 指向浏览器可执行文件。性能断言依赖设备。

[MIT 许可](LICENSE) · [分享卡](docs/showcase/social.png) · [模型与参考文献](docs/physics.md)
