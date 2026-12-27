/**
 * 思源 Slidev 块属性协议字典与虚拟 AST 类型定义
 * 依据 docs/技术规格定义.md 规格实现
 */

// 1. 文档全局级属性常量 (Document Scope)
export const ATTR_DOC_THEME = "custom-slides-theme"
export const ATTR_DOC_ASPECT_RATIO = "custom-slides-aspect-ratio"
export const ATTR_DOC_DEFAULT_TRANSITION = "custom-slides-default-transition"
export const ATTR_DOC_DEFAULT_TRANSITION_DURATION = "custom-slides-default-transition-duration"
export const ATTR_DOC_COLOR_SCHEMA = "custom-slides-color-schema"
export const ATTR_DOC_SPACING = "custom-slides-spacing"
export const ATTR_DOC_BACKGROUND = "custom-slides-background"
export const ATTR_DOC_MOTION_STAGGER = "custom-slides-motion-stagger"
export const ATTR_DOC_BG_MOTION = "custom-slides-bg-motion"
export const ATTR_DOC_CARD_STYLE = "custom-slides-card-style"
export const ATTR_DOC_SHOW_UNORDERED_LIST_MARKERS = "custom-slides-show-unordered-list-markers"
export const ATTR_DOC_SHOW_ORDERED_LIST_MARKERS = "custom-slides-show-ordered-list-markers"

// 2. 幻灯片页面级属性常量 (Page Scope，承载于水平分割线或根块)
export const ATTR_PAGE_SLIDE = "custom-slides-slide"
export const ATTR_PAGE_LAYOUT = "custom-slides-layout"
export const ATTR_PAGE_TRANSITION = "custom-slides-transition"
export const ATTR_PAGE_TRANSITION_DURATION = "custom-slides-transition-duration"
export const ATTR_PAGE_BACKGROUND = "custom-slides-background"
export const ATTR_PAGE_IMAGE = "custom-slides-image"
export const ATTR_PAGE_NOTES = "custom-slides-notes"
export const ATTR_PAGE_CLASS = "custom-slides-class"
export const ATTR_PAGE_SPACING = "custom-slides-spacing"
export const ATTR_PAGE_LAYOUT_RATIO = "custom-slides-layout-ratio"
export const ATTR_PAGE_HEADER = "custom-slides-header"
export const ATTR_PAGE_MOTION_STAGGER = "custom-slides-motion-stagger"
export const ATTR_PAGE_CHAPTER_NO = "custom-slides-chapter-no"
export const ATTR_PAGE_VERSUS_LABEL = "custom-slides-versus-label"
export const ATTR_PAGE_BG_MOTION = "custom-slides-bg-motion"
export const ATTR_PAGE_BG_KENBURNS = "custom-slides-bg-kenburns"
export const ATTR_PAGE_PARALLAX = "custom-slides-parallax"
export const ATTR_PAGE_CARD_STYLE = "custom-slides-card-style"
export const ATTR_PAGE_MASK = "custom-slides-mask"
export const ATTR_PAGE_MASK_RATIO = "custom-slides-mask-ratio"
export const ATTR_PAGE_MASK_STYLE = "custom-slides-mask-style"
export const ATTR_PAGE_MASK_INITIAL = "custom-slides-mask-initial"
export const ATTR_PAGE_HIDE = "custom-slides-hide"

// 3. 元素动效级与内容属性常量 (Element Scope)
export const ATTR_ELEM_CLICK = "custom-slides-click"
export const ATTR_ELEM_MOTION = "custom-slides-motion"
export const ATTR_ELEM_ANIM = "custom-slides-anim"
export const ATTR_ELEM_ANIM_PROPS = "custom-slides-anim-props"
export const ATTR_ELEM_SHIKI_LINES = "custom-slides-shiki-lines"
export const ATTR_ELEM_SLOT = "custom-slides-slot"
export const ATTR_ELEM_ALIGN = "custom-slides-align"
export const ATTR_ELEM_NOTE = "custom-slides-note"
export const ATTR_ELEM_ROLE = "custom-slides-role"
export const ATTR_ELEM_MAX_HEIGHT = "custom-slides-max-height"
export const ATTR_ELEM_LINE_NUMBERS = "custom-slides-line-numbers"
export const ATTR_ELEM_FACT_BAR = "custom-slides-fact-bar"
export const ATTR_ELEM_MOTION_PATH = "custom-slides-motion-path"
export const ATTR_VIDEO_AUTOPLAY = "custom-slides-autoplay"
export const ATTR_VIDEO_LOOP = "custom-slides-loop"
export const ATTR_VIDEO_MUTED = "custom-slides-muted"
export const ATTR_VIDEO_CONTROLS = "custom-slides-controls"
export const ROLE_BACKGROUND = "background"
export const ROLE_IMAGE_LEFT = "image-left"
export const ROLE_IMAGE_RIGHT = "image-right"

