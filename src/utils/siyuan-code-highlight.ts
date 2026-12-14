/**
 * 思源笔记代码块高亮与主题样式复用工具
 *
 * 职责：
 * 1. 读取思源宿主配置（亮/暗代码块主题名、代码字体族、Protyle 资源根路径）；
 * 2. 懒加载思源内置 highlight.js（含 third-languages.js）；
 * 3. 拉取并转换思源 hljs 主题 CSS：保留语法 token 配色与前景文字色，剥离容器背景色与固定内边距，
 *    并按亮/暗作用域隔离（确保混合亮暗页/多端视图互不串色）；
 * 4. 跨行 HTML <span> 栈平衡切分，保障逐行容器（.code-line）与聚光高亮在多行注释/字符串下 DOM 完整；
 * 5. 提供轻量化无宿主兜底高亮（正确区分 markdown / plaintext / 代码语言）。
 */

export interface ISiYuanCodeBlockMeta {
  codeBlockThemeLight: string
  codeBlockThemeDark: string
  codeBlockFontFamily: string
  protyleCdn: string
}

export interface ISiYuanCodeThemeBundle {
  hljs: any
  meta: ISiYuanCodeBlockMeta
  lightCss: string
  darkCss: string
  combinedCss: string
}

const DEFAULT_PROTYLE_CDN = "/stage/protyle"
const DEFAULT_LIGHT_THEME = "default"
const DEFAULT_DARK_THEME = "github-dark"
const HLJS_VERSION = "11.12.0"
const HLJS_THIRD_VERSION = "2.0.1"
const DEFAULT_CODE_FONT_FALLBACK =
  '"JetBrains Mono", Consolas, "Liberation Mono", Menlo, Courier, monospace'

const cssTextCache = new Map<string, string>()
let hljsLoadPromise: Promise<any> | null = null

export function escapeCodeTextHtml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

/**
 * 读取思源宿主当前代码块主题、字体族与资源根路径
 */
export function detectSiYuanCodeBlockMeta(): ISiYuanCodeBlockMeta {
  const g = typeof window !== "undefined" ? (window as any) : undefined
  let appearance = g?.siyuan?.config?.appearance
  let system = g?.siyuan?.config?.system
  if (!appearance && g?.parent && g.parent !== g) {
    try {
      appearance = g.parent?.siyuan?.config?.appearance
      system = g.parent?.siyuan?.config?.system
    } catch {
      // 跨域iframe忽略
    }
  }

  let codeBlockFontFamily = ""
  if (typeof document !== "undefined" && typeof getComputedStyle === "function") {
    const readFontVar = (doc: Document): string => {
      const st = getComputedStyle(doc.documentElement)
      return (
        st.getPropertyValue("--b3-font-family-editor-code").trim() ||
        st.getPropertyValue("--b3-font-family-code").trim()
      )
    }
    codeBlockFontFamily = readFontVar(document)
    if (!codeBlockFontFamily && g?.parent && g.parent !== g) {
      try {
        codeBlockFontFamily = readFontVar(g.parent.document)
      } catch {
        // 跨域忽略
      }
    }
  }

  const rawCdn = typeof system?.protyleCdn === "string" && system.protyleCdn.trim()
    ? system.protyleCdn.trim().replace(/\/+$/, "")
    : DEFAULT_PROTYLE_CDN

  return {
    codeBlockThemeLight: String(appearance?.codeBlockThemeLight || DEFAULT_LIGHT_THEME).trim() || DEFAULT_LIGHT_THEME,
    codeBlockThemeDark: String(appearance?.codeBlockThemeDark || DEFAULT_DARK_THEME).trim() || DEFAULT_DARK_THEME,
    codeBlockFontFamily: codeBlockFontFamily || DEFAULT_CODE_FONT_FALLBACK,
    protyleCdn: rawCdn,
  }
}

/**
 * 获取当前窗口（或同源父窗口）已加载的思源 highlight.js 实例
 */
export function getLoadedSiYuanHljs(): any | null {
  const g = typeof globalThis !== "undefined" ? (globalThis as any) : undefined
  if (g?.hljs && typeof g.hljs.highlight === "function") {
    return g.hljs
  }
  if (typeof window !== "undefined") {
    const w = window as any
    if (w.hljs && typeof w.hljs.highlight === "function") return w.hljs
    if (w.parent && w.parent !== w) {
      try {
        if (w.parent.hljs && typeof w.parent.hljs.highlight === "function") {
          return w.parent.hljs
        }
      } catch {
        // 跨域忽略
      }
    }
  }
  return null
}

