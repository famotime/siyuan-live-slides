import type {
  ISiYuanBlockNode,
  ISlidePageFrontmatter,
  ISlidesMotionConfig,
  ISlideAnimConfig,
  ISlidesPluginConfig,
  TSlideElemAlign,
} from "../types/slides-protocol"
import {
  ATTR_DOC_ASPECT_RATIO,
  ATTR_DOC_COLOR_SCHEMA,
  ATTR_DOC_DEFAULT_TRANSITION,
  ATTR_DOC_DEFAULT_TRANSITION_DURATION,
  ATTR_DOC_THEME,
  ATTR_DOC_SPACING,
  ATTR_DOC_BACKGROUND,
  ATTR_DOC_MOTION_STAGGER,
  ATTR_DOC_BG_MOTION,
  ATTR_DOC_CARD_STYLE,
  ATTR_DOC_SHOW_UNORDERED_LIST_MARKERS,
  ATTR_DOC_SHOW_ORDERED_LIST_MARKERS,
  ATTR_PAGE_SPACING,
  ATTR_ELEM_CLICK,
  ATTR_ELEM_MOTION,
  ATTR_ELEM_MOTION_PATH,
  ATTR_ELEM_ANIM,
  ATTR_ELEM_ANIM_PROPS,
  ATTR_ELEM_NOTE,
  ATTR_ELEM_ROLE,
  ATTR_ELEM_MAX_HEIGHT,
  ATTR_ELEM_LINE_NUMBERS,
  ROLE_BACKGROUND,
  ROLE_IMAGE_LEFT,
  ROLE_IMAGE_RIGHT,
  ATTR_ELEM_SHIKI_LINES,
  ATTR_ELEM_SLOT,
  ATTR_ELEM_ALIGN,
  ATTR_PAGE_BACKGROUND,
  ATTR_PAGE_CLASS,
  ATTR_PAGE_IMAGE,
  ATTR_PAGE_LAYOUT,
  ATTR_PAGE_LAYOUT_RATIO,
  ATTR_PAGE_HEADER,
  ATTR_PAGE_MOTION_STAGGER,
  ATTR_PAGE_CHAPTER_NO,
  ATTR_PAGE_VERSUS_LABEL,
  ATTR_PAGE_BG_MOTION,
  ATTR_PAGE_BG_KENBURNS,
  ATTR_PAGE_PARALLAX,
  ATTR_PAGE_CARD_STYLE,
  ATTR_PAGE_MASK,
  ATTR_PAGE_MASK_RATIO,
  ATTR_PAGE_MASK_STYLE,
  ATTR_PAGE_MASK_INITIAL,
  ATTR_PAGE_NOTES,
  ATTR_PAGE_SLIDE,
  ATTR_PAGE_TRANSITION,
  ATTR_PAGE_TRANSITION_DURATION,
  ATTR_PAGE_HIDE,
} from "../types/slides-protocol"
import { isAnimationEnabled, isElementAnimationEnabled, isFeatureEnabled } from "../feature-flags/feature-flags"

import { getRuntimeSettings } from "../settings"

/** 默认全局配置 */
export const DEFAULT_SLIDES_CONFIG: ISlidesPluginConfig = {
  theme: "apple-basic",
  aspectRatio: "16/9",
  defaultTransition: "slide-left",
  defaultTransitionDuration: "",
  colorSchema: "auto",
  spacing: "normal",
  background: "",
  stagger: "",
  bgMotion: "",
  cardStyle: "",
  normalizeHeadingSizes: false,
  showUnorderedListMarkers: true,
  showOrderedListMarkers: true,
}

/** 归一化转场动效时长：限定 100~3000ms 整数字符串，无效或空返回空串 */
export function normalizeTransitionDuration(raw?: string | null): string {
  if (!raw) return ""
  const n = Math.round(parseFloat(String(raw).trim()))
  if (!Number.isFinite(n) || n <= 0) return ""
  return String(Math.min(3000, Math.max(100, n)))
}

/**
 * 解析文档根节点全局属性 (Document Scope)
 */