/** 全局演示文档配置 */
export interface ISlidesPluginConfig {
  theme: string
  aspectRatio: "16/9" | "4/3" | "16/10" | string
  defaultTransition: string
  /** 全局默认转场时长（毫秒字符串，100~3000；留空按各动效内置默认时长） */
  defaultTransitionDuration?: string
  colorSchema: "auto" | "dark" | "light"
  /** 运行时由宿主注入的思源当前明暗模式（不持久化到块属性） */
  hostThemeMode?: "light" | "dark"
  /** 运行时由宿主注入的思源亮色代码块主题名（来自 window.siyuan.config.appearance.codeBlockThemeLight） */
  codeBlockThemeLight?: string
  /** 运行时由宿主注入的思源暗色代码块主题名（来自 window.siyuan.config.appearance.codeBlockThemeDark） */
  codeBlockThemeDark?: string
  /** 运行时由宿主注入的思源代码字体族（--b3-font-family-editor-code / --b3-font-family-code） */
  codeBlockFontFamily?: string
  /** 运行时由宿主注入的思源 Protyle 静态资源根路径（默认 /stage/protyle） */
  protyleCdn?: string
  /** 运行时由宿主注入的放映批注工具开关（annotation 构建期开关取值，不持久化到块属性） */
  annotationEnabled?: boolean
  /** 运行时由宿主注入的手机遥控器开关（remote 构建期开关取值，不持久化到块属性） */
  remoteEnabled?: boolean
  /** 运行时由宿主注入：宿主具备 Node HTTP 代理能力，可由宿主桥接手机遥控流以规避 HTTPS 混合内容拦截 */
  remoteProxyEnabled?: boolean
  /** 运行时标志：原文档非空但所有页面均被隐藏（不持久化到块属性） */
  allSlidesHidden?: boolean
  spacing?: "compact" | "normal" | "loose"
  background?: string
  /** 文档级默认交错入场（stagger）步长配置："auto" 或毫秒数字字符串 */
  stagger?: string
  /** 文档级默认动态背景预设（页面未设置时继承）："aurora" | "grain" | "snow" | "grid-flow" */
  bgMotion?: string
  /** 文档级默认卡片风格（页面未设置时继承）："glass"；"none" 显式关闭并压制主题预设 */
  cardStyle?: string
  normalizeHeadingSizes?: boolean
  showUnorderedListMarkers?: boolean
  showOrderedListMarkers?: boolean
  /** 运行时由宿主注入：非全屏预览失焦时暂停循环动态背景动画（不持久化到块属性） */
  pauseBgMotionOnEdit?: boolean
  title?: string
}

/** 页面版式类型 */
export type TSlideLayout =
  | "default"
  | "cover"
  | "two-cols"
  | "cols-header"
  | "two-cols-header"
  | "three-cols-header"
  | "clover"
  | "image-right"
  | "image-left"
  | "center"
  | "fact"
  | "intro"
  | "quote"
  | "statement"
  | "chapter"
  | "versus"
  | "timeline"
  | "steps"
  | string

/** 动态背景预设词表（P1-2） */
export const BG_MOTION_PRESETS = ["aurora", "grain", "snow", "grid-flow"] as const

/**
 * 解析动态背景预设取值：未设置 / "none" / 词表外取值返回 null（不挂动效层）
 */