function loadScriptOnce(src: string, id: string): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve()
  const existing = document.getElementById(id) as HTMLScriptElement | null
  if (existing) {
    if (existing.dataset.loaded === "true") return Promise.resolve()
    return new Promise((resolve) => {
      existing.addEventListener("load", () => resolve(), { once: true })
      existing.addEventListener("error", () => resolve(), { once: true })
    })
  }
  return new Promise((resolve) => {
    const script = document.createElement("script")
    script.id = id
    script.src = src
    script.async = false
    script.onload = () => {
      script.dataset.loaded = "true"
      resolve()
    }
    script.onerror = () => resolve()
    document.head.appendChild(script)
  })
}

/**
 * 按需加载思源内置 highlight.js 与第三方语言扩展
 */
export async function ensureSiYuanHljsLoaded(protyleCdn = DEFAULT_PROTYLE_CDN): Promise<any | null> {
  const loaded = getLoadedSiYuanHljs()
  if (loaded) return loaded
  if (typeof document === "undefined") return null

  if (!hljsLoadPromise) {
    const cdn = (protyleCdn || DEFAULT_PROTYLE_CDN).replace(/\/+$/, "")
    hljsLoadPromise = (async () => {
      await loadScriptOnce(
        `${cdn}/js/highlight.js/highlight.min.js?v=${HLJS_VERSION}`,
        "slides-siyuan-hljs-script",
      )
      if (getLoadedSiYuanHljs()) {
        await loadScriptOnce(
          `${cdn}/js/highlight.js/third-languages.js?v=${HLJS_THIRD_VERSION}`,
          "slides-siyuan-hljs-third-script",
        )
      }
      return getLoadedSiYuanHljs()
    })()
  }
  return hljsLoadPromise
}

/**
 * 清理样式声明块：针对容器级 .code-block / .hljs / code.hljs 规则，
 * 剥离 background 与 padding/overflow/display 覆盖，仅保留文字前景色等安全属性。
 */
function stripContainerOverrides(declText: string, stripBackground: boolean, stripBoxProps: boolean): string {
  const decls = declText
    .split(";")
    .map(d => d.trim())
    .filter(Boolean)
    .filter((decl) => {
      const colonIdx = decl.indexOf(":")
      if (colonIdx === -1) return false
      const prop = decl.slice(0, colonIdx).trim().toLowerCase()
      if (stripBackground && (prop === "background" || prop === "background-color" || prop === "background-image")) {
        return false
      }
      if (
        stripBoxProps &&
        (prop === "padding" ||
          prop === "padding-left" ||
          prop === "padding-right" ||
          prop === "padding-top" ||
          prop === "padding-bottom" ||
          prop === "display" ||
          prop === "overflow" ||
          prop === "overflow-x" ||
          prop === "overflow-y")
      ) {
        return false
      }
      return true
    })
  return decls.join(";")
}

/**
 * 将思源 highlight.js 主题样式文本（如 github-dark.min.css）改写为带作用域与容器安全适配的 CSS：
 * - `.code-block` 映射为 `pre.shiki-container, pre.pdf-code, pre.code-block` 并剥离其 background（保留幻灯片主题 --slide-code-bg）
 * - `pre code.hljs` / `code.hljs` 剥离 padding/display/overflow-x，不破坏紧凑左边界与行容器布局
 * - 所有规则附加作用域前缀（如 `[data-theme="dark"]` / `.theme-dark`），避免亮暗页面串色
 */
