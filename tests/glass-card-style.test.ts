import { describe, expect, it } from "vitest"
import fs from "fs"
import path from "path"
import { parsePageAttrs, parseDocumentConfig, DEFAULT_SLIDES_CONFIG } from "../src/compiler/scope-mapper"
import { getStandaloneClientRuntimeScript } from "../src/export/standalone-client-runtime"
import { getCardGlassStyles, getSharedLayoutStyles } from "../src/export/styles/shared-layout-styles"
import { generateStandaloneExportStyles } from "../src/export/standalone-template-styles"
import { generatePdfExportStyles } from "../src/export/pdf-template-styles"
import { FEATURE_FLAGS, isFeatureEnabled } from "../src/feature-flags/feature-flags"
import {
  ATTR_DOC_CARD_STYLE,
  ATTR_PAGE_CARD_STYLE,
  resolveCardStyle,
  resolveEffectiveCardStyle,
} from "../src/types/slides-protocol"

/**
 * P2-2 玻璃拟态卡片风格测试
 * 覆盖：取值解析（glass/none/未设置）、生效回退链（页面级 > 文档级 > aurora 主题预设）、
 * cardStyle flag 门控（关闭时属性不进模型且 config 显式置 none 压制主题预设）、透传排除、
 * 三端 CSS（半透明底/backdrop-filter/明暗双套/打印与截图静态化）、双端挂类、UI 接线
 */

const SANDBOX_PATH = path.resolve(__dirname, "../public/slides-client/index.html")

describe("卡片风格取值解析与回退链", () => {
  it("resolveCardStyle：glass/none 识别，未设置与非法值返回 null", () => {
    expect(resolveCardStyle("glass")).toBe("glass")
    expect(resolveCardStyle(" GLASS ")).toBe("glass")
    expect(resolveCardStyle("none")).toBe("none")
    expect(resolveCardStyle("off")).toBe("none")
    expect(resolveCardStyle("false")).toBe("none")
    expect(resolveCardStyle("")).toBeNull()
    expect(resolveCardStyle(undefined)).toBeNull()
    expect(resolveCardStyle("acrylic")).toBeNull()
  })

  it("resolveEffectiveCardStyle：页面级显式优先（glass 开 / none 关）", () => {
    expect(resolveEffectiveCardStyle("glass", "none", "tech")).toBe("glass")
    expect(resolveEffectiveCardStyle("none", "glass", "aurora")).toBeNull()
  })

  it("resolveEffectiveCardStyle：页面未设置时回退文档级默认", () => {
    expect(resolveEffectiveCardStyle(undefined, "glass", "tech")).toBe("glass")
    expect(resolveEffectiveCardStyle(undefined, "none", "aurora")).toBeNull()
    expect(resolveEffectiveCardStyle("bogus", "glass", "tech")).toBe("glass")
  })

  it("resolveEffectiveCardStyle：文档级未设置时回退主题预设（aurora 默认 glass）", () => {
    expect(resolveEffectiveCardStyle(undefined, undefined, "aurora")).toBe("glass")
    expect(resolveEffectiveCardStyle(undefined, undefined, "AURORA")).toBe("glass")
    expect(resolveEffectiveCardStyle(undefined, undefined, "swiss")).toBeNull()
    expect(resolveEffectiveCardStyle(undefined, undefined, undefined)).toBeNull()
  })
})

describe("scope-mapper 解析与 cardStyle flag 门控", () => {
  it("页面级 card-style 解析进 frontmatter，文档级解析进 config.cardStyle", () => {
    const { frontmatter } = parsePageAttrs({ [ATTR_PAGE_CARD_STYLE]: "glass" })
    expect(frontmatter.cardStyle).toBe("glass")
    const doc = parseDocumentConfig({ [ATTR_DOC_CARD_STYLE]: "none" })
    expect(doc.cardStyle).toBe("none")
  })

  it("flag 关闭时页面级属性不进模型，config 显式置 none 压制主题预设", () => {
    const original = FEATURE_FLAGS.cardStyle
    try {
      FEATURE_FLAGS.cardStyle = false
      const { frontmatter } = parsePageAttrs({ [ATTR_PAGE_CARD_STYLE]: "glass" })
      expect(frontmatter.cardStyle).toBeUndefined()
      expect(parseDocumentConfig({ [ATTR_DOC_CARD_STYLE]: "glass" }).cardStyle).toBe("none")
      // 无属性文档同样压制（aurora 主题默认 glass 不再生效）
      expect(parseDocumentConfig(null).cardStyle).toBe("none")
      expect(DEFAULT_SLIDES_CONFIG.cardStyle).toBe("")
    } finally {
      FEATURE_FLAGS.cardStyle = original
    }
    expect(isFeatureEnabled("cardStyle")).toBe(true)
  })

  it("透传排除表拦截 card-style 冗余键（kebab 不进 frontmatter）", () => {
    const { frontmatter } = parsePageAttrs({ [ATTR_PAGE_CARD_STYLE]: "glass" })
    expect((frontmatter as Record<string, any>)["card-style"]).toBeUndefined()
  })
})