export function resolveBgMotion(raw?: string | null): string | null {
  const v = String(raw || "").trim().toLowerCase()
  if (!v || v === "none" || v === "false" || v === "off") return null
  return (BG_MOTION_PRESETS as readonly string[]).includes(v) ? v : null
}

/**
 * 解析 Ken Burns 背景推拉取值："in"（缓慢放大）| "out"（缓慢缩小），其余返回 null（关闭）
 */
export function resolveBgKenburns(raw?: string | null): "in" | "out" | null {
  const v = String(raw || "").trim().toLowerCase()
  if (v === "in" || v === "out") return v
  return null
}

/**
 * 解析页面级 3D 鼠标视差强度（P2-1，IAL：custom-slides-parallax）
 * - "on" / "true" / true → 默认强度 1（角度系数 ±1.5°）
 * - 数字 1~10 → 自定义强度放大系数（越界钳制到 [1, 10]）
 * - "off" / "none" / "false" / 0 / 非法值 → null（禁用视差）
 */
export function resolveParallaxIntensity(raw?: string | number | boolean | null): number | null {
  if (raw === undefined || raw === null) return null
  if (raw === true) return 1
  if (raw === false) return null
  const v = String(raw).trim().toLowerCase()
  if (v === "on" || v === "true" || v === "") return 1
  if (v === "false" || v === "off" || v === "none") return null
  const n = parseFloat(v)
  if (!Number.isFinite(n) || n <= 0) return null
  return Math.max(1, Math.min(10, Math.round(n)))
}

/**
 * 解析卡片风格取值（P2-2，IAL：custom-slides-card-style）
 * - "glass" → 玻璃拟态卡片
 * - "none" / "off" / "false" → 显式关闭
 * - 其余（含未设置/非法值）→ null（视为未设置，由上层回退链决定）
 */
export function resolveCardStyle(raw?: string | null): "glass" | "none" | null {
  const v = String(raw || "").trim().toLowerCase()
  if (v === "glass") return "glass"
  if (v === "none" || v === "off" || v === "false") return "none"
  return null
}

/**
 * 计算页面生效的卡片风格（P2-2）：页面级显式 > 文档级默认 > 主题预设
 * 主题预设默认开（开放问题决议：aurora 玻璃主题默认 glass，页面/文档属性可覆盖关闭）
 */
export function resolveEffectiveCardStyle(
  pageRaw?: string | null,
  docRaw?: string | null,
  theme?: string | null,
): "glass" | null {
  const page = resolveCardStyle(pageRaw)
  if (page === "glass") return "glass"
  if (page === "none") return null
  const doc = resolveCardStyle(docRaw)
  if (doc === "glass") return "glass"
  if (doc === "none") return null
  return String(theme || "").trim().toLowerCase() === "aurora" ? "glass" : null
}

/**
 * 判断指定版式是否属于多栏版式体系（统一 cols-header 或历史兼容 two-cols / two-cols-header / three-cols-header）
 */
export function isColsHeaderLayout(layout?: string): boolean {
  return layout === "cols-header" || layout === "two-cols-header" || layout === "three-cols-header" || layout === "two-cols"
}

/**
 * 判断块是否为标题块（唯一规范实现）
 *
 * 鸭子类型参数兼容三类宿主：编译模型 ISlidesBlockItem（rawMarkdown/content/rawNode）、
 * 内核 AST 节点 ISiYuanBlockNode（markdown/content）与测试用普通对象。
 * 支持思源简短类型 h、完整 NodeHeading（大小写不敏感）、subType h1~h6、Markdown # 标题前缀。
 */
