# lanshu-html-ppt-templates 演示效果分析与移植评估报告

> 文档状态：现行有效（基于 lanshu-html-ppt-templates 全量 30 套模板静态盘点 + siyuan-live-slides 当前工作区源码逐项核验）  
> 分析基准：`D:\MyCodingProjects\lanshu-html-ppt-templates`（30 套模板 / 338 页 / 放映工具包 v3）× `siyuan-live-slides`（116 测试套件基线，`feature-flags.ts` 现行工作区状态）  
> 关联文档：《演示效果增强P0批次实施方案.md》《灵活演示动效与微动画系统设计方案.md》《思源笔记即现演示插件能力差距分析与演进规划.md》

---

## 1. 执行摘要 (Executive Summary)

lanshu-html-ppt-templates 是一套**纯 HTML + CSS + 原生 JS、零依赖零构建**的静态演示模板库（30 套模板、338 页，每套为内嵌 WOFF2 中文字体的自包含单文件）。其核心价值不在单点效果，而在三件"工程化资产"：

1. **统一动画协议**：一行 CSS 驱动的 `.a` 类 + CSS 变量动画编排体系（`--a/--d/--ad/--ae`），与本插件现有 `custom-slides-motion` + `--motion-duration/--motion-delay` 体系高度同构，**交错入场（stagger）可直接映射移植**；
2. **完整动效词表**：14 个基础 keyframes（本项目仅覆盖 7 个入场）、8+ 种页面转场（本项目仅 5 种且 standalone 缺失）、Ken Burns / 水墨 / Motion Path / steps() 像素等专属动效词表；
3. **成体系的视觉语言**：30 套完整主题（瑞士国际主义、暗色玻璃拟态、黑金、水墨、黑板、蓝图等），每套即一组 CSS 变量色板 + 装饰类，与本项目主题系统（`standalone-template-styles.ts`）的扩展方式完全对口。

**核心结论**：lanshu 资产与本项目的三个扩展点天然对应——**动画 → motion 体系、页面结构 → layout 体系、视觉语言 → theme 体系**。建议按三批次落地，P0 首批 5 项（交错入场 stagger、入场预设 +5、转场预设 +5、statement 版式落地、chapter 章节页）均为低成本高收益，可在不动架构的前提下显著增强演示效果；无限画布、生成艺术等重 JS 特效不建议移植。

---

## 2. lanshu-html-ppt-templates 效果资产全景盘点

### 2.1 项目概况与技术形态

| 维度 | 现状 |
| --- | --- |
| 技术栈 | 纯 HTML + CSS + 原生 JavaScript，无框架、无依赖、无构建产物 |
| 组织方式 | 每套模板一个自包含单文件 HTML（664KB–2.5MB，主体为 Base64 内嵌 WOFF2 中文字体，`unicode-range` 子集化），浏览器直开即放映 |
| 页面结构 | `<main class="stage">` 容器 + N 个 `<section class="slide">` + `script#deck-notes` 逐页讲稿 JSON + 注入的放映工具包 |
| 引擎世代 | **经典引擎 DECK ENGINE v1**（约 60 行 JS，24 套共用）+ 8 个实验引擎模板（10/11/12/13/16/17/19/20）各自独立架构 |
| 画布模型 | `.stage` 固定 1920×1080，`translate(-50%,-50%) scale(var(--s))` 等比适配，页面内元素以**绝对定位为主 + Grid/Flex 混合** |

### 2.2 统一动画协议（最核心的可移植资产）

经典引擎以**一行 CSS** 完成全部入场编排（`01-swiss.html` 106–120 行，24 套模板同构）：

```css
.slide.active .a {
  animation: var(--a, rise) var(--ad, 1s) var(--ae, cubic-bezier(.16,1,.3,1)) var(--d, 0s) both;
}
```

元素只需加 `class="a"` 并通过内联 CSS 变量声明编排意图：