export function parseDocumentConfig(
  attrs?: Record<string, string> | null,
): ISlidesPluginConfig {
  const globalSettings = getRuntimeSettings()
  if (!attrs) {
    return {
      ...DEFAULT_SLIDES_CONFIG,
      // cardStyle 开关关闭时显式置 none，压制运行时 aurora 主题预设默认（与 attrs 分支口径一致）
      cardStyle: isFeatureEnabled("cardStyle") ? "" : "none",
      normalizeHeadingSizes: globalSettings.normalizeHeadingSizes,
      showUnorderedListMarkers: globalSettings.showUnorderedListMarkers,
      showOrderedListMarkers: globalSettings.showOrderedListMarkers,
    }
  }

  // 文档级默认交错入场步长（页面级 stagger 未设置时由各渲染端回退到该值）
  const docStagger = isFeatureEnabled("motionStagger") ? (attrs[ATTR_DOC_MOTION_STAGGER]?.trim() || "") : ""

  // 文档级默认动态背景预设（页面级 bgMotion 未设置时由各渲染端回退到该值），bgMotion 开关关闭时不进模型
  const docBgMotion = isFeatureEnabled("bgMotion") ? (attrs[ATTR_DOC_BG_MOTION]?.trim() || "") : ""

  // 文档级默认卡片风格：cardStyle 开关关闭时显式置 "none"——同时压制运行时 aurora 主题预设默认，
  // 使关闭开关后的导出/预览与开启开关行为完全一致（页面级属性同步被解析层裁剪）
  const docCardStyle = isFeatureEnabled("cardStyle") ? (attrs[ATTR_DOC_CARD_STYLE]?.trim() || "") : "none"

  const showUnorderedListMarkers =
    attrs[ATTR_DOC_SHOW_UNORDERED_LIST_MARKERS] !== undefined
      ? attrs[ATTR_DOC_SHOW_UNORDERED_LIST_MARKERS] !== "false"
      : globalSettings.showUnorderedListMarkers

  const showOrderedListMarkers =
    attrs[ATTR_DOC_SHOW_ORDERED_LIST_MARKERS] !== undefined
      ? attrs[ATTR_DOC_SHOW_ORDERED_LIST_MARKERS] !== "false"
      : globalSettings.showOrderedListMarkers

  return {
    theme: attrs[ATTR_DOC_THEME]?.trim() || DEFAULT_SLIDES_CONFIG.theme,
    aspectRatio: (attrs[ATTR_DOC_ASPECT_RATIO]?.trim() as any) || DEFAULT_SLIDES_CONFIG.aspectRatio,
    defaultTransition: attrs[ATTR_DOC_DEFAULT_TRANSITION]?.trim() || DEFAULT_SLIDES_CONFIG.defaultTransition,
    defaultTransitionDuration: normalizeTransitionDuration(attrs[ATTR_DOC_DEFAULT_TRANSITION_DURATION]),
    colorSchema: (attrs[ATTR_DOC_COLOR_SCHEMA]?.trim() as any) || DEFAULT_SLIDES_CONFIG.colorSchema,
    spacing: (attrs[ATTR_DOC_SPACING]?.trim() as any) || DEFAULT_SLIDES_CONFIG.spacing,
    background: attrs[ATTR_DOC_BACKGROUND]?.trim() || "",
    stagger: docStagger,
    bgMotion: docBgMotion,
    cardStyle: docCardStyle,
    normalizeHeadingSizes: globalSettings.normalizeHeadingSizes,
    showUnorderedListMarkers,
    showOrderedListMarkers,
  }
}

/**
 * 判断是否为分页分界块 (Thematic Break 或显式标记 custom-slides-slide)
 */
export function isPageBreak(node: ISiYuanBlockNode): boolean {
  // 1. 显式属性标记 custom-slides-slide = "true" | "page" | "cover" | "end"
  const slideAttr = node.ial?.[ATTR_PAGE_SLIDE]
  if (slideAttr && (slideAttr === "true" || slideAttr === "page" || slideAttr === "cover" || slideAttr === "end")) {
    return true
  }

  // 2. 原生思源水平分割线块 (ThematicBreak, 思源内核中 type 为 "tb" 或 "NodeThematicBreak", markdown 为 "---" / "***")
  if (
    node.type === "tb"
    || node.type === "thematic-break"
    || node.type === "NodeThematicBreak"
    || node.markdown?.trim() === "---"
    || node.markdown?.trim() === "***"
    || (node.type === "b" && (node.markdown?.trim() === "---" || node.content?.trim() === "---"))
  ) {
    return true
  }

  return false
}

/**
 * 解析页面级属性 (Page Scope，承载于水平分割线或起始块)
 */
