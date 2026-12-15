<div align="center">

# 雨夜便利店街角

### あまやどりマート · AMAYADORI MART

**一个可以 360° 旋转、缩放、平移的三渲二雨夜街角微缩场景**

[**▶ 点开就能看**](https://yyds25273.github.io/amayadori-mart/) · [手机竖屏截图](screenshots/06-mobile.jpg) · [本地构建](#本地运行与重新构建)

[![License: MIT](https://img.shields.io/badge/License-MIT-0e6a64?style=flat-square)](LICENSE)
![Three.js](https://img.shields.io/badge/Three.js-r187-1c3d3a?style=flat-square)
![Single file](https://img.shields.io/badge/index.html-single%20file%20%C2%B7%201.0%20MB-0e6a64?style=flat-square)
![No network](https://img.shields.io/badge/external%20requests-0-f08a3c?style=flat-square)

[![雨夜便利店街角全景](screenshots/01-full-view.jpg)](https://yyds25273.github.io/amayadori-mart/)

</div>

> 雨の日も、あたたかい。 —— 下雨天，也要暖暖的。

---

## 这是什么

凌晨的雨还没停。街角那家 24 小时便利店还亮着灯，屋檐在滴水，水洼里泡着霓虹，斑马线反着光；自动门隔一会儿就自己打开，暖黄色的光洒到湿人行道上。

这是一个用 **Three.js** 从零建模、程序化贴图、自定义 shader 做出来的 **可交互 3D 微缩场景**：整个画面就是一座放在深色黄铜包边底座上的小街角，没有任何按钮和面板，拖一下就能转着看。

- 🏪 **完整的一间店**：橱窗里货架、冷柜、便当、饭团、杂志、收银台、关东煮、咖啡机、吊牌和灯箱都摆得满满当当，暖光透过大玻璃透出来。
- 🌧️ **会下雨的街角**：持续雨丝、雨棚滴水、水洼涟漪、玻璃雨痕、湿路面倒影、霓虹闪烁、自动门开合、红绿灯变色——都是活的。
- 📱 **手机也能玩**：竖屏自动取景、单指旋转、双指缩放 / 平移、轻点两下复位；在微信里点开链接就能看（看不到时右上角「在浏览器中打开」也行）。
- 📦 **单文件、零依赖**：构建产物 `index.html` 把 Three.js、所有几何和贴图都内联进来了，约 1 MB，不联网也能打开。

## 截图

| 正面近景 | 侧前方 |
| --- | --- |
| ![正面近景](screenshots/02-storefront.jpg) | ![侧前方](screenshots/03-front-left.jpg) |
| **后巷** | **右侧** |
| ![后巷](screenshots/04-back-alley.jpg) | ![右侧](screenshots/05-right-side.jpg) |

<p align="center"><img src="screenshots/06-mobile.jpg" width="300" alt="手机竖屏"></p>

## 怎么玩

| 操作 | 电脑 | 手机 / 触屏 |
| --- | --- | --- |
| 旋转 | 左键拖拽 | 单指拖动 |
| 缩放 | 滚轮 | 双指捏合 |
| 平移 | 右键拖拽 | 双指拖动 |
| 回到默认机位 | 双击画面 | 轻点两下画面 |

- 平移范围被限制在底座附近，怎么转都不会把模型弄丢。
- 手机上第一次打开，底部会浮出一条手势提示，约 4.6 秒后自己淡出。
- 没有其他常驻 UI：画面里只有模型和雨（开场有一页很短的加载遮罩）。

## 场景里有什么

**便利店（视觉中心）**

- 正面大灯箱招牌「あまやどりマート / AMAYADORI MART / OPEN 24 HOURS / 年中無休 / 雨の日も、あたたかい。」；右侧墙竖招牌「24 HOURS / OPEN / 年中無休」；门楣「雨の日ポイント2倍」海报、町名牌、摄像头、落水管。
- 绿白条纹雨棚、檐口文字围板、雨棚下的暖光灯带与地面光斑；门口 WELCOME 地垫、自动门（玻璃 + 贴纸 + 感应器与红绿指示灯）。
- 屋顶：两台空调外机、排气管、检修口、配电箱；右墙：自动贩卖机（あまやどり飲料）、分类回收桶；后墙：后门、暖壁灯、空调外机、纸箱、周转筐、垃圾袋、拖把桶。

**店内（透玻璃可见）**

- 4 门冷饮柜、开放式便当 / 饭团冷柜、中岛货架 A/B（零食、杯面、面包、糖果等，商品由程序化贴图 + 实例化摆满）。
- 收银台 + 收银机、热食柜、关东煮（带蒸汽）、咖啡机、员工门、储物柜、菜单灯箱、挂钟、杂志架、卧式雪糕冰柜、海报与窗贴。
- 吊牌（おむすび / お菓子 / かわいい日用品 / 新入荷 / アイス等）、地板导视、天花灯管与暖色灯带。

**街角与街边**

- 双方向斑马线（带反光）、停止线、车道虚线、导盲砖、井盖、排水篦子、路缘石、两个停车位（1 / 2 号、挡车器、轮胎印）。
- 自动贩卖机、回收桶、邮筒、伞架（透明伞 + 红伞）、立式「おにぎり / コーヒー」旗、町内公告栏、两辆自行车、路锥、人行道护栏、带变压器与横担的电线杆 + 电线、路灯、远处的交通信号灯。
- 后巷：邻楼霓虹灯牌「スナック 雨音」、亮灯的窗、屋顶水箱、A 字灯箱、纸箱与周转筐；底座黄铜包边 + 铭牌「雨夜の街角 / AMAYADORI MART / RAINY NIGHT CORNER · DIORAMA 1:64」。

**会动的**

- 持续降雨（远、中、近三层雨丝，带风斜与软边）；雨棚檐口滴水 + 地面溅点。
- 水洼涟漪与柔和的霓虹 / 路灯 / 贩卖机倒影；湿路面反光条与光池。
- 玻璃上的雨痕与水珠（招牌、橱窗、门扇）。
- 大招牌灯箱轻微闪烁 + 呼吸；竖招、灯箱、霓虹的微呼吸。
- 自动门约 13.5 秒一轮：开 → 停 → 关（开门时门头灯变绿、门内暖光溢出）。
- 远处红绿灯约 14 秒一轮：绿 → 黄 → 红，颜色同步映在湿路面上。
- 关东煮的蒸汽、檐下光锥里的雨雾、薄雾漂移。

## 技术实现

- **Three.js r187**（`WebGLRenderer`，`ACESFilmicToneMapping`，指数雾 + 自定义雾色；默认相机 FOV 35°，`OrbitControls` 带阻尼）。
- **三渲二**：`MeshToonMaterial` + Canvas 程序化渐变贴图；建筑 / 道具主要靠「反面外扩壳体」描边（而不是后期描边）；自发光材质 + `AdditiveBlending` 光晕 sprite + 地面光池。
- **几何全部代码生成**：`src/` 里按模块拆了 layout / core / ground / store / interior / street / fx / main；没有加载任何外部模型（glTF/OBJ）或图片，贴图全是运行时 `CanvasTexture`（招牌、海报、商品包装、地砖、沥青、井盖、铭牌……）。
- **自定义 shader**：雨丝（相机距离衰减、风斜）、溅点、水洼（椭圆 mask + 多层涟漪 + 反射色）、玻璃雨痕 / 水珠、光锥 / 雾。
- **交互适配**：桌面用鼠标；手机（粗指针 / 触屏且短边 < 900）自动降像素比到 1.5、关闭 zoomToCursor、透视适配竖屏并拉远；帧率过低时再降到 1× 并重设尺寸；支持双指缩放 / 平移、轻点两下复位。
- **无构建期外部资源**：`esbuild` 把 `src/main.js` 打成 IIFE，内联进 `template.html` 的占位符 → 得到单文件 `index.html`。
- 桌面端 1600×1000 实测约 50–60 fps；iPhone 15 设备模拟（393×852 @1.5x）约 80 fps。真机表现取决于 GPU 与微信内置浏览器。

## 本地运行与重新构建

**只想打开看**：直接双击 `index.html`（Chrome / Edge / Safari 都可以，离线也行）。

**想改代码再构建**：

```bash
# Node.js 18+
npm install        # 安装 three + esbuild
npm run build      # 压缩版 → index.html（约 1 MB）
npm run build:dev  # 不压缩 → index.html（约 2.1 MB，方便调试）
npm run serve      # 可选：http://localhost:8080
```

**调试参数**（拼在地址后面）：

- `?still=8.6`：把动画定格在第 8.6 秒（截图用；不传则实时播放）
- `?cam=2.9,2.0,8.6`：指定相机位置（传给 `camera.position`，看向默认 target）

也可以在控制台里摸 `window.__app`（`{THREE, scene, camera, renderer, controls, ...}`）。

## 目录结构

```text
amayadori-mart/
├─ index.html              # 构建产物：单文件、自包含、可直接打开（GitHub Pages 入口）
├─ template.html           # HTML 外壳：meta / 加载页 / 手势提示 / 暗角 / 内联占位符
├─ build.mjs               # esbuild 打包 + 内联 → index.html
├─ package.json            # npm scripts 与依赖（three, esbuild）
├─ screenshots/            # 5 张 1600×1000 预览 + 手机竖屏 + og-cover.jpg（社交分享封面）+ qr-share.png（分享二维码）
├─ apple-touch-icon.png    # 添加到主屏幕的图标
├─ src/
│  ├─ layout.js            # 全局坐标 / 尺寸 / 配色表（L、C）
│  ├─ core.js              # toon 材质、描边几何、glow、光池、canvas 贴图、文字等工具
│  ├─ ground.js            # 底座、道路、人行道、标线、井盖、盲道、铭牌
│  ├─ store.js             # 店壳：外墙、橱窗、自动门、雨棚、招牌、屋顶、后门
│  ├─ interior.js          # 室内：货架、冷柜、便当、收银、关东煮、灯箱、海报……
│  ├─ street.js            # 街景：贩卖机、自行车、伞架、公告栏、电线杆、信号灯、后巷……
│  ├─ fx.js                # 雨、溅点、水洼、玻璃雨痕、倒影、雾、灯光动画
│  └─ main.js              # 渲染器、相机、OrbitControls、响应式适配、手势、调试参数
├─ LICENSE                 # MIT
└─ .nojekyll               # 告诉 GitHub Pages 不要用 Jekyll 处理
```

## 浏览器与兼容

- 需要 **WebGL2**（近几年的 Chrome / Edge / Firefox / Safari 都支持）；不支持时页面会显示一行提示并建议换浏览器。
- **微信内置浏览器**：直接打开 GitHub Pages 链接即可。若遇到个别机型 WebView 限制，点右上角 `···` →「在浏览器打开」。
- 手机上如果觉得画面偏小，直接双指放大；想要回到最初构图，轻点两下。
- GitHub Pages 在国内的访问速度有时不稳定；如果打不开，可以试镜像链接：`https://cdn.jsdelivr.net/gh/YYDS25273/amayadori-mart@main/index.html`（jsDelivr 对 `.html` 的渲染不保证，能下到源码文件但不一定当网页跑）。

## 分享给朋友

在线地址：**https://yyds25273.github.io/amayadori-mart/** —— 直接发到微信里，点开就能看。也可以保存下面这张二维码卡片让对方扫：

<p align="center"><img src="screenshots/qr-share.png" width="260" alt="在线地址二维码"></p>

## 许可

代码以 [MIT License](LICENSE) 开源；内联的 three.js 同为 MIT（© 2010–2025 Three.js Authors）。

场景、店名（あまやどりマート / AMAYADORI MART）、文案与贴图均为原创架空内容，如有雷同纯属巧合。

<div align="center">

**雨の日も、あたたかい。** 🌂

</div>