| 变量 | 语义 | 本项目对应物 |
| --- | --- | --- |
| `--a` | 动画名（rise/drop/wipe…） | `custom-slides-motion` 的 preset 字段 |
| `--d` | **交错延迟**（逐元素递增即 stagger） | `--motion-delay`（目前仅支持手动逐块设置） |
| `--ad` | 时长 | `--motion-duration` |
| `--ae` | 缓动函数 | 内置于预设 keyframes，未开放 |

> 评估：本项目的 motion 体系已具备 `--motion-duration/--motion-delay` 变量通道，**缺的只是"页面级自动递增 `--d`"的编排层**，即 stagger。这是 lanshu 协议中成本最低、收益最直接的移植点。

### 2.3 基础动效库（14 个 keyframes）

| 动画名 | 关键定义 | 效果 | 本项目是否已有 |
| --- | --- | --- | --- |
| `rise` | `opacity:0; translate:0 48px` | 上滑淡入（默认） | ✅ slide-up |
| `drop` | `translate:0 -48px` | 下滑淡入 | ✅ slide-down |
| `left` / `right` | `translate:∓72px 0` | 左/右滑入 | ✅ slide-left/right |
| `fade` | `opacity:0` | 纯淡入 | ✅ fade-in |
| `zoom` | `scale:.9` | 缩放进入 | ✅ zoom-in（bounce 亦有） |
| `blur` | `filter:blur(18px)` | 失焦进入 | ❌ **缺口** |
| `grow-x` / `grow-y` | `scale:0 1` / `scale:1 0`（柱状图配 `transform-origin:bottom`） | 横/纵生长 | ❌ **缺口**（数据图表关键） |
| `wipe` / `wipe-rev` / `wipe-up` / `wipe-down` | `clip-path:inset(...)` | 四向擦除 | ❌ **缺口** |
| `draw` | `stroke-dashoffset:var(--len)` | SVG 线条绘制 | ❌ 缺口（依赖 SVG 元素，降级 P2） |

### 2.4 页面切换过渡

| 过渡 | 实现要点 | 来源 |
| --- | --- | --- |
| 标准淡入切换 | `.slide → .active` 透明度过渡 `var(--t,.7s) cubic-bezier(.4,0,.2,1)`；旧页 `.leaving` 保持 900ms 再移除；`body.dataset.dir` 记录方向 | 经典引擎，24 套共用 |
| 方向感知回弹切换 | `body[data-dir=next] .slide.active{animation:in-r .8s cubic-bezier(.22,1.18,.36,1)}` + 硬阴影侧条 | 04-brutalism |
| 水墨晕染页转场 | `.slide.active{animation:inkwash 1.4s}`，`from{filter:blur(6px) saturate(.4)}` | 08-oriental |
| 电影四转场 | `data-tr="dip/dissolve/cut/flash"`（黑场/溶解/切/闪光），时长 `--tt,1.6s` | 13-cinematic |

### 2.5 模板专属动效（词表摘录）

| 类别 | 代表 keyframes | 技术要点 |
| --- | --- | --- |
| 杂志质感 | `lift`（blur+上移）、`settle`（scale 1.08 收缩）、`ink`（墨晕） | 02-editorial |
| 背景循环动画 | `drift`（22s 极光 blob 漂移，`mix-blend-mode:screen`）、`floor`（透视地网滚动 `rotateX(80deg)`）、`flow`（SVG 导线 dash 流动）、胶片颗粒 | 03-aurora，背景动效三件套 |
| 跑马灯/重击 | `marq`（translate -50% 无缝循环）、`slam`（scale 1.6 砸下） | 04-brutalism |
| 金环描绘 | `seg{from{stroke-dasharray:0 100}}` | 05-luxury |
| 有机变形 | `morph`（26s border-radius blob 四段插值循环）、`bloom`（开花入场） | 09-organic |
| 电影长镜头 | **`kb`（Ken Burns 24s 缓慢推拉）**、`focus`（对焦 blur 16→0）、`rack`（变焦虚化）、`roll`（片尾字幕 46s） | 13-cinematic |
| 可变字体动效 | `chIn`（逐字入场字符级交错 `var(--i)*var(--st)`）、`breathe`（font-weight 200↔900 呼吸）、`stretch`（wdth 25→151） | 15-kinetic，Roboto Flex 驱动 |
| 3D 空间 | `fly`（`translate:0 0 -700px` Z 轴飞入）、`bob`（悬浮）、景深 blur 分层 | 16-spatial，`preserve-3d` + 鼠标视差 |
| 像素游戏手感 | `steps(4)` 步进动画：`coin-spin`、`shake`（受击闪白）、`dmg`（伤害数字上飘） | 25-pixel |
| CSS Motion Path | `drive{from{offset-distance:0%}}` 列车沿 `offset-path` 行驶 | 29-metro |
| 聊天时间轴 | 气泡弹入 `popl/popr`、正在输入 `dot`、**全部入场时间由每行 `--t` 变量推算**，改文案不改 JS | 24-chat |