export function parsePageAttrs(
  attrs?: Record<string, string> | null,
): { frontmatter: ISlidePageFrontmatter; notes: string } {
  const frontmatter: ISlidePageFrontmatter = {}
  let notes = ""

  if (!attrs) {
    return { frontmatter, notes }
  }

  if (attrs[ATTR_PAGE_LAYOUT]) {
    frontmatter.layout = attrs[ATTR_PAGE_LAYOUT].trim()
    if (frontmatter.layout === "two-cols" && attrs[ATTR_PAGE_HEADER] === undefined) {
      frontmatter.header = false
    }
  }

  if (attrs[ATTR_PAGE_HEADER] !== undefined) {
    const rawHeader = attrs[ATTR_PAGE_HEADER].trim().toLowerCase()
    frontmatter.header = rawHeader !== "false"
  }

  if (attrs[ATTR_PAGE_TRANSITION]) {
    frontmatter.transition = attrs[ATTR_PAGE_TRANSITION].trim()
  }

  const pageTrDuration = normalizeTransitionDuration(attrs[ATTR_PAGE_TRANSITION_DURATION])
  if (pageTrDuration) {
    frontmatter.transitionDuration = pageTrDuration
  }

  if (attrs[ATTR_PAGE_BACKGROUND]) {
    frontmatter.background = attrs[ATTR_PAGE_BACKGROUND].trim()
  }

  if (attrs[ATTR_PAGE_IMAGE]) {
    frontmatter.image = attrs[ATTR_PAGE_IMAGE].trim()
  }

  if (attrs[ATTR_PAGE_CLASS]) {
    frontmatter.class = attrs[ATTR_PAGE_CLASS].trim()
  }

  if (attrs[ATTR_PAGE_SPACING]) {
    frontmatter.spacing = attrs[ATTR_PAGE_SPACING].trim()
  }

  if (attrs[ATTR_PAGE_LAYOUT_RATIO]) {
    frontmatter.layoutRatio = attrs[ATTR_PAGE_LAYOUT_RATIO].trim()
  }

  // 页面级交错入场步长（stagger）："auto" 或毫秒数字，motionStagger 开关关闭时不进模型
  if (attrs[ATTR_PAGE_MOTION_STAGGER] && isFeatureEnabled("motionStagger")) {
    frontmatter.stagger = attrs[ATTR_PAGE_MOTION_STAGGER].trim()
  }

  // chapter 版式章节序号：显式指定优先，否则由 slides-ast-builder 按可见顺序推导
  if (attrs[ATTR_PAGE_CHAPTER_NO]) {
    const chapterNo = parseInt(attrs[ATTR_PAGE_CHAPTER_NO].trim(), 10)
    if (Number.isFinite(chapterNo) && chapterNo > 0) {
      frontmatter.chapterNo = chapterNo
    }
  }

  // versus 对比版式中缝 VS 徽标文案（默认 "VS"）
  if (attrs[ATTR_PAGE_VERSUS_LABEL]) {
    frontmatter.versusLabel = attrs[ATTR_PAGE_VERSUS_LABEL].trim()
  }

  // 页面级动态背景预设与 Ken Burns 推拉（bgMotion 开关关闭时不进模型）
  if (attrs[ATTR_PAGE_BG_MOTION] && isFeatureEnabled("bgMotion")) {
    frontmatter.bgMotion = attrs[ATTR_PAGE_BG_MOTION].trim()
  }
  if (attrs[ATTR_PAGE_BG_KENBURNS] && isFeatureEnabled("bgMotion")) {
    frontmatter.bgKenburns = attrs[ATTR_PAGE_BG_KENBURNS].trim()
  }

  // 页面级 3D 鼠标视差强度（"on" 或 1~10 数字，parallax 开关关闭时不进模型）
  if (attrs[ATTR_PAGE_PARALLAX] && isFeatureEnabled("parallax")) {
    frontmatter.parallax = attrs[ATTR_PAGE_PARALLAX].trim()
  }

  // 页面级卡片风格（"glass" 或 "none"，cardStyle 开关关闭时不进模型）
  if (attrs[ATTR_PAGE_CARD_STYLE] && isFeatureEnabled("cardStyle")) {
    frontmatter.cardStyle = attrs[ATTR_PAGE_CARD_STYLE].trim()
  }

  if (attrs[ATTR_PAGE_MASK]) {
    frontmatter.mask = attrs[ATTR_PAGE_MASK].trim()
  }

  if (attrs[ATTR_PAGE_MASK_RATIO]) {
    frontmatter.maskRatio = attrs[ATTR_PAGE_MASK_RATIO].trim()
  }

  if (attrs[ATTR_PAGE_MASK_STYLE]) {
    frontmatter.maskStyle = attrs[ATTR_PAGE_MASK_STYLE].trim()
  }

  if (attrs[ATTR_PAGE_MASK_INITIAL]) {
    frontmatter.maskInitial = attrs[ATTR_PAGE_MASK_INITIAL].trim()
  }

  if (attrs[ATTR_PAGE_HIDE] !== undefined) {
    const rawHide = attrs[ATTR_PAGE_HIDE].trim().toLowerCase()
    frontmatter.hide = rawHide === "true"
  }

  if (attrs[ATTR_PAGE_NOTES]) {
    notes = attrs[ATTR_PAGE_NOTES].trim()
  }

  // 保留所有其他扩展 custom-slides-* 属性到 frontmatter (如 layoutClass, level, title, hideInToc 等)
  for (const [k, v] of Object.entries(attrs)) {
    if (
      k.startsWith("custom-slides-") &&
      ![
        ATTR_PAGE_LAYOUT,
        ATTR_PAGE_LAYOUT_RATIO,
        ATTR_PAGE_HEADER,
        ATTR_PAGE_MOTION_STAGGER,
        ATTR_PAGE_CHAPTER_NO,
        ATTR_PAGE_VERSUS_LABEL,
        ATTR_PAGE_BG_MOTION,
        ATTR_PAGE_BG_KENBURNS,
        ATTR_PAGE_PARALLAX,
        ATTR_PAGE_CARD_STYLE,
        ATTR_PAGE_MASK,
        ATTR_PAGE_MASK_RATIO,
        ATTR_PAGE_MASK_STYLE,
        ATTR_PAGE_MASK_INITIAL,
        ATTR_PAGE_TRANSITION,
  ATTR_PAGE_TRANSITION_DURATION,
        ATTR_PAGE_BACKGROUND,
        ATTR_PAGE_IMAGE,
        ATTR_PAGE_CLASS,
        ATTR_PAGE_SPACING,
        ATTR_PAGE_NOTES,
        ATTR_PAGE_SLIDE,
        ATTR_PAGE_HIDE,
      ].includes(k)
    ) {
      const propKey = k.replace(/^custom-slides-/, "")
      try {
        frontmatter[propKey] = JSON.parse(v)
      } catch {
        frontmatter[propKey] = v
      }
    }
  }

  return { frontmatter, notes }
}