export function scopeSiYuanHljsThemeCss(rawCss: string, scopeSelectors: string[]): string {
  if (!rawCss || typeof rawCss !== "string" || !scopeSelectors.length) return ""

  // 去掉注释并规整空白
  const cleaned = rawCss.replace(/\/\*[\s\S]*?\*\//g, "").trim()
  if (!cleaned) return ""

  const out: string[] = []
  let idx = 0
  const len = cleaned.length

  while (idx < len) {
    const openBrace = cleaned.indexOf("{", idx)
    if (openBrace === -1) break
    const rawSelector = cleaned.slice(idx, openBrace).trim()
    // 跳过 @charset / @import 等带分号前置指令
    if (rawSelector.startsWith("@") && !rawSelector.startsWith("@media")) {
      const closeBrace = cleaned.indexOf("}", openBrace + 1)
      idx = closeBrace === -1 ? len : closeBrace + 1
      continue
    }

    // 找匹配的闭括号（支持简单 @media 嵌套）
    let depth = 1
    let cursor = openBrace + 1
    while (cursor < len && depth > 0) {
      if (cleaned[cursor] === "{") depth++
      else if (cleaned[cursor] === "}") depth--
      cursor++
    }
    const rawBody = cleaned.slice(openBrace + 1, cursor - 1).trim()
    idx = cursor

    if (!rawSelector || !rawBody) continue
    if (rawSelector.startsWith("@media")) {
      const inner = scopeSiYuanHljsThemeCss(rawBody, scopeSelectors)
      if (inner) out.push(`${rawSelector}{${inner}}`)
      continue
    }

    const selectors = rawSelector
      .split(",")
      .map(s => s.trim())
      .filter(Boolean)

    const isContainerRule = selectors.some(
      s => s === ".code-block" || s === ".hljs" || s === "pre.hljs" || s === "pre code.hljs" || s === "code.hljs",
    )
    const isCodeResetRule = selectors.every(s => s === "pre code.hljs" || s === "code.hljs")

    const processedBody = stripContainerOverrides(
      rawBody,
      isContainerRule,
      isCodeResetRule || isContainerRule,
    )
    if (!processedBody) continue

    const expandedSelectors: string[] = []
    for (const sel of selectors) {
      if (sel === ".code-block" || sel === ".hljs") {
        for (const scope of scopeSelectors) {
          expandedSelectors.push(
            `${scope} pre.shiki-container`,
            `${scope} pre.pdf-code`,
            `${scope} pre.code-block`,
          )
        }
      } else if (sel === "pre code.hljs" || sel === "code.hljs") {
        for (const scope of scopeSelectors) {
          expandedSelectors.push(`${scope} pre.shiki-container code`, `${scope} pre.pdf-code code`)
        }
      } else {
        for (const scope of scopeSelectors) {
          expandedSelectors.push(`${scope} ${sel}`)
        }
      }
    }

    if (expandedSelectors.length > 0) {
      out.push(`${expandedSelectors.join(",")}{${processedBody}}`)
    }
  }

  return out.join("\n")
}

async function fetchRawHljsThemeCss(protyleCdn: string, themeName: string): Promise<string> {
  const safeTheme = (themeName || DEFAULT_LIGHT_THEME).trim()
  const cdn = (protyleCdn || DEFAULT_PROTYLE_CDN).replace(/\/+$/, "")
  const url = `${cdn}/js/highlight.js/styles/${encodeURIComponent(safeTheme)}.min.css?v=${HLJS_VERSION}`
  if (cssTextCache.has(url)) {
    return cssTextCache.get(url) || ""
  }
  if (typeof fetch !== "function") return ""
  try {
    const resp = await fetch(url, { credentials: "include" })
    if (!resp.ok) return ""
    const text = await resp.text()
    cssTextCache.set(url, text)
    return text
  } catch {
    return ""
  }
}

/**
 * 获取已缓存（同步可用）的思源亮/暗代码块主题样式 CSS（无网络请求）
 */
export function getCachedSiYuanCodeThemeCss(metaInput?: Partial<ISiYuanCodeBlockMeta>): string {
  const meta = { ...detectSiYuanCodeBlockMeta(), ...metaInput }
  const cdn = meta.protyleCdn.replace(/\/+$/, "")
  const lightUrl = `${cdn}/js/highlight.js/styles/${encodeURIComponent(meta.codeBlockThemeLight)}.min.css?v=${HLJS_VERSION}`
  const darkUrl = `${cdn}/js/highlight.js/styles/${encodeURIComponent(meta.codeBlockThemeDark)}.min.css?v=${HLJS_VERSION}`
  const lightRaw = cssTextCache.get(lightUrl) || ""
  const darkRaw = cssTextCache.get(darkUrl) || ""
  const lightCss = lightRaw ? scopeSiYuanHljsThemeCss(lightRaw, ['[data-theme="light"]', ".theme-light"]) : ""
  const darkCss = darkRaw ? scopeSiYuanHljsThemeCss(darkRaw, ['[data-theme="dark"]', ".theme-dark"]) : ""
  return [lightCss, darkCss].filter(Boolean).join("\n")
}

/**
 * 预加载思源 highlight.js 与亮/暗代码块主题 CSS（导出与缩略图复用）
 */
export async function fetchSiYuanCodeThemeBundle(
  metaOverride?: Partial<ISiYuanCodeBlockMeta>,
): Promise<ISiYuanCodeThemeBundle> {
  const meta: ISiYuanCodeBlockMeta = {
    ...detectSiYuanCodeBlockMeta(),
    ...metaOverride,
  }
  const [hljs, lightRaw, darkRaw] = await Promise.all([
    ensureSiYuanHljsLoaded(meta.protyleCdn),
    fetchRawHljsThemeCss(meta.protyleCdn, meta.codeBlockThemeLight),
    fetchRawHljsThemeCss(meta.protyleCdn, meta.codeBlockThemeDark),
  ])

  const lightCss = lightRaw
    ? scopeSiYuanHljsThemeCss(lightRaw, ['[data-theme="light"]', ".theme-light"])
    : ""
  const darkCss = darkRaw
    ? scopeSiYuanHljsThemeCss(darkRaw, ['[data-theme="dark"]', ".theme-dark"])
    : ""

  return {
    hljs,
    meta,
    lightCss,
    darkCss,
    combinedCss: [lightCss, darkCss].filter(Boolean).join("\n"),
  }
}

/**
 * 按换行符切分 highlight.js 生成的 HTML，并自动闭合/重开跨行的 <span> 标签，
 * 保证每行独立的 `.code-line` 容器都具备合法平衡的 DOM 结构。
 */
export function splitHighlightedLines(highlightedHtml: string): string[] {
  if (highlightedHtml === "") return [""]
  const rawLines = String(highlightedHtml).split(/\r\n|\r|\n/)
  const result: string[] = []
  const openTagStack: string[] = []

  const tagRegex = /<\/?span\b[^>]*>/gi

  for (const rawLine of rawLines) {
    const prefix = openTagStack.join("")
    let match: RegExpExecArray | null
    tagRegex.lastIndex = 0
    while ((match = tagRegex.exec(rawLine)) !== null) {
      const tag = match[0]
      if (tag.startsWith("</")) {
        if (openTagStack.length > 0) {
          openTagStack.pop()
        }
      } else if (!tag.endsWith("/>")) {
        openTagStack.push(tag)
      }
    }
    const suffix = openTagStack.length > 0 ? "</span>".repeat(openTagStack.length) : ""
    result.push(`${prefix}${rawLine}${suffix}`)
  }

  return result
}

/**
 * 根据代码块总行数计算紧凑自适应的行号槽宽度
 */
export function resolveLineNumberMinWidth(totalLines: number): string {
  const digits = String(Math.max(1, totalLines)).length
  if (digits <= 1) return "1.2em"
  if (digits === 2) return "1.7em"
  if (digits === 3) return "2.2em"
  return `${(0.7 + digits * 0.5).toFixed(1)}em`
}

/**
 * 无 hljs 时的 Markdown 轻量兜底高亮（避免误把 Markdown 数字/引号按 JS 染色）
 */
function highlightMarkdownFallbackLine(line: string): string {
  if (!line) return ""
  // 标题行 # Title
  if (/^\s*#{1,6}\s+/.test(line)) {
    return `<span class="hljs-section">${escapeCodeTextHtml(line)}</span>`
  }
  // 引用行 > quote
  if (/^\s*>\s?/.test(line)) {
    return `<span class="hljs-quote">${escapeCodeTextHtml(line)}</span>`
  }

  const tokens: string[] = []
  const addTok = (cls: string, text: string) => {
    tokens.push(`<span class="${cls}">${escapeCodeTextHtml(text)}</span>`)
    return `__MDTOK_${tokens.length - 1}__`
  }

  let res = line
  // 行内代码 `code`
  res = res.replace(/`([^`]+)`/g, (m) => addTok("hljs-code", m))
  // 链接 [text](url)
  res = res.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, txt, url) => {
    const labelTok = addTok("hljs-string", `[${txt}]`)
    const urlTok = addTok("hljs-link", `(${url})`)
    return `${labelTok}${urlTok}`
  })
  // 粗体 **text** 或 __text__
  res = res.replace(/(\*\*|__)(.+?)\1/g, (m) => addTok("hljs-strong", m))
  // 斜体 *text* 或 _text_
  res = res.replace(/(^|[^*_])(\*|_)([^*_\s][^*_]*?)\2(?![*_])/g, (_m, lead, q, inner) => {
    return `${lead}${addTok("hljs-emphasis", `${q}${inner}${q}`)}`
  })
  // 列表前缀 - / * / + / 1.
  res = res.replace(/^(\s*)([-*+]|\d+\.)(\s+)/, (_m, indent, bullet, sp) => {
    return `${indent}${addTok("hljs-bullet", bullet)}${sp}`
  })

  res = escapeCodeTextHtml(res)
  return res.replace(/__MDTOK_(\d+)__/g, (_m, idxStr) => tokens[parseInt(idxStr, 10)] || "")
}

/**
 * 无 hljs 时的通用代码行兜底高亮（保留 token-* 类以兼容静态单元测试）
 */
export function highlightCodeFallbackLine(code: string, lang = "ts"): string {
  if (!code) return ""
  const normLang = String(lang || "").trim().toLowerCase()
  if (normLang === "markdown" || normLang === "md") {
    return highlightMarkdownFallbackLine(code)
  }
  if (normLang === "plaintext" || normLang === "text" || normLang === "txt") {
    return escapeCodeTextHtml(code)
  }
  if (code.trim().startsWith("//")) {
    return `<span class="token-comment">${escapeCodeTextHtml(code)}</span>`
  }
  const tokens: string[] = []
  function addToken(cls: string, text: string) {
    tokens.push(`<span class="${cls}">${escapeCodeTextHtml(text)}</span>`)
    return `__TOK_${tokens.length - 1}__`
  }
  let safe = code.replace(/(['"`])(.*?)\1/g, (_, quote, content) => {
    return addToken("token-string", `${quote}${content}${quote}`)
  })
  safe = safe.replace(
    /\b(import|export|from|const|let|var|function|return|default|type|interface|class|new|async|await)\b/g,
    (match) => addToken("token-keyword", match),
  )
  safe = safe.replace(/\b(computed|ref|number|string|boolean|void|Array)\b/g, (match) => {
    return addToken("token-type", match)
  })
  safe = safe.replace(/\b(\d+)\b/g, (match) => {
    return addToken("token-number", match)
  })
  safe = escapeCodeTextHtml(safe)
  safe = safe.replace(/__TOK_(\d+)__/g, (_, idxStr) => tokens[parseInt(idxStr, 10)] || "")
  return safe
}