### 2.6 JS 驱动动效

| 效果 | 实现要点 | 位置 |
| --- | --- | --- |
| 点阵数据变形 | 2000 个点在多套布局坐标间 tween（逐点随机时长 + 噪声抖动），hover 单点查询 | 11-morph |
| 生成艺术引擎 | 9 种算法：粒子聚合 / curl-noise 流场 / Bowyer–Watson Voronoi / **Gray-Scott 反应扩散** / Perlin 等高线 / 分枝生长 / 叶序黄金角 / 山脊线 / 四联屏 | 12-generative |
| 真实地球仪 | 内嵌二进制海岸线数据 `DataView` 解码 + 自写 3D 投影 + 大圆弧线，无 three.js | 20-globe |
| 无限画布镜头飞行 | **van Wijk & Nuij 平滑缩放路径**（cosh/tanh 数学实现"先拉远再推近"）+ 拖拽/捏合自由探索 + 小地图 | 10-masterplan |
| 终端打字机 | 逐字符随机速度打字 + 行式进度条，`→` 跳过动画立即完成 | 17-terminal |
| 数字滚动计数 | `.cnt[data-to]` 交错滚动（22-bento）；数字变动闪色（14-live-model） | 多模板 |
| 缩略图冻结 | `?tk-thumb` 模式劫持 `requestAnimationFrame` 让循环动画呈现终态——解决截图/打印场景的动效终态问题 | toolkit.html |
| 激光笔/画笔批注 | 双 canvas：红色拖尾 240ms 衰减 + 6 色批注按页存储、Ctrl+Z 撤销、不入打印 | toolkit.html |

### 2.7 页面版式资产（经典 10 类 + 风格变体）

| 版式 | 视觉/布局特点 | 移植相关度 |
| --- | --- | --- |
| 封面 cover | 色块分区 + 巨字标题（236px）+ 底部元信息栏 | 本项目已有 cover |
| 目录 agenda | 超大页码 tabular-nums + 行分隔 hover 变色 | 可作 default 页风格增强 |
| **宣言 statement** | 反白背景 + 150px 巨字分行 + 色块装饰 | **本项目类型已占位未实现，P0** |
| **章节过渡 chapter** | 超大章节序号 + 标题 + 饰线（02-editorial `chapter`） | **本项目缺失，P0** |
| **对比 versus** | 左右两栏 + VS 分隔（02-editorial `versus`） | 本项目缺失，P1 |
| 四栏原则 | 4 列 grid + 顶部色条 + 几何图标 | 可由 cols-header 覆盖 |
| 架构分层 arch | 纵向堆叠层块 + 逐层 wipe 入场 | 可作 timeline/列表视觉变体，P1 |
| **数据图表 impact** | 纯 CSS 柱状图（`--v` 变量 + grow-y）+ KPI 卡 | 本项目 fact 仅统计卡，P1 增强 |
| 时间线 roadmap | 4 列 grid + 横线 grow-x 入场 | 本项目已有 timeline |
| 结尾 close | 与封面镜像 + Q&A 巨字 | 本项目已有 cover/end |

### 2.8 主题与样式系统