/**
 * 解析元素动效级属性 (Element Scope，承载于普通内容块)
 */
export function parseElementAttrs(
  attrs?: Record<string, string> | null,
): {
  clicks?: string
  motion?: ISlidesMotionConfig
  anim?: ISlideAnimConfig
  shikiLines?: string
  showLineNumbers?: boolean
  motionPath?: string
  maxHeight?: string
  slot?: "left" | "right" | "default" | string
  align?: TSlideElemAlign
  isNote?: boolean
  isBackground?: boolean
  imageLayout?: "image-left" | "image-right" | string
  style?: string
} {
  const result: {
    clicks?: string
    motion?: ISlidesMotionConfig
    anim?: ISlideAnimConfig
    shikiLines?: string
    showLineNumbers?: boolean
    motionPath?: string
    maxHeight?: string
    slot?: string
    align?: TSlideElemAlign
    isNote?: boolean
    isBackground?: boolean
    imageLayout?: string
    style?: string
  } = {}

  if (!attrs) {
    return result
  }

  // 讲稿备注块识别：命中 custom-slides-note
  const noteAttr = attrs[ATTR_ELEM_NOTE]
  if (noteAttr !== undefined && noteAttr !== null && noteAttr !== "" && noteAttr !== "false" && noteAttr !== "0") {
    result.isNote = true
  }

  // 页面背景图识别：命中 custom-slides-role="background" 或 custom-slides-background="true"
  const roleAttr = attrs[ATTR_ELEM_ROLE]
  const bgAttr = attrs[ATTR_PAGE_BACKGROUND]
  if (roleAttr === ROLE_BACKGROUND || bgAttr === "true" || bgAttr === "1") {
    result.isBackground = true
  }

  // 图左 / 图右图片排版识别：命中 custom-slides-layout="image-left" | "image-right" 或 custom-slides-role
  const layoutAttr = attrs[ATTR_PAGE_LAYOUT]
  if (layoutAttr === ROLE_IMAGE_LEFT || layoutAttr === ROLE_IMAGE_RIGHT) {
    result.imageLayout = layoutAttr
  } else if (roleAttr === ROLE_IMAGE_LEFT || roleAttr === ROLE_IMAGE_RIGHT) {
    result.imageLayout = roleAttr
  }

  const clickAttr = attrs[ATTR_ELEM_CLICK]
  if (clickAttr !== undefined && clickAttr !== null) {
    result.clicks = clickAttr.trim()
  }

  if (attrs[ATTR_ELEM_MOTION] && isElementAnimationEnabled("entrance")) {
    try {
      const parsed = JSON.parse(attrs[ATTR_ELEM_MOTION])
      if (typeof parsed === "object" && parsed !== null) {
        result.motion = {
          preset: parsed.preset || parsed.type || "fade-in",
          ...parsed,
        }
      } else {
        result.motion = { preset: String(parsed).trim() }
      }
    } catch {
      // 容错处理：若非 JSON 则保留字符串预设
      result.motion = { preset: attrs[ATTR_ELEM_MOTION].trim() }
    }
  }

  // 元素级 CSS Motion Path 路径（P2-3）：与 custom-slides-motion 组合使用（preset 任意，路径叠加其上），
  // motionPath 开关关闭时不进模型；motion JSON 内的 path 字段经上方透传等价生效
  if (attrs[ATTR_ELEM_MOTION_PATH] && isFeatureEnabled("motionPath")) {
    result.motionPath = attrs[ATTR_ELEM_MOTION_PATH].trim()
  }

  if (attrs[ATTR_ELEM_ANIM]) {
    const rawAnim = attrs[ATTR_ELEM_ANIM].trim().toLowerCase()
    if (rawAnim && isAnimationEnabled(rawAnim)) {
      let animConfig: ISlideAnimConfig = { type: rawAnim }
      if (attrs[ATTR_ELEM_ANIM_PROPS]) {
        try {
          const parsedProps = JSON.parse(attrs[ATTR_ELEM_ANIM_PROPS])
          if (typeof parsedProps === "object" && parsedProps !== null) {
            animConfig = { ...animConfig, ...parsedProps }
          }
        } catch {
          // 容错兼容分号分隔键值对 (如 duration:1500;decimals:1)
          const parts = attrs[ATTR_ELEM_ANIM_PROPS].split(";")
          for (const part of parts) {
            const [k, v] = part.split(":").map(s => s?.trim())
            if (k && v !== undefined) {
              const num = Number(v)
              ;(animConfig as any)[k] = isNaN(num) ? v : num
            }
          }
        }
      }
      result.anim = animConfig
    }
  }

  if (attrs[ATTR_ELEM_SHIKI_LINES]) {
    result.shikiLines = attrs[ATTR_ELEM_SHIKI_LINES].trim()
  }

  const lineNumAttr = attrs[ATTR_ELEM_LINE_NUMBERS]
  if (lineNumAttr !== undefined && lineNumAttr !== null && lineNumAttr.trim() !== "") {
    const v = lineNumAttr.trim().toLowerCase()
    if (v === "false" || v === "0" || v === "off") {
      result.showLineNumbers = false
    } else if (v === "true" || v === "1" || v === "on") {
      result.showLineNumbers = true
    }
  }

  if (attrs[ATTR_ELEM_MAX_HEIGHT]) {
    result.maxHeight = attrs[ATTR_ELEM_MAX_HEIGHT].trim()
  }

  if (attrs[ATTR_ELEM_SLOT]) {
    result.slot = attrs[ATTR_ELEM_SLOT].trim()
  }

  if (attrs[ATTR_ELEM_ALIGN]) {
    const rawAlign = attrs[ATTR_ELEM_ALIGN].trim().toLowerCase()
    if (rawAlign === "left" || rawAlign === "center" || rawAlign === "right") {
      result.align = rawAlign
    }
  }

  if (attrs.style && attrs.style.trim()) {
    result.style = attrs.style.trim()
  }

  return result
}

export const mapElementAttrs = parseElementAttrs
