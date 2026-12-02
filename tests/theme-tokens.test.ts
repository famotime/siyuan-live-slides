import { describe, expect, it } from "vitest"
import fs from "fs"
import path from "path"
import {
  EXPORT_THEME_IDS,
  THEME_TOKENS,
  buildAllSandboxThemeTokensCss,
  buildPdfThemeVariablesCss,
  buildStandaloneThemeVariablesCss,
  buildStandaloneViewportThemeOverridesCss,
} from "../src/export/theme-tokens"
import { generateStandaloneExportStyles } from "../src/export/standalone-template-styles"
import { generatePdfExportStyles } from "../src/export/pdf-template-styles"

describe("theme-tokens (双端 9 套主题色板与字体栈单一来源)", () => {
  it("应完整覆盖 9 套主题，且每套具备字体栈、基础强调色与 light/dark 全量变量", () => {
    expect(EXPORT_THEME_IDS).toEqual([
      "tech",
      "seriph",
      "apple-basic",
      "swiss",
      "aurora",
      "luxury",
      "oriental",
      "chalkboard",
      "blueprint",
    ])

    for (const id of EXPORT_THEME_IDS) {
      const token = THEME_TOKENS[id]
      expect(token).toBeDefined()
      expect(token.fontFamily.length).toBeGreaterThan(10)
      expect(token.baseAccent).toBeTruthy()
      expect(token.baseAccentSecondary).toBeTruthy()
      for (const mode of ["light", "dark"] as const) {
        const palette = token[mode]
        expect(palette.bg).toBeTruthy()
        expect(palette.text).toBeTruthy()
        expect(palette.textSecondary).toBeTruthy()
        expect(palette.codeBg).toBeTruthy()
        expect(palette.codeBorder).toBeTruthy()
        expect(palette.accent).toBeTruthy()
        expect(palette.accentSecondary).toBeTruthy()
        expect(palette.cardBg).toBeTruthy()
        expect(palette.cardBorder).toBeTruthy()
        expect(palette.cardShadow).toBeTruthy()
      }
    }
  })

  it("双端导出的字体栈与明暗核心色板均派生自 THEME_TOKENS（含 PDF 端 aurora/chalkboard 补齐 Noto Sans SC）", () => {
    const standaloneCss = generateStandaloneExportStyles()
    const pdfCss = generatePdfExportStyles()

    expect(THEME_TOKENS.aurora.fontFamily).toContain('"Noto Sans SC"')
    expect(THEME_TOKENS.chalkboard.fontFamily).toContain('"Noto Sans SC"')

    for (const id of EXPORT_THEME_IDS) {
      const token = THEME_TOKENS[id]
      expect(standaloneCss).toContain(`--slide-font: ${token.fontFamily};`)
      expect(standaloneCss).toContain(`--slide-bg: ${token.light.bg};`)
      expect(standaloneCss).toContain(`--slide-bg: ${token.dark.bg};`)
      expect(standaloneCss).toContain(`--slide-text: ${token.light.text} !important;`)
      expect(standaloneCss).toContain(`--slide-text: ${token.dark.text} !important;`)

      expect(pdfCss).toContain(`font-family: ${token.fontFamily};`)
      expect(pdfCss).toContain(`background: ${token.light.bg};`)
      expect(pdfCss).toContain(`background: ${token.dark.bg};`)
      expect(pdfCss).toContain(`color: ${token.light.text};`)
      expect(pdfCss).toContain(`color: ${token.dark.text};`)
    }
  })

  it("buildStandaloneThemeVariablesCss / buildStandaloneViewportThemeOverridesCss / buildPdfThemeVariablesCss 无 undefined 泄漏", () => {
    const overrides = buildStandaloneViewportThemeOverridesCss()
    expect(overrides).not.toContain("undefined")
    for (const id of EXPORT_THEME_IDS) {
      expect(buildStandaloneThemeVariablesCss(id)).not.toContain("undefined")
      expect(buildPdfThemeVariablesCss(id)).not.toContain("undefined")
    }
  })

  it("PDF 端全部 9 套主题（含 tech/seriph/apple-basic）均注入 --slide-bg/--slide-text/--slide-accent", () => {
    for (const id of EXPORT_THEME_IDS) {
      const css = buildPdfThemeVariablesCss(id)
      const token = THEME_TOKENS[id]
      expect(css).toContain(`--slide-bg: ${token.light.bg};`)
      expect(css).toContain(`--slide-text: ${token.light.text};`)
      expect(css).toContain(`--slide-accent: ${token.light.accent};`)
      expect(css).toContain(`--slide-bg: ${token.dark.bg};`)
      expect(css).toContain(`--slide-text: ${token.dark.text};`)
      expect(css).toContain(`--slide-accent: ${token.dark.accent};`)
    }
  })

  it("沙箱 public/slides-client/index.html 中的 @theme-tokens 块与 buildAllSandboxThemeTokensCss() 严格一致", () => {
    const sandboxPath = path.resolve(__dirname, "../public/slides-client/index.html")
    const html = fs.readFileSync(sandboxPath, "utf8")
    const startMarker = "/* @theme-tokens:start */"
    const endMarker = "/* @theme-tokens:end */"
    const startIdx = html.indexOf(startMarker)
    const endIdx = html.indexOf(endMarker)
    expect(startIdx).toBeGreaterThan(-1)
    expect(endIdx).toBeGreaterThan(startIdx)
    const extracted = html
      .slice(startIdx + startMarker.length, endIdx)
      .replace(/\r?\n/g, "\n")
      .trim()
    const expected = buildAllSandboxThemeTokensCss().replace(/\r?\n/g, "\n").trim()
    expect(extracted).toBe(expected)
  })
})