- **30 套完整视觉语言**：每套 = `:root` CSS 变量色板（如 01-swiss `--paper/--ink/--red/--ui`、05-luxury `--gold/--gold-hi/--gold-lo`、21-academic 五级 `--navy`）+ 少量装饰类（网格线、饰线、纹理）+ 字体栈；
- 风格谱系：瑞士国际主义 / 杂志刊头 / 极光玻璃拟态（`backdrop-filter:blur(20px)`）/ 新粗野主义（4px 硬阴影）/ 黑金奢华（`background-clip:text` 金渐变字）/ 包豪斯 / 咨询 SVG 图表 / 东方水墨（`writing-mode:vertical-rl`）/ 学术（自动章节导航条）/ 便当格 / 黑板 / 报纸（网点纹理）/ 蓝图 / 地铁线路图等；
- 页码等 UI 元素用 `mix-blend-mode:difference` 实现任意背景可读；
- `@media (prefers-reduced-motion:reduce)` 全量关闭动画（无障碍基线）。

### 2.9 放映控制与工具包 v3

- **基础播放**：键盘全键位、点击分区翻页（左 25% 上一页）、滚轮累加器防连发、触摸滑动判定、进度条、深链 `#页码`、`window.deck={go,next,prev,overview}` 引擎 API、打印样式（`@page size:1920px 1080px` + 动画全禁）；
- **总览模式 O**：自动计算列数/缩放的全景网格 + 6 步过渡曲线；
- **工具包**：`L` 激光笔、`D` 画笔批注（6 色、按页保留、Ctrl+Z）、`B/W` 黑白屏、数字键+Enter 跳页、`?` 快捷键面板、`S` 演讲者双 iframe 窗口、`E` 浏览器改稿（contenteditable + 主题色重写 + Ctrl+S 重放落盘）、`M` 手机遥控（`scripts/present.py` 局域网 SSE）。

---

## 3. 本项目能力基线与差距矩阵

### 3.1 三端渲染架构约束（移植成本的决定性因素）

| 渲染端 | 载体 | 说明 |
| --- | --- | --- |
| 预览沙箱 | `public/slides-client/index.html`（9491 行 Vue3 内联应用） | 预览/放映/图片导出源头，能力最全 |
| Standalone 导出 | `src/export/standalone-runtime-sections/`（9 分节拼装） | 原生 JS DOM 构建，**有字节级快照测试**（`tests/standalone-runtime-sections.test.ts`） |
| 静态 HTML | `src/export/slide-layout-renderer.ts` | PDF 导出与演讲者缩略图源，无动画 |

任何新版式需三端同步；新动效按"静态端类名 → standalone CSS/JS → 沙箱 CSS/JS"顺序落位。

### 3.2 能力基线（逐项核验）

- **版式**：`TSlideLayout` 16 项定义（`src/types/slides-protocol.ts` L71-88），其中 `statement` 仅类型占位、无渲染分支；三渲染端均为 if/else 链分发，无注册表；
- **动效**：入场 7（slide-up/fade-in/slide-down/slide-left/slide-right/zoom-in/bounce）+ 强调 3（pulse/float/shimmer）+ 文本 2（countup/typewriter），IAL 为 `custom-slides-motion`（JSON）与 `custom-slides-anim/anim-props`；CSS 变量 `--motion-duration/--motion-delay` 通道已就绪；**交错动画（stagger）未实现**（全库无 stagger 机制，仅可手动逐块设 delay）；
- **v-click**：`v-click-resolver.ts` SSOT + 沙箱内联双轨；消费方仅沙箱与演讲者缩略图，**standalone 未实现步进**；
- **转场**：`TransitionSelector.vue` 5 种（slide-left/right/up、fade、zoom），IAL `custom-slides-transition` / `custom-slides-default-transition`；**仅沙箱实现**（standalone `renderSlide()` 直接 innerHTML 重写，无过渡）；
- **其他动效**：动态蒙版（mask 4 方向，沙箱+standalone 双端）、代码逐行聚光（shiki-lines）、Slidev 指令兼容编译（仅沙箱）；
- **主题**：apple-basic / tech / seriph 三套 × 明暗双态（`custom-slides-color-schema` auto/dark/light + 页面级覆盖）；背景为静态预设 9 种 + 自定义；
- **放映**（沙箱预览页签）：数字键+回车跳页、O 键全景总览、黑/白屏、双屏演讲者（BroadcastChannel 同步）**已具备**（见《思源笔记即现演示插件能力差距分析与演进规划.md》）；standalone 导出含手势/键盘/总览/灯箱，但缺页面转场与 v-click 步进；**激光笔/画笔批注、idle 光标隐藏全端缺失**。