export function isHeadingBlock(b?: {
  type?: string
  subType?: string
  rawNode?: { subType?: string }
  rawMarkdown?: string
  markdown?: string
  content?: string
}): boolean {
  if (!b) return false
  const t = String(b.type || "").toLowerCase()
  if (t === "h" || t === "nodeheading") return true
  const sub = String(b.rawNode?.subType || b.subType || "").toLowerCase()
  if (/^h[1-6]$/.test(sub)) return true
  const md = String(b.rawMarkdown || b.markdown || b.content || "").trim()
  if (/^#{1,6}\s+/.test(md)) return true
  return false
}

/** 页面 Frontmatter 配置元数据 */
export interface ISlidePageFrontmatter {
  layout?: TSlideLayout
  header?: boolean
  transition?: string
  /** 单页自定义转场时长（毫秒字符串，100~3000；留空继承全局默认） */
  transitionDuration?: string
  background?: string
  image?: string
  class?: string
  clicks?: number
  layoutRatio?: string
  /** 页面级交错入场（stagger）步长配置："auto" 或毫秒数字（字符串/数字） */
  stagger?: string | number
  /** chapter 版式章节序号（未显式指定时由编译器按可见顺序推导） */
  chapterNo?: number
  /** versus 对比版式中缝 VS 徽标文案（默认 "VS"） */
  versusLabel?: string
  /** 页面级动态背景预设："aurora" | "grain" | "snow" | "grid-flow"；未设置时继承文档级默认 */
  bgMotion?: string
  /** 页面级背景图 Ken Burns 慢推拉："in"（缓慢放大）| "out"（缓慢缩小）；仅背景为图片时生效 */
  bgKenburns?: string
  /** 页面级 3D 鼠标视差强度："on"（默认 ±1.5°）或 1~10 放大系数；未设置时禁用 */
  parallax?: string
  /** 页面级卡片风格："glass"（玻璃拟态）；"none" 显式关闭；未设置时继承文档级默认与主题预设 */
  cardStyle?: string
  mask?: "down" | "right" | "clockwise" | "counter-clockwise" | "cw" | "ccw" | string
  maskRatio?: string
  maskStyle?: "solid" | "blur" | string
  maskInitial?: "hidden" | "revealed" | string
  hide?: boolean
  [key: string]: any
}

/** 判断是否为顺时针时钟蒙版 */
export function isClockwiseMask(mask?: string): boolean {
  return mask === "clockwise" || mask === "cw"
}

/**
 * 解析 fact 卡片数据条百分比（IAL：custom-slides-fact-bar="0-100"，数值即百分比）
 * 未设置或非数字返回 null（不渲染数据条）；越界数值钳制到 [0, 100]
 */
export function resolveFactBarPercent(block?: {
  attributes?: Record<string, string>
  attrs?: Record<string, string>
  ial?: Record<string, string>
} | null): number | null {
  if (!block) return null
  const attrs = block.attributes || block.attrs || block.ial || {}
  const raw = attrs[ATTR_ELEM_FACT_BAR]
  if (raw === undefined || raw === null || String(raw).trim() === "") return null
  const n = parseFloat(String(raw).trim())
  if (!Number.isFinite(n)) return null
  return Math.max(0, Math.min(100, n))
}

/**
 * versus 对比版式左右分栏：显式 slot=left/right 优先（未标记块归左栏，与 two-cols 约定一致）；
 * 全部无显式 slot 时按块数自动二分（奇数块左栏多得一块：left=ceil(n/2)）
 */
export function splitVersusBlocks(blocks?: ISlidesBlockItem[] | any[] | null): { left: any[]; right: any[] } {
  const list = Array.isArray(blocks) ? blocks : []
  const normalizeSlot = (b: any) => String((b && b.slot) || "").trim().toLowerCase()
  const hasExplicitSlot = list.some(b => normalizeSlot(b) === "left" || normalizeSlot(b) === "right")
  const left: any[] = []
  const right: any[] = []
  if (hasExplicitSlot) {
    for (const b of list) {
      if (normalizeSlot(b) === "right") right.push(b)
      else left.push(b)
    }
  } else {
    const mid = Math.ceil(list.length / 2)
    left.push(...list.slice(0, mid))
    right.push(...list.slice(mid))
  }
  return { left, right }
}

/**
 * 解析页面级交错入场（stagger）步长配置
 * - "auto" / "true" / true / 空串 → 默认步长 100ms
 * - 正数（数字或数字字符串）→ 自定义步长毫秒（上限 2000ms 防误配）
 * - false / "false" / "off" / "none" / 0 / 非法值 → null（关闭交错）
 */
export function resolveStaggerStep(raw?: string | number | boolean | null): number | null {
  if (raw === undefined || raw === null) return null
  if (raw === true || raw === "auto" || raw === "true" || raw === "") return 100
  if (raw === false || raw === "false" || raw === "off" || raw === "none") return null
  const n = typeof raw === "number" ? raw : parseFloat(String(raw).trim())
  if (Number.isFinite(n) && n > 0) return Math.min(2000, Math.round(n))
  return null
}

/** 判断是否为逆时针时钟蒙版 */
export function isCounterClockwiseMask(mask?: string): boolean {
  return mask === "counter-clockwise" || mask === "ccw"
}

/** 判断是否为任意时钟旋转蒙版 */
export function isClockMask(mask?: string): boolean {
  return isClockwiseMask(mask) || isCounterClockwiseMask(mask)
}

/**
 * 解析动态蒙版分段比例或断点
 * 支持形式：
 * 1. 权重比例：如 "1:1" -> [50, 100], "1:1:1" -> [33.33, 66.67, 100], "1:2:1" -> [25, 75, 100], "1:1:1:1" -> [25, 50, 75, 100]
 * 2. 绝对累计百分比断点：如 "25:75:100" -> [25, 75, 100], "30:80" -> [30, 80, 100]
 * 默认回退：2 步 [50, 100]，若指定 defaultSteps=4 则回退 4 步 [25, 50, 75, 100]
 */
export function parseMaskRatio(ratioStr?: string, defaultSteps = 2): { steps: number; breakpoints: number[] } {
  const fallbackBreakpoints = defaultSteps === 4 ? [25, 50, 75, 100] : [50, 100]
  const fallbackSteps = defaultSteps === 4 ? 4 : 2
  if (!ratioStr || typeof ratioStr !== "string") {
    return { steps: fallbackSteps, breakpoints: fallbackBreakpoints }
  }
  const clean = ratioStr.trim()
  if (!clean || (defaultSteps === 4 && (clean === "1:1" || clean === "1"))) {
    return { steps: fallbackSteps, breakpoints: fallbackBreakpoints }
  }
  const parts = clean.split(":").map(p => parseFloat(p.trim())).filter(n => !isNaN(n) && n > 0)
  if (parts.length === 0) {
    return { steps: fallbackSteps, breakpoints: fallbackBreakpoints }
  }
  if (parts.length === 1) {
    const val = Math.min(100, Math.max(1, parts[0]))
    if (val === 100) return { steps: 1, breakpoints: [100] }
    return { steps: 2, breakpoints: [Math.round(val * 100) / 100, 100] }
  }

  // 判断是否为直接的百分比断点列表：
  const isMonotonic = parts.every((val, idx) => idx === 0 || val > parts[idx - 1])
  const maxVal = parts[parts.length - 1]
  const isLikelyPercentBreakpoints = isMonotonic && (maxVal === 100 || parts.some(p => p > 10))

  if (isLikelyPercentBreakpoints) {
    const bps = parts.map(p => Math.min(100, Math.round(p * 100) / 100))
    if (bps[bps.length - 1] < 100) {
      bps.push(100)
    }
    return { steps: bps.length, breakpoints: bps }
  }

  // 否则作为权重计算累计百分比（如 1:2:1 或 1:1:1）
  const totalWeight = parts.reduce((acc, cur) => acc + cur, 0)
  if (totalWeight <= 0) {
    return { steps: fallbackSteps, breakpoints: fallbackBreakpoints }
  }
  let accumulated = 0
  const bps: number[] = []
  for (let i = 0; i < parts.length; i++) {
    accumulated += parts[i]
    if (i === parts.length - 1) {
      bps.push(100)
    } else {
      bps.push(Math.round((accumulated / totalWeight) * 10000) / 100)
    }
  }
  return { steps: bps.length, breakpoints: bps }
}

/** 元素微动效配置结构 (v-motion) */
export interface ISlidesMotionConfig {
  preset: string
  delay?: number
  duration?: number
  /** CSS Motion Path 路径字符串（P2-3，如 "M0,0 C100,0 100,100 200,100"，叠加在 preset 之上） */
  path?: string
  [key: string]: any
}

/**
 * 校验 CSS Motion Path 路径字符串（P2-3 容错回退口径）
 * 合法：以 M/m 指令起始，仅含 SVG path 指令字母与数字坐标字符，长度 ≤ 2000
 * 非法（含空串/超长/可疑字符）返回 null，运行时不挂 offset-path 回退常规位置
 */
export function validateMotionPath(raw?: string | null): string | null {
  if (typeof raw !== "string") return null
  const s = raw.trim()
  if (!s || s.length > 2000) return null
  if (!/^[Mm]/.test(s)) return null
  if (!/^[MmLlHhVvCcSsQqTtAaZz0-9eE\s,.\-+]+$/.test(s)) return null
  return s
}

/** Motion Path 常用路径预设（UI 快捷选择用，坐标系为块相对偏移像素） */
export const MOTION_PATH_PRESETS: Array<{ label: string; path: string }> = [
  { label: "直线", path: "M0,0 L240,120" },
  { label: "弧线", path: "M0,0 Q120,-80 240,120" },
  { label: "S 曲线", path: "M0,0 C80,0 160,120 240,120" },
]

/** 元素视觉强调与交互动效类型 */
export type TSlideAnimType =
  | "countup"
  | "typewriter"
  | "odo"
  | "pulse"
  | "float"
  | "shimmer"
  | "marquee"

/** 元素高级微动效与强调配置结构 */
export interface ISlideAnimConfig {
  type: TSlideAnimType | string
  duration?: number // 毫秒
  delay?: number // 毫秒
  // 数字滚动 (CountUp) 专有参数
  from?: number
  to?: number
  decimals?: number
  prefix?: string
  suffix?: string
  // 打字机 (Typewriter) 专有参数
  speed?: number
  cursor?: boolean
  [key: string]: any
}

/** 页面元素水平对齐覆盖方式 */
export type TSlideElemAlign = "left" | "center" | "right"

/** 单个元素块的数据项 */
export interface ISlidesBlockItem {
  id: string
  type: string
  subType?: string
  content: string
  rawMarkdown: string
  clicks?: string
  motion?: ISlidesMotionConfig
  anim?: ISlideAnimConfig
  shikiLines?: string
  /** 代码块是否显示行号（默认 true；显式设置为 "false" 时关闭） */
  showLineNumbers?: boolean
  /** 元素级 CSS Motion Path 路径字符串（P2-3，与 motion 组合使用；motion JSON 内 path 字段等价） */
  motionPath?: string
  maxHeight?: string
  slot?: "header" | "left" | "right" | "col-1" | "col-2" | "col-3" | "default" | string
  isNote?: boolean
  parentClicks?: string
  parentContainerId?: string
  attributes?: Record<string, string>
  attrs?: Record<string, string>
  ial?: Record<string, string>
  children?: ISlidesBlockItem[] | any[]
  rawNode?: ISiYuanBlockNode
  /** 是否为保留的超级块容器节点（支持嵌套于列表项、分栏或正文内的横向/纵向分栏） */
  isSuperBlock?: boolean
  /** 超级块布局方向："col" 表示横向分栏，"row" 表示纵向堆叠 */
  superBlockLayout?: "col" | "row"
  /** 超级块内部列宽比例（如 "1:1"、"1:2"、"4:6"） */
  layoutRatio?: string
  isColFirst?: boolean
  isListItem?: boolean
  /** 列表项下的延续正文块（无列表前缀）：缩进对齐但不显示圆点/序号 */
  isListContinuation?: boolean
  /** 列表项嵌套层级（0 表示顶层列表项，1 表示二级子列表项，以此类推） */
  listLevel?: number
  /** 所属列表类型（用于按无序/有序分别匹配隐藏标记配置） */
  listType?: "unordered" | "ordered"
  /** 父列表项是否已作为分栏首项剥离了列表标记（剥离后其直属延续正文应归零缩进） */
  isParentMarkerStripped?: boolean
  /** 块级独立水平对齐覆盖（覆盖页面/分栏默认对齐） */
  align?: TSlideElemAlign
}

/**
 * 解析代码块是否显示行号（默认开启 true；仅当显式配置为 false/0/off 时关闭）
 */
export function resolveCodeLineNumbers(block?: {
  showLineNumbers?: boolean
  attributes?: Record<string, string>
  attrs?: Record<string, string>
  ial?: Record<string, string>
} | null): boolean {
  if (!block) return true
  if (block.showLineNumbers === false) return false
  const attrs = block.attributes || block.attrs || block.ial
  const raw = attrs?.[ATTR_ELEM_LINE_NUMBERS]
  if (raw !== undefined && raw !== null) {
    const v = String(raw).trim().toLowerCase()
    if (v === "false" || v === "0" || v === "off") return false
    if (v === "true" || v === "1" || v === "on") return true
  }
  return block.showLineNumbers ?? true
}

export type ISlidesBlock = ISlidesBlockItem


/** 虚拟幻灯片单页模型 (Virtual Slide Page) */
export interface ISlidesVirtualPage {
  pageIndex: number // 1-based
  startBlockId: string
  frontmatter: ISlidePageFrontmatter
  notes: string
  noteBlocks?: ISlidesBlockItem[]
  blocks: ISlidesBlockItem[]
  rawMarkdown: string
  allBlockIds?: string[]
  /** 图左/图右版式下作为侧边配图来源的图片块 ID（该块不进入正文内容流） */
  imageBlockId?: string
}

/** 整个文档解析后生成的虚拟幻灯片文档模型 */
export interface ISlidesDocument {
  docId: string
  config: ISlidesPluginConfig
  slides: ISlidesVirtualPage[]
  customThemeCss?: string
}

/** 思源原始块节点结构接口 */
export interface ISiYuanBlockNode {
  id: string
  parent_id?: string
  root_id?: string
  type: string
  subType?: string
  content?: string
  markdown?: string
  ial?: Record<string, string>
  children?: ISiYuanBlockNode[]
}

/** 当前激活块的编辑与演示元信息接口 */
export interface IActiveBlockInfo {
  id: string
  rootId?: string
  type: string
  subType?: string
  content?: string
  markdown?: string
  attrs: Record<string, string>
  isDivider?: boolean
  isCode?: boolean
  isImage?: boolean
  topBlockId?: string
  pageDividerId?: string
  pageDividerLayout?: string
  pageDividerLayoutRatio?: string
  parentContainerId?: string
  parentContainerSlot?: string
  parentContainerClicks?: string
}

/**
 * 判断单个幻灯片页面是否处于隐藏状态
 */
export function isSlideHidden(slide?: ISlidesVirtualPage | null): boolean {
  const hide = slide?.frontmatter?.hide as unknown
  return hide === true || hide === "true"
}

/**
 * 过滤掉隐藏页面，并按可见顺序连续重排 pageIndex (1-based)
 */
export function filterVisibleSlides(slides?: ISlidesVirtualPage[] | null): ISlidesVirtualPage[] {
  if (!Array.isArray(slides) || slides.length === 0) return []
  const visible: ISlidesVirtualPage[] = []
  for (const slide of slides) {
    if (!isSlideHidden(slide)) {
      visible.push({
        ...slide,
        pageIndex: visible.length + 1,
      })
    }
  }
  return visible
}

/**
 * 判断演示文档是否"非空但所有页面均被隐藏"
 */
export function hasAllSlidesHidden(doc?: ISlidesDocument | null): boolean {
  const rawSlides = doc?.slides
  return Array.isArray(rawSlides) && rawSlides.length > 0 && filterVisibleSlides(rawSlides).length === 0
}

/**
 * 返回仅包含可见页面的演示文档副本（用于预览、放映、概览及各类导出）
 */
export function getVisibleSlidesDoc(doc: ISlidesDocument): ISlidesDocument {
  const rawSlides = doc.slides || []
  const visibleSlides = filterVisibleSlides(rawSlides)
  return {
    ...doc,
    config: {
      ...doc.config,
      allSlidesHidden: rawSlides.length > 0 && visibleSlides.length === 0,
    },
    slides: visibleSlides,
  }
}