describe("三端玻璃拟态样式", () => {
  const glassStyles = getCardGlassStyles()
  const standaloneStyles = generateStandaloneExportStyles()
  const pdfStyles = generatePdfExportStyles()
  const sandboxHtml = fs.readFileSync(SANDBOX_PATH, "utf-8")
  const script = getStandaloneClientRuntimeScript()

  it("getCardGlassStyles 限定卡片类块：fact 卡/clover 象限/顶层列表卡片项", () => {
    expect(glassStyles).toContain(".slides-card-glass .fact-stat-card")
    expect(glassStyles).toContain(".slides-card-glass .layout-clover-grid .slide-block:not(.slide-styled-block)")
    expect(glassStyles).toContain(".slides-card-glass :is(.slide-block, .pdf-block) > :is(ul, ol) > li")
    expect(glassStyles).toContain(".slides-card-glass :is(.slide-block, .pdf-block) > div > :is(ul, ol) > li")
    expect(glassStyles).toContain("color-mix(in srgb, var(--slide-bg, #ffffff) 55%, transparent)")
    expect(glassStyles).toContain("backdrop-filter: blur(18px) saturate(165%);")
    expect(glassStyles).toContain("-webkit-backdrop-filter: blur(18px) saturate(165%);")
  })

  it("明暗双套微调：暗色底经嵌套 color-mix 提亮 8%，data-theme 与 theme-dark 双机制覆盖", () => {
    expect(glassStyles).toContain("color-mix(in srgb, color-mix(in srgb, var(--slide-bg, #121214) 92%, #ffffff) 55%, transparent)")
    expect(glassStyles).toContain('[data-theme="dark"] .slides-card-glass .fact-stat-card')
    expect(glassStyles).toContain(".theme-dark .slides-card-glass .fact-stat-card")
  })

  it("slide-styled-block 用户自定义样式经 :not() 排除不冲突", () => {
    expect(glassStyles).toContain(".slide-block:not(.slide-styled-block)")
    expect(glassStyles).not.toContain(".slides-card-glass .slide-block:not(.slide-styled-block),")
  })

  it("打印端 backdrop-filter 显式置 none，半透明底保留", () => {
    expect(glassStyles).toMatch(/@media print \{[\s\S]*?backdrop-filter: none !important;/)
  })

  it("standalone 与 PDF 模板均注入玻璃样式", () => {
    expect(standaloneStyles).toContain("backdrop-filter: blur(18px) saturate(165%)")
    expect(standaloneStyles).toContain(".slides-card-glass .fact-stat-card")
    expect(pdfStyles).toContain("backdrop-filter: blur(18px) saturate(165%)")
    expect(pdfStyles).toContain(".theme-dark .slides-card-glass .fact-stat-card")
  })

  it("standalone 运行时按回退链挂 slides-card-glass 类（页面级 > 文档级 > aurora 预设）", () => {
    expect(script).toContain("function resolveEffectiveCardStyleStandalone(pageRaw, docRaw, theme)")
    expect(script).toMatch(/resolveEffectiveCardStyleStandalone\(\s*slide\.frontmatter\?\.cardStyle,\s*data\.config && data\.config\.cardStyle,\s*data\.config && data\.config\.theme,/)
    expect(script).toContain('container.classList.add("slides-card-glass")')
  })

  it("沙箱具备同款内联 CSS、cardStyleClass 计算属性与截图静态化", () => {
    expect(sandboxHtml).toContain("function resolveCardStyleLocal(v)")
    expect(sandboxHtml).toContain("const cardStyleClass = computed(() => {")
    expect(sandboxHtml).toContain('"slides-card-glass"')
    expect(sandboxHtml).toContain("bgMotionClass, parallaxClass, cardStyleClass]")
    // 截图导出静态化：is-capturing 下关闭 backdrop-filter
    expect(sandboxHtml).toContain(".is-capturing .slides-card-glass .fact-stat-card")
    expect(sandboxHtml).toContain(".is-capturing .slides-card-glass .layout-clover-grid .slide-block:not(.slide-styled-block)")
    expect(sandboxHtml).toContain(".slides-card-glass :is(.slide-block, .pdf-block) > div > :is(ul, ol) > li")
  })

  it("getSharedLayoutStyles 不包含玻璃样式（独立函数便于三端按需注入）", () => {
    expect(getSharedLayoutStyles()).not.toContain("slides-card-glass")
  })
})

describe("UI 入口接线", () => {
  // RF-039：四张页面动效卡拆分至 PageMotionCards.vue，断言目标随实现迁移
  const motionCardsSrc = fs.readFileSync(path.resolve(__dirname, "../src/ui/components/PageMotionCards.vue"), "utf-8")
  const dockViewSrc = fs.readFileSync(path.resolve(__dirname, "../src/ui/dock/SlidesInspectorDockView.vue"), "utf-8")

  it("页面检查器提供卡片风格三态选择（跟随主题/玻璃拟态/关闭），受 cardStyle flag 控制", () => {
    expect(motionCardsSrc).toContain("v-if=\"isCardStyleEnabled\"")
    expect(motionCardsSrc).toContain("const isCardStyleEnabled = computed(() => isFeatureEnabled('cardStyle'))")
    expect(motionCardsSrc).toContain("@click=\"$emit('update:pageCardStyle', 'glass')\"")
    expect(motionCardsSrc).toContain("@click=\"$emit('update:pageCardStyle', 'none')\"")
    expect(motionCardsSrc).toContain("@click=\"$emit('update:pageCardStyle', '')\"")
  })

  it("Dock 视图接线页面属性读写与事件回传", () => {
    const dockStateSrc = fs.readFileSync(path.resolve(__dirname, "../src/ui/dock/useDockInspectorState.ts"), "utf-8")
    expect(dockViewSrc).toContain(":page-card-style=\"pageCardStyle\"")
    expect(dockViewSrc).toContain("@update:page-card-style=\"onCardStyleChange\"")
    expect(dockViewSrc).toContain("savePageAttr(ATTR_PAGE_CARD_STYLE, val)")
    expect(dockStateSrc).toContain("const pageCardStyle = computed(() => activeBlockAttrs.value[ATTR_PAGE_CARD_STYLE] || '')")
  })
})