### 3.3 差距矩阵

| 能力域 | lanshu | 本项目现状 | 差距定性 |
| --- | --- | --- | --- |
| 入场动效词表 | 14 种基础 keyframes | 7 种入场预设 | 缺 blur / wipe×4 / grow-x / grow-y / draw |
| 交错编排 | `--d` 变量级 stagger 协议 | 无自动交错，仅手动 delay | **最大动效缺口** |
| 页面转场 | 8+ 种（含黑场/闪光/水墨/方向回弹） | 5 种且仅沙箱 | 词表缺口 + standalone 断层 |
| 版式结构 | 10 类经典 + 章节页/对比页/数据页/分层页 | 16 类型定义但 statement 未实现，缺 chapter/versus | 少量高价值版式缺口 |
| 视觉主题 | 30 套完整视觉语言 | 3 套 | 数量与风格谱系差距大 |
| 背景表现 | 极光漂移/透视地网/胶片颗粒/雪/Ken Burns | 全静态 | 动态背景整体缺口 |
| 放映工具 | 激光笔/画笔/idle 隐藏/打印优化/手机遥控 | 沙箱已有跳页/总览/黑白屏 | 增量集中在批注与细节 |
| 重特效 | 无限画布/生成艺术/地球仪/可变字体 | 无 | 场景窄、与内容流模型冲突，不建议移植 |

---

## 4. 移植可行性评估总表

### 4.1 评估口径

- **成本**：低（纯 CSS / 单点改动）→ 中（三端同步 + 测试基线更新）→ 高（新机制/新依赖）；
- **三端支持**：沙箱 / standalone / 静态（PDF、缩略图）各端能否生效；
- **价值**：对"内容型演示"叙事节奏与视觉表现的实际增益（lanshu 的高炫技项多数对知识管理场景价值有限）。

### 4.2 P0 —— 首批落地（低成本 × 高收益）

| # | 效果 | 移植形态与 IAL 设计 | 关键文件 | 成本 | 三端 | 价值 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **页面级交错入场 stagger** | 页面级 `custom-slides-motion-stagger`（`auto` 或毫秒步长，默认 100ms）；渲染时为入场块按序写 `--stagger-i`，动画延迟统一为 `calc(var(--motion-delay,0ms) + var(--stagger-i,0)*var(--stagger-step,0ms))` | `slides-protocol.ts`、`scope-mapper.ts`、三渲染端、`standalone-extra-styles.ts`、沙箱内联 CSS、`PageInspectorSection.vue`、`feature-flags.ts`（新增 `motionStagger`） | 低-中 | ✅✅✅ | ★★★★★（对齐 lanshu 协议核心，零逐块配置成本） |
| 2 | **入场预设 +5**：`blur-in / wipe-up / wipe-down / wipe-left / wipe-right` | 新增 EntranceEffectKey + keyframes（blur: `filter:blur(18px)`；wipe: `clip-path:inset` 四向），预设数组带出 UI | `feature-flags.ts`、`motion-presets.ts`、`standalone-extra-styles.ts`、沙箱内联 CSS | 低 | ✅✅✅ | ★★★★（补齐 lanshu 基础词表缺口） |
| 3 | **转场预设 +5**：`dip`（黑场）/ `flash` / `dissolve`（模糊溶解）/ `inkwash`（水墨）/ `wipe`（擦除） | 新 transition 枚举 + `.transition-*` CSS；IAL 值自由透传无需改解析 | `TransitionSelector.vue`、沙箱 `.transition-*` CSS | 低 | ✅❌❌（standalone 转场机制属 P1） | ★★★★ |
| 4 | **statement 版式落地** | 类型已占位；实现 `custom-slides-layout="statement"`：反色巨字居中 + 可选副文（`--slide-text`↔`--slide-bg` 对调），参考 lanshu 01-swiss `.slide.statement` | 三渲染端、`shared-layout-styles.ts`、`standalone-template-styles.ts`、`LayoutPicker.vue`、`SlidesIcon.vue`、`feature-flags.ts` | 中低 | ✅✅✅ | ★★★★（填补既有占位，巨字宣言场景） |
| 5 | **chapter 章节过渡页版式** | `custom-slides-layout="chapter"`：超大章节序号 + 标题 + 饰线，参考 02-editorial `chapter` | 同上全路径 | 中低 | ✅✅✅ | ★★★★（长演示章节节奏） |

