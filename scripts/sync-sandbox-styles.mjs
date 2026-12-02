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

const START_MARKER = "/* @theme-tokens:start */"
const END_MARKER = "/* @theme-tokens:end */"

const server = await createServer({
  root: rootDir,
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "silent",
})

try {
  const mod = await server.ssrLoadModule("/src/export/theme-tokens.ts")
  const generated = mod.buildAllSandboxThemeTokensCss()
  const html = fs.readFileSync(sandboxPath, "utf8")
  const startIdx = html.indexOf(START_MARKER)
  const endIdx = html.indexOf(END_MARKER)
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    throw new Error("未找到 public/slides-client/index.html 中的 @theme-tokens 标记区间")
  }
  const before = html.slice(0, startIdx + START_MARKER.length)
  const after = html.slice(endIdx)
  const eol = html.includes("\r\n") ? "\r\n" : "\n"
  const normalizedBlock = generated.replace(/\r?\n/g, eol)
  const nextHtml = `${before}${eol}${normalizedBlock}${eol}    ${after}`
  fs.writeFileSync(sandboxPath, nextHtml, "utf8")
  console.log("[sync-sandbox-styles] 已同步 9 套主题变量至 public/slides-client/index.html")
} finally {
  await server.close()
}
