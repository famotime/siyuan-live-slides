import { describe, expect, it } from "vitest"
import fs from "node:fs"
import path from "node:path"
import { generateStandaloneExportStyles } from "../src/export/standalone-template-styles"
import { generatePdfExportStyles } from "../src/export/pdf-template-styles"
import { buildThemeParadigmStylesCss, buildPresenterThumbnailThemesCss } from "../src/export/theme-paradigm-styles"
import { buildClientThemePalettesMap, THEME_TOKENS } from "../src/export/theme-tokens"
import { getSlideRenderingSection } from "../src/export/standalone-runtime-sections/slide-rendering"

const SIX_THEMES = ["swiss", "aurora", "luxury", "oriental", "chalkboard", "blueprint"] as const
const SANDBOX_PATH = path.resolve(__dirname, "../public/slides-client/index.html")
const PRESENTER_SCSS_PATH = path.resolve(__dirname, "../src/ui/tab/SlidesPresenterThumbnail.scss")
const INDEX_SCSS_PATH = path.resolve(__dirname, "../src/index.scss")
const DOCK_VIEW_PATH = path.resolve(__dirname, "../src/ui/dock/SlidesInspectorDockView.vue")

describe("后 6 套主题全面版式范式与跨端一致性", () => {
  const standaloneCss = generateStandaloneExportStyles()
  const pdfCss = generatePdfExportStyles()
  const sandboxHtml = fs.readFileSync(SANDBOX_PATH, "utf-8")
  const presenterScss = fs.readFileSync(PRESENTER_SCSS_PATH, "utf-8")
  const indexScss = fs.readFileSync(INDEX_SCSS_PATH, "utf-8")
  const dockViewSrc = fs.readFileSync(DOCK_VIEW_PATH, "utf-8")

  it("sandbox 与 presenter 缩略图的自动同步标记区与单一来源生成器严格一致", () => {
    const extractMarked = (content: string, start: string, end: string) => {
      const s = content.indexOf(start)
      const e = content.indexOf(end)
      expect(s).toBeGreaterThan(-1)
      expect(e).toBeGreaterThan(s)
      return content.slice(s + start.length, e).replace(/\r?\n/g, "\n").trim()
    }

    const sandboxParadigms = extractMarked(sandboxHtml, "/* @theme-paradigms:start */", "/* @theme-paradigms:end */")
    expect(sandboxParadigms).toBe(buildThemeParadigmStylesCss("sandbox").replace(/\r?\n/g, "\n").trim())

    const presenterThemes = extractMarked(presenterScss, "/* @presenter-themes:start */", "/* @presenter-themes:end */")
    expect(presenterThemes).toBe(buildPresenterThumbnailThemesCss().replace(/\r?\n/g, "\n").trim())
  })

  it("后 6 套主题在 standalone / sandbox / pdf / presenter 四大端均具备首标题、卡片分栏、引用、表格、列表与分割线规则", () => {
    const targets = [
      { name: "standalone", css: standaloneCss, block: ".slide-block" },
      { name: "sandbox", css: sandboxHtml, block: ".slide-block" },
      { name: "pdf", css: pdfCss, block: ".pdf-block" },
      { name: "presenter", css: presenterScss, block: ".slide-block" },
    ]

    for (const t of targets) {
      for (const theme of SIX_THEMES) {
        expect(t.css, `${t.name} 缺少 ${theme} 首标题规则`).toContain(`.slides-theme-${theme}`)
        expect(t.css, `${t.name} 缺少 ${theme} 首标题选择器`).toContain(`${theme === "pdf" ? `.pdf-slide-page.slides-theme-${theme}:not(.layout-cover)` : `.slides-theme-${theme}`} `)
        expect(t.css, `${t.name} 缺少 ${theme} fact 卡片样式`).toContain(`.slides-theme-${theme} .fact-stat-card`)
        expect(t.css, `${t.name} 缺少 ${theme} blockquote 样式`).toContain(`.slides-theme-${theme} blockquote`)
        expect(t.css, `${t.name} 缺少 ${theme} table 样式`).toContain(`.slides-theme-${theme} table`)
        expect(t.css, `${t.name} 缺少 ${theme} hr 样式`).toContain(`.slides-theme-${theme} hr`)
        expect(t.css, `${t.name} 缺少 ${theme} 子标题重置规则`).toContain(`${t.block}:not(:first-child):not(.slides-page-first-heading-block)`)
      }
      // 特色结构规则抽查
      expect(t.css).toContain(".layout-cover h1::before")
      expect(t.css).toContain("align-items: flex-start !important;")
      expect(t.css).toContain("background-size: 28px 28px;")
      expect(t.css).toContain("border-bottom: 2.5px dashed var(--slide-accent) !important;")
      expect(t.css).toContain("border-top: 1.5px solid var(--slide-accent) !important;")
      expect(t.css).toContain("border-left: 5px solid var(--slide-accent) !important;")
    }
  })

  it("检查器主题缩略卡 (index.scss) 为后 6 套主题绘制专属版式微缩特征", () => {
    expect(indexScss).toMatch(/\.theme-preview--swiss[\s\S]*?border-top:\s*3px solid #e3221b;/)
    expect(indexScss).toMatch(/\.theme-preview--aurora[\s\S]*?border-color:\s*rgba\(34, 211, 238, 0\.45\);/)
    expect(indexScss).toMatch(/\.theme-preview--luxury[\s\S]*?align-items:\s*center;/)
    expect(indexScss).toMatch(/\.theme-preview--oriental[\s\S]*?border-left:\s*2\.5px solid #c13b2a;/)
    expect(indexScss).toMatch(/\.theme-preview--chalkboard[\s\S]*?border:\s*1\.5px dashed rgba\(255, 216, 102, 0\.58\);/)
    expect(indexScss).toMatch(/\.theme-preview--blueprint[\s\S]*?background-size:\s*7px 7px;/)
  })

  it("自定义背景下的主题色板映射表覆盖全部 9 套主题且无 tech 串色泄漏", () => {
    const palettesMap = buildClientThemePalettesMap()
    for (const id of ["tech", "seriph", "apple-basic", ...SIX_THEMES] as const) {
      expect(palettesMap[id].light).toEqual(THEME_TOKENS[id].light)
      expect(palettesMap[id].dark).toEqual(THEME_TOKENS[id].dark)
    }

    const renderingSection = getSlideRenderingSection()
    expect(renderingSection).toContain("SLIDES_THEME_PALETTES")
    expect(sandboxHtml).toContain("THEME_PALETTES_MAP")
    expect(sandboxHtml).toContain('"luxury"')
    expect(sandboxHtml).toContain("#c9a227")
    expect(sandboxHtml).toContain('"blueprint"')
    expect(sandboxHtml).toContain("#f7c948")
  })

  it("Dock 视图选中主题时联动调用 onUpdateDocTheme 保存主题与配套背景", () => {
    expect(dockViewSrc).toContain('@update:doc-theme="onUpdateDocTheme($event)"')
    expect(dockViewSrc).toContain("getThemeDefaultBackground")
    expect(dockViewSrc).toContain("[ATTR_DOC_THEME]: theme")
    expect(dockViewSrc).toContain("[ATTR_DOC_BACKGROUND]: getThemeDefaultBackground(theme)")
  })
})
