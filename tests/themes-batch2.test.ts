import { describe, expect, it } from "vitest"
import fs from "fs"
import path from "path"
import { generateStandaloneExportStyles } from "../src/export/standalone-template-styles"
import { generatePdfExportStyles } from "../src/export/pdf-template-styles"

/**
 * P1-3 主题库扩充子批 2：oriental（水墨宣纸）/ chalkboard（黑板手写）/ blueprint（蓝图工程）
 * 与子批 1 同构：双端变量组、明暗双态、视口单页覆盖、单主题装饰、PDF 变量继承、UI 主题卡
 */

const THEMES = ["oriental", "chalkboard", "blueprint"]
const SANDBOX_PATH = path.resolve(__dirname, "../public/slides-client/index.html")
const standaloneStyles = generateStandaloneExportStyles()
const sandboxHtml = fs.readFileSync(SANDBOX_PATH, "utf-8")
const pdfStyles = generatePdfExportStyles()

describe("主题变量组双端同步（oriental/chalkboard/blueprint）", () => {
  it("standalone 端每套主题具备基础变量组与明暗双态完整变量", () => {
    for (const theme of THEMES) {
      expect(standaloneStyles).toContain(`.slides-theme-${theme},`)
      expect(standaloneStyles).toContain(`[data-slides-theme="${theme}"]`)
      expect(standaloneStyles).toContain(`[data-theme="light"][data-slides-theme="${theme}"]`)
      expect(standaloneStyles).toContain(`[data-theme="dark"][data-slides-theme="${theme}"]`)
    }
    // 蓝本色板抽查：宣纸米 / 板绿 / 蓝图深蓝
    expect(standaloneStyles).toContain("--slide-bg: #f7f3e9;")
    expect(standaloneStyles).toContain("--slide-bg: #2a3b33;")
    expect(standaloneStyles).toContain("--slide-bg: #0f2a43;")
    // accent 抽查：朱砂 / 粉笔黄 / 标注黄
    expect(standaloneStyles).toContain("--slide-accent: #c13b2a;")
    expect(standaloneStyles).toContain("--slide-accent: #ffd866;")
    expect(standaloneStyles).toContain("--slide-accent: #f7c948;")
  })

  it("视口单页明暗覆盖为新主题补齐（页级覆盖文档级模式）", () => {
    for (const theme of THEMES) {
      expect(standaloneStyles).toContain(`.slide-viewport[data-theme="light"].slides-theme-${theme}`)
      expect(standaloneStyles).toContain(`.slide-viewport[data-theme="dark"].slides-theme-${theme}`)
    }
  })

  it("三套主题各带单主题封面装饰（朱砂印章 / 粉笔虚线 / 标注黄角线）", () => {
    expect(standaloneStyles).toContain(".slides-theme-oriental .layout-cover h1::after")
    expect(standaloneStyles).toMatch(/\.slides-theme-chalkboard \.layout-cover h1 \{[\s\S]*?text-decoration-style: dashed;/)
    expect(standaloneStyles).toMatch(/\.slides-theme-blueprint \.layout-cover h1 \{[\s\S]*?border-left: 4px solid var\(--slide-accent\);/)
  })

  it("沙箱内联 CSS 具备同款变量组、明暗双态与装饰", () => {
    for (const theme of THEMES) {
      expect(sandboxHtml).toContain(`.slides-theme-${theme},`)
      expect(sandboxHtml).toContain(`[data-theme="light"] .slides-theme-${theme} {`)
      expect(sandboxHtml).toContain(`[data-theme="dark"] .slides-theme-${theme} {`)
    }
    expect(sandboxHtml).toContain(".slides-theme-oriental .layout-cover h1::after")
    expect(sandboxHtml).toContain(".slides-theme-blueprint .layout-cover h1 {")
  })
})

describe("PDF 端变量继承", () => {
  it("PDF 端为三套新主题定义页面变量（反色与 accent 主题感知）", () => {
    for (const theme of THEMES) {
      expect(pdfStyles).toContain(`.pdf-slide-page.slides-theme-${theme} {`)
      expect(pdfStyles).toContain(`.pdf-slide-page.slides-theme-${theme}.theme-dark {`)
    }
    expect(pdfStyles).toMatch(/\.pdf-slide-page\.slides-theme-oriental \{[\s\S]*?--slide-accent: #c13b2a;/)
    expect(pdfStyles).toMatch(/\.pdf-slide-page\.slides-theme-blueprint\.theme-dark \{[\s\S]*?--slide-accent: #f7c948;/)
  })
})

describe("UI 主题选择卡", () => {
  // RF-038：主题清单出仓至 doc-inspector-options.ts，断言目标随实现迁移
  const docInspectorSrc = fs.readFileSync(path.resolve(__dirname, "../src/ui/components/doc-inspector-options.ts"), "utf-8")
  const scssSrc = fs.readFileSync(path.resolve(__dirname, "../src/index.scss"), "utf-8")

  it("themeOptions 追加三套主题条目（中文 label/desc）", () => {
    expect(docInspectorSrc).toContain("value: 'oriental'")
    expect(docInspectorSrc).toContain("value: 'chalkboard'")
    expect(docInspectorSrc).toContain("value: 'blueprint'")
    expect(docInspectorSrc).toContain("label: '水墨 oriental'")
    expect(docInspectorSrc).toContain("label: '黑板 chalkboard'")
    expect(docInspectorSrc).toContain("label: '蓝图 blueprint'")
  })

  it("主题预览卡片为新主题提供配色（index.scss）", () => {
    for (const theme of THEMES) {
      expect(scssSrc).toContain(`&.theme-preview--${theme} {`)
    }
    expect(scssSrc).toContain("#f7f3e9")
    expect(scssSrc).toContain("#2a3b33")
    expect(scssSrc).toContain("#0f2a43")
  })

  it("主题枚举累计达 9 套（通用 3 + 风格 6）", () => {
    const allThemes = [...THEMES, "swiss", "aurora", "luxury"]
    const combined = standaloneStyles + sandboxHtml
    for (const theme of allThemes) {
      expect(combined).toContain(`.slides-theme-${theme}`)
    }
  })
})
