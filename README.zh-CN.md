[![墨环落印，转入朱砂与纸内毛细流场的分屏特写](docs/showcase/ink.gif)](docs/showcase/cover.png)

# 墨理 · Xuan Paper Ink Lab

**在宣纸上落一笔，拖动分屏线，看清水如何先于墨色渗入纤维。**

**[在线挥毫](https://kekaodeni.github.io/xuan-paper-ink-lab/)** · [English](README.md) · [引擎 API](engine/README.md) · [验证报告](docs/release.md) · [静态封面](docs/showcase/cover.png) · [MIT](LICENSE)

一间浏览器画室，一套可独立使用的 WebGL 2 引擎。四段演示都由真实笔迹轨迹实时驱动，鼠标、触控板和压感笔可以随时接管。引擎从弯曲纤维开始造纸，再分别输运水与颜料。无需扫描纸纹、高斯模糊晕染、构建步骤或运行时第三方包。

## 打开画室

使用 Node.js 20+，在仓库根目录运行 `npm start`，打开[本机画室](http://127.0.0.1:4179/)。无需安装依赖。也可以在项目根目录启动静态 HTTP 服务，访问 `/studio/`。浏览器需支持 WebGL 2、浮点渲染目标和四路绘制缓冲。

[破墨](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=1) · [劲竹](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=2) · [落印](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=3) · [永字](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=4) · [空白画纸](https://kekaodeni.github.io/xuan-paper-ink-lab/?demo=0)

![破墨远岫画室全景](docs/showcase/studio.png)

拖动挥毫，按住 **Shift** 蘸清水，滚轮缩放，按住**空格**拖动画面。可为笔尖另选一色，或切换为真实耗墨。扬声器与音符分别控制笔纸声和留白雅乐，默认都关闭。换纸将清空画面，可先导出 2048² PNG。分享链接只保存实验设置，不包含手绘笔迹。

## 一滴墨，二十五种结果

每格初始半径均为 30 格，水量与墨量相同。按列换纸，按行换色。固定种子 1701，模拟 8 秒。

![五纸与五墨同剂量对比](docs/showcase/matrix.png)

生宣上水墨向外渗开，熟宣保留紧凑的轮廓，麻皮纸沿局部纤维方向拉丝。金箔阻挡润湿。下方三幅图取自同一滴朱砂在第 1 秒的状态。

![洒金宣朱砂的八倍显微图，依次为光学、纤维与速度](docs/showcase/microscope.png)

## 看进笔触内部

按 **1–5** 依次切换成画、纤维显微镜、流场、三层分布、水墨分离。在 **Physics Lab** 中拖动分屏线、放大至 8× 或调节底层参数。

![Physics Lab 分屏显示湿润边缘与速度箭头](docs/showcase/lab.png)

| GPU 通道 | 计算内容 |
|---|---|
| 造纸 | 在 2048² 上光栅化 20,900～39,000 根弯曲纤维，2×2 均值下采样到物理网格 |
| 笔纸接触 | 24 束弹性笔毫连续扫掠，提按、倾角、速度、余液与纤维脊高共同调制落墨 |
| 表面液膜 | 沿相邻格交换水墨，按施胶度渗入并蒸发 |
| 纸内渗流 | D2Q9 分布迁移与碰撞，加入局部反弹和毛细力 |
| 颜料输运 | 分别过滤五种悬浮颜料，固着质量以 FP32 累积 |
| 成画 | 以有限层 Kubelka–Munk 反射模型按沉积顺序叠合干墨层、流动层与液膜，计算湿光和微起伏 |

物理网格为 1024²，每 1/60 秒默认执行三个子步，每次显示只需合成一次。放大仅改变观察范围，不增加物理网格分辨率。模型采用相对单位和实验参数，未经实物定量标定，与原论文的具体实现有差异。

## 只用引擎

复制整个 [engine/](engine/) 目录，保留着色器与许可证。将下列 HTML 放在该目录旁，通过 HTTP 打开。左侧为成画，右侧为毛细流速。

```html
<canvas width="1024" height="1024"></canvas>
<script type="module">
import { createInkEngine } from './engine/index.mjs'
const ink = await createInkEngine(document.querySelector('canvas'), {
  paper: 'gold-flecked', pigment: 'cinnabar'
})
ink.dropInk(512, 512, 48)
ink.dropWater(554, 500, 24)
let last = performance.now()
function frame(now) {
  ink.step(Math.max(0, Math.min(.05, (now - last) / 1000)))
  ink.render({ view: 2, split: .5, zoom: 5 })
  last = now
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
</script>
```

压感、耗墨、内部状态读取和资源释放详见 [API 与挥毫示例](engine/README.md)。[独立验证](docs/validation/standalone.json)将目录改名后隔离运行，并阻断测试源之外的网络请求。

## 实测性能

以下为 Windows 上 Chrome 159、RTX 3070 Ti Laptop GPU、ANGLE D3D11 的一次约 6 秒测试。无头 Chrome 开启 GPU，并绕过浏览器 GPU 屏蔽列表。视口 1600 × 1000，画布绘制缓冲 776²，以合成鼠标事件连续挥毫，开启纤维分屏与笔纸声，关闭雅乐，初始湿区覆盖 77.53%。帧间隔包含浏览器调度时间。

| 绘制帧数 | 绘制 FPS | P95 | P99 | 超过 20 ms |
|---:|---:|---:|---:|---:|
| 991 | 165.01 | 6.2 ms | 6.3 ms | 0 |

[逐帧记录](docs/validation/studio-load.json) · [回归报告](docs/release.md)。结果受设备、湿区范围、精度与子步数影响，尚无移动设备性能结论。

## 复现

开发测试使用 Node.js 22.12+ 和本机 Chrome。非 Windows 默认安装位置请设置 `CHROME_PATH`。Puppeteer 仅用于开发。两条素材导出命令需要 GPU，动图编码另需 FFmpeg。发布审计支持 Git 仓库和解压后的源码目录。

```sh
npm ci
npm run test:all
npm run test:pages
npm run audit:release
npm run showcase
npm run showcase -- --motion
```

完整测试覆盖独立引擎、文档示例、守恒与消融、笔势、离纸、抖动、布局、音效和帧时间。运行产物写入 `test-results/`。安装开发依赖与 Chrome 后，测试无需连接外网。

## 依据与许可

- Chu & Tai · [Real-Time Painting with an Expressive Virtual Chinese Brush](https://doi.org/10.1109/MCG.2004.37) · IEEE CG&A, 2004
- Chu & Tai · [MoXi: Real-Time Ink Dispersion in Absorbent Paper](https://isgwww.cs.uni-magdeburg.de/~stefans/npr/entry-Chu-2005-MRT.html) · SIGGRAPH, 2005
- Curtis et al. · [Computer-Generated Watercolor](https://www.eecs.umich.edu/courses/eecs498-2/papers/curtis97.pdf) · SIGGRAPH, 1997

[水场方程](docs/physics.md) · [水墨与光学](docs/ink.md) · [笔锋力学](docs/brush.md)。引擎与交互实验室分离的项目结构参考 [cloud-lab](https://github.com/lovisdotio/cloud-lab)，水墨模型独立实现。

[MIT](LICENSE) © 2026 Xuan Paper Ink Lab contributors.