### 4.3 P1 —— 第二批次（中成本 × 高/中收益）

> 实施方案详见《演示效果增强P1批次实施方案.md》（待实施）。

| # | 效果 | 移植形态 | 成本 | 价值 |
| --- | --- | --- | --- | --- |
| 6 | **standalone 页面转场补齐** | 参照 lanshu 经典引擎：`renderSlide()` 保留旧页节点挂 `.leaving` 类 + CSS 动画后移除；同步更新字节级快照基线 | 中 | ★★★★★（消除导出端最大效果断层） |
| 7 | **动态背景预设 + Ken Burns** | `custom-slides-background-motion`（aurora 极光漂移 / film-grain 胶片颗粒 / snow 雪 / grid-flow 透视地网）与背景图 `kenburns` 慢推拉，均纯 CSS 伪元素实现 | 中 | ★★★★ |
| 8 | **主题库扩充** | 以 lanshu 模板为蓝本提炼 5–6 套主题（swiss 瑞士红黑 / aurora 暗色玻璃 / luxury 黑金 / oriental 水墨 / chalkboard 黑板 / blueprint 蓝图），每套 = 变量色板 + 少量装饰类，挂 `custom-slides-theme` 枚举 | 中（每套） | ★★★★ |
| 9 | **放映工具增量** | 激光笔/画笔批注（双 canvas + 按页 strokes + Ctrl+Z）、idle 光标隐藏（2.6s 无操作 `cursor:none`）、standalone 触摸/滚轮翻页增强 | 中 | ★★★ |
| 10 | **versus 对比版式 + fact 数据条增强** | `versus` 版式（左右栏 + VS 分隔）；fact 卡片加 `grow-y` 生长柱（`--v` 百分比变量） | 中低 | ★★★ |
| 11 | **SVG draw 描线** | `draw` 入场预设（`stroke-dashoffset`），需渲染端为流程/架构类 SVG 块注入 `--len` | 中 | ★★★ |

### 4.4 P2 —— 可选储备（场景较窄）

> 储备方案详见《演示效果增强P2批次实施方案.md》（按需启动，任务卡含开放问题）。

| # | 效果 | 说明 |
| --- | --- | --- |
| 12 | 3D 鼠标视差 | `preserve-3d` + `deck.parallax(x,y)` 模式，页面级开关，容器微旋转 |
| 13 | 玻璃拟态卡片风格 | `backdrop-filter:blur(20px) saturate(170%)` 卡片变体，作卡片风格选项（注意功耗） |
| 14 | CSS Motion Path | `offset-path` + `offset-distance` 元素沿路径运动，可增强 timeline |
| 15 | 文本动效小样 | 数字翻牌 odo、steps() 像素手感、跑马灯 marquee |
| 16 | 手机遥控 | `present.py` 局域网 SSE 模式，需本地服务，工程面大 |

### 4.5 不建议移植