/**
 * 解析代码块语言标识，对齐思源 highlightRender 逻辑
 */
export function resolveHljsLanguage(lang: string, hljsInstance: any): string {
  const raw = String(lang || "").trim().toLowerCase()
  if (!raw) return "plaintext"
  if (!hljsInstance || typeof hljsInstance.getLanguage !== "function") {
    return raw
  }
  if (hljsInstance.getLanguage(raw)) return raw
  if (raw === "md" && hljsInstance.getLanguage("markdown")) return "markdown"
  return "plaintext"
}

/**
 * 对多行代码执行语法高亮并返回逐行平衡 HTML 数组（优先调用思源 hljs，否则兜底降级）
 */
export function highlightCodeBlockLines(
  rawLines: string[],
  lang = "",
  hljsInstance?: any,
): string[] {
  const hljs = hljsInstance ?? getLoadedSiYuanHljs()
  if (hljs && typeof hljs.highlight === "function") {
    try {
      const targetLang = resolveHljsLanguage(lang, hljs)
      const joined = rawLines.join("\n")
      const highlighted = hljs.highlight(joined, {
        language: targetLang,
        ignoreIllegals: true,
      }).value
      const split = splitHighlightedLines(highlighted)
      if (split.length === rawLines.length) {
        return split
      }
      // 长度对齐兜底（防止末行或异常换行差异）
      return rawLines.map((line, i) => (split[i] !== undefined ? split[i] : escapeCodeTextHtml(line)))
    } catch {
      // 异常时回退轻量高亮
    }
  }
  return rawLines.map((line) => highlightCodeFallbackLine(line, lang))
}
