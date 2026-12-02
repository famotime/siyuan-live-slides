/**
 * 将 src/export/theme-tokens.ts 生成的 9 套主题变量 CSS 块同步写入 public/slides-client/index.html，
 * 消除沙箱第 3 份主题变量副本的手工漂移。
 */
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { createServer } from "vite"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, "..")
const sandboxPath = path.join(rootDir, "public/slides-client/index.html")
const presenterScssPath = path.join(rootDir, "src/ui/tab/SlidesPresenterThumbnail.scss")

const START_MARKER = "/* @theme-tokens:start */"
const END_MARKER = "/* @theme-tokens:end */"
const PARADIGM_START_MARKER = "/* @theme-paradigms:start */"
const PARADIGM_END_MARKER = "/* @theme-paradigms:end */"
const PALETTES_START_MARKER = "/* @theme-palettes:start */"
const PALETTES_END_MARKER = "/* @theme-palettes:end */"
const PRESENTER_START_MARKER = "/* @presenter-themes:start */"
const PRESENTER_END_MARKER = "/* @presenter-themes:end */"

function replaceMarkedSection(content, startMarker, endMarker, generated, eol, indent = "    ") {
  const startIdx = content.indexOf(startMarker)
  const endIdx = content.indexOf(endMarker)
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    throw new Error(`未找到 ${startMarker} 标记区间`)
  }
  const before = content.slice(0, startIdx + startMarker.length)
  const after = content.slice(endIdx)
  const normalizedBlock = generated.replace(/\r?\n/g, eol)
  return `${before}${eol}${normalizedBlock}${eol}${indent}${after}`
}

const server = await createServer({
  root: rootDir,
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "silent",
})

try {
  const mod = await server.ssrLoadModule("/src/export/theme-tokens.ts")
  const paradigmMod = await server.ssrLoadModule("/src/export/theme-paradigm-styles.ts")
  const generatedTokens = mod.buildAllSandboxThemeTokensCss()
  const generatedParadigms = paradigmMod.buildThemeParadigmStylesCss("sandbox")
  const generatedPalettes = `        const THEME_PALETTES_MAP = ${JSON.stringify(mod.buildClientThemePalettesMap(), null, 2).replace(/\n/g, "\n        ")}`
  const generatedPresenter = paradigmMod.buildPresenterThumbnailThemesCss()

  const html = fs.readFileSync(sandboxPath, "utf8")
  const htmlEol = html.includes("\r\n") ? "\r\n" : "\n"
  let nextHtml = replaceMarkedSection(html, START_MARKER, END_MARKER, generatedTokens, htmlEol)
  nextHtml = replaceMarkedSection(nextHtml, PARADIGM_START_MARKER, PARADIGM_END_MARKER, generatedParadigms, htmlEol)
  nextHtml = replaceMarkedSection(nextHtml, PALETTES_START_MARKER, PALETTES_END_MARKER, generatedPalettes, htmlEol, "        ")
  fs.writeFileSync(sandboxPath, nextHtml, "utf8")

  const scss = fs.readFileSync(presenterScssPath, "utf8")
  const scssEol = scss.includes("\r\n") ? "\r\n" : "\n"
  const nextScss = replaceMarkedSection(scss, PRESENTER_START_MARKER, PRESENTER_END_MARKER, generatedPresenter, scssEol, "  ")
  fs.writeFileSync(presenterScssPath, nextScss, "utf8")

  console.log("[sync-sandbox-styles] 已同步 9 套主题变量、色板映射与 6 套版式范式至沙箱与演讲者缩略图")
} finally {
  await server.close()
}