| 效果 | 理由 |
| --- | --- |
| van Wijk & Nuij 无限画布镜头飞行 | 与"文档块 → 页面流"的模型根本冲突，需重构页面组织方式 |
| 生成艺术引擎 / 真实地球仪整包 | 重 JS、场景极窄、体积与维护成本失衡；如需氛围可降级为静态生成纹理背景图（并入 P1 动态背景的降级项） |
| 可变字体动效（breathe/stretch） | 依赖 Roboto Flex 类可变字体，中文字体生态与体积限制，短期不可行 |
| 强文化主题整模板移植（漫画/像素/聊天/报纸等） | 装饰性强、通用性差；价值在于**提炼为主题灵感**而非整包搬移 |

---

## 5. P0 首批方案概要

> 逐项任务拆解、文件清单与测试要点详见《演示效果增强P0批次实施方案.md》，此处仅列要点。
> **实施状态（2026-11-29）：P0 五项已全部落地**——stagger（页面级 + 文档级 IAL、双端运行时）、入场预设 +5、转场预设 +5、statement/chapter 版式（三端）；附带修复 standalone `runSlideAnimations(stage)` 未定义引用的既有 bug；回归 120 套件 / 1178 用例全绿。

1. **交错入场 stagger**：解析层（`scope-mapper.ts`）进 frontmatter → 三端渲染写 `--stagger-i/--stagger-step` → CSS 延迟公式统一 → `PageInspectorSection` 加开关与步长 → feature flag `motionStagger` 编译层拦截；
2. **入场预设 +5**：flag 类型与 KEYS 数组 → `motion-presets.ts` 元数据 → keyframes（含 `.v-click-hidden` 抑制）双端 CSS → UI 自动带出；
3. **转场 +5**：`TransitionSelector.vue` 枚举与悬停预览 → 沙箱 `.transition-*` CSS（dip 黑场渐入、flash 白闪、dissolve blur 溶解、inkwash blur+saturate、wipe clip-path）；
4. **statement**：三端分支 + 反色容器类，PPT 语境=「大字报」强化版；
5. **chapter**：三端分支 + 大序号装饰，标题/副标题槽位复用现有 slot 机制。

---

## 6. 风险与注意事项

1. **standalone 字节级快照测试**：改动 `standalone-runtime-sections/*` 后必须重录 `tests/standalone-runtime-sections.test.ts` 基线，评审时人工确认 diff 仅为预期新增；
2. **沙箱单文件回归面**：`public/slides-client/index.html` 近万行，动效类改动需同时核对 `triggerSlideAnimations()` 重放逻辑与 v-click 联动，避免与既有 `isCapturingImages` 图片导出禁用逻辑冲突；
3. **无障碍基线**：lanshu 全量响应 `prefers-reduced-motion:reduce`，本项目所有新增动画应同步接入该降级（当前部分动效未覆盖）；
4. **导出端静态化策略一致性**：PDF/图片导出端保持"动画静态化"既有策略，新增动效不得引入 JS 依赖，否则静态端无法优雅降级；
5. **性能**：`backdrop-filter`、长时间循环动画（blob/极光）在低功耗设备有功耗成本，动态背景类预设应提供"reduced/静态"降级档；
6. **命名空间**：新 keyframes 一律沿用 `slides*` 前缀与 CSS 变量通道（`--motion-*`），避免与三主题装饰 CSS 冲突；
7. **IAL 属性增长**：新增属性需同步《技术规格定义.md》属性字典，并验证与 `siyuan-property-manager` 批量治理的兼容性。

---

## 7. 结论

lanshu-html-ppt-templates 对本项目的最大价值是**一份经过 30 套模板验证的"演示效果词表 + 编排协议"**，而非具体代码。P0 首批 5 项均可在现有扩展路径内完成（不动架构、不引入依赖），预计显著补齐"动效节奏感（stagger）→ 动效词表（+10 预设）→ 页面结构（statement/chapter）"三个最影响观感的短板；P1 的 standalone 转场补齐与主题库扩充则是效果一致性（导出≈预览）与视觉多样性的下一个台阶。
