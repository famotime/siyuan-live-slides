import { describe, expect, it } from "vitest"
import fs from "fs"
import path from "path"
import { generateStandaloneExportStyles } from "../src/export/standalone-template-styles"
import { generatePdfExportStyles } from "../src/export/pdf-template-styles"
import { getSharedLayoutStyles } from "../src/export/styles/shared-layout-styles"

/**
 * P1-3 主题库扩充子批 1：swiss（瑞士国际主义）/ aurora（极光暗色玻璃）/ luxury（黑金奢华）
 * 覆盖：双端变量组与明暗双态、视口单页覆盖、封面装饰、PDF 变量继承、UI 主题卡与预览
 */

const THEMES = ["swiss", "aurora", "luxury"]
const SANDBOX_PATH = path.resolve(__dirname, "../public/slides-client/index.html")
const standaloneStyles = generateStandaloneExportStyles()
const sandboxHtml = fs.readFileSync(SANDBOX_PATH, "utf-8")
const pdfStyles = generatePdfExportStyles()
const sharedStyles = getSharedLayoutStyles()

describe("主题变量组双端同步（swiss/aurora/luxury）", () => {
  it("standalone 端每套主题具备基础变量组与明暗双态完整变量", () => {
    for (const theme of THEMES) {
      expect(standaloneStyles).toContain(`.slides-theme-${theme},`)
      expect(standaloneStyles).toContain(`[data-slides-theme="${theme}"]`)
      expect(standaloneStyles).toContain(`[data-theme="light"][data-slides-theme="${theme}"]`)
      expect(standaloneStyles).toContain(`[data-theme="dark"][data-slides-theme="${theme}"]`)
    }
    // 每套主题明暗双态均定义 --slide-bg/--slide-text，statement/chapter 反色语义成立
    expect(standaloneStyles).toContain("--slide-bg: #f2f1ec;")
    expect(standaloneStyles).toContain("--slide-bg: #151412;")
    expect(standaloneStyles).toContain("--slide-bg: #0b1026;")
    expect(standaloneStyles).toContain("--slide-bg: #0e0d0b;")
    expect(standaloneStyles).toContain("--slide-accent: #e3221b;")
    expect(standaloneStyles).toContain("--slide-accent: #22d3ee;")
    expect(standaloneStyles).toContain("--slide-accent: #c9a227;")
  })

  it("视口单页明暗覆盖为新主题补齐（页级覆盖文档级模式）", () => {
    for (const theme of THEMES) {
      expect(standaloneStyles).toContain(`.slide-viewport[data-theme="light"].slides-theme-${theme}`)
      expect(standaloneStyles).toContain(`.slide-viewport[data-theme="dark"].slides-theme-${theme}`)
    }
  })

  it("三套主题各带单主题封面装饰（瑞士红方块 / 极光玻璃引用卡 / 黑金饰线）", () => {
    expect(standaloneStyles).toContain(".slides-theme-swiss .layout-cover h1::before")
    expect(standaloneStyles).toContain(".slides-theme-aurora blockquote")
    expect(standaloneStyles).toContain(".slides-theme-luxury .layout-cover h2::before")
    // swiss 封面走纯色平面化（无渐变镂空）
    expect(standaloneStyles).toMatch(/\.slides-theme-swiss \.layout-cover h1 \{[\s\S]*?background: none !important;/)
  })

  it("沙箱内联 CSS 具备同款变量组、明暗双态与装饰", () => {
    for (const theme of THEMES) {
      expect(sandboxHtml).toContain(`.slides-theme-${theme},`)
      expect(sandboxHtml).toContain(`[data-theme="light"] .slides-theme-${theme} {`)
      expect(sandboxHtml).toContain(`[data-theme="dark"] .slides-theme-${theme} {`)
    }
    expect(sandboxHtml).toContain(".slides-theme-swiss .layout-cover h1::before")
    expect(sandboxHtml).toContain(".slides-theme-luxury .layout-cover h2::before")
    expect(sandboxHtml).toMatch(/\.slide-viewport\[data-theme="dark"\]\.slides-theme-luxury,\s*\.slide-viewport\[data-theme="dark"\]\.slides-theme-luxury \{/)
  })
})

describe("PDF 与共享版式变量继承", () => {
  it("PDF 端为三套新主题定义页面变量（反色与 accent 主题感知）", () => {
    for (const theme of THEMES) {
      expect(pdfStyles).toContain(`.pdf-slide-page.slides-theme-${theme} {`)
      expect(pdfStyles).toContain(`.pdf-slide-page.slides-theme-${theme}.theme-dark {`)
    }
    expect(pdfStyles).toMatch(/\.pdf-slide-page\.slides-theme-luxury \{[\s\S]*?--slide-bg: #faf7ef;[\s\S]*?--slide-accent: #a1811f;/)
    expect(pdfStyles).toMatch(/\.pdf-slide-page\.slides-theme-luxury\.theme-dark \{[\s\S]*?--slide-accent: #c9a227;/)
  })

  it("statement/chapter 反色规则继续走 --slide-text/--slide-bg 变量（主题变量组下语义成立）", () => {
    expect(sharedStyles).toMatch(/\.layout-statement,\s*\.layout-statement-container \{[\s\S]*?background: var\(--slide-text, #111110\);/)
    expect(sharedStyles).toMatch(/\.layout-statement,\s*\.layout-statement-container \{[\s\S]*?color: var\(--slide-bg, #ffffff\);/)
  })
})

describe("UI 主题选择卡", () => {
  // RF-038：主题清单出仓至 doc-inspector-options.ts，断言目标随实现迁移
  const docInspectorSrc = fs.readFileSync(path.resolve(__dirname, "../src/ui/components/doc-inspector-options.ts"), "utf-8")
  const scssSrc = fs.readFileSync(path.resolve(__dirname, "../src/index.scss"), "utf-8")

  it("themeOptions 追加三套主题条目（中文 label/desc）", () => {
    expect(docInspectorSrc).toContain("value: 'swiss'")
    expect(docInspectorSrc).toContain("value: 'aurora'")
    expect(docInspectorSrc).toContain("value: 'luxury'")
    expect(docInspectorSrc).toContain("label: '瑞士 swiss'")
    expect(docInspectorSrc).toContain("label: '极光 aurora'")
    expect(docInspectorSrc).toContain("label: '黑金 luxury'")
  })

  it("主题预览卡片为新主题提供配色（index.scss）", () => {
    for (const theme of THEMES) {
      expect(scssSrc).toContain(`&.theme-preview--${theme} {`)
    }
    expect(scssSrc).toContain("#e3221b")
    expect(scssSrc).toContain("#0b1026")
    expect(scssSrc).toContain("#c9a227")
  })
})
