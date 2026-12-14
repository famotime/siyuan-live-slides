import fs from "node:fs"
import path from "node:path"
import { computed, ref } from "vue"
import { describe, expect, it, vi } from "vitest"
import { mapElementAttrs } from "../src/compiler/scope-mapper"
import { convertBlockToHtml } from "../src/export/markdown-renderer"
import { buildPrintableHtml } from "../src/export/pdf-exporter"
import { buildStandaloneHtml, exportStandaloneHtml } from "../src/export/single-html-exporter"
import {
  ATTR_ELEM_LINE_NUMBERS,
  resolveCodeLineNumbers,
  type ISlidesBlockItem,
  type ISlidesDocument,
} from "../src/types/slides-protocol"
import { createElementAttrActions } from "../src/ui/dock/actions/element-attr-actions"
import {
  highlightCodeBlockLines,
  resolveLineNumberMinWidth,
  scopeSiYuanHljsThemeCss,
  splitHighlightedLines,
} from "../src/utils/siyuan-code-highlight"

describe("代码块思源样式复用、左边界收窄、字号层级与行号开关", () => {
  it("scopeSiYuanHljsThemeCss 应保留 token 配色并剥离容器背景与固定内边距", () => {
    const rawCss = `/*! Theme: GitHub Dark */
pre code.hljs{display:block;overflow-x:auto;padding:1em}code.hljs{padding:3px 5px}
.code-block{color:#c9d1d9;background:#0d1117}
.hljs-keyword{color:#ff7b72}
.hljs-section{color:#1f6feb;font-weight:700}`
    const scoped = scopeSiYuanHljsThemeCss(rawCss, ['[data-theme="dark"]'])
    expect(scoped).toContain('[data-theme="dark"] pre.shiki-container')
    expect(scoped).toContain("color:#c9d1d9")
    expect(scoped).not.toContain("background:#0d1117")
    expect(scoped).not.toContain("padding:1em")
    expect(scoped).not.toContain("padding:3px 5px")
    expect(scoped).toContain('[data-theme="dark"] .hljs-keyword{color:#ff7b72}')
    expect(scoped).toContain('[data-theme="dark"] .hljs-section{color:#1f6feb;font-weight:700}')
  })

  it("splitHighlightedLines 应在换行切分时自动闭合与重开跨行 span 标签", () => {
    const html = '<span class="hljs-comment">/* 第一行\n第二行 */</span>\n<span class="hljs-keyword">const</span> a = 1'
    const lines = splitHighlightedLines(html)
    expect(lines).toEqual([
      '<span class="hljs-comment">/* 第一行</span>',
      '<span class="hljs-comment">第二行 */</span>',
      '<span class="hljs-keyword">const</span> a = 1',
    ])
  })

  it("highlightCodeBlockLines 对 markdown 兜底高亮不应误将数字按 JS 数字标橙，并优先调用注入的思源 hljs", () => {
    const mdLines = ["**重度笔记用户**", "2025年6月，13 年相伴"]
    const fallbackLines = highlightCodeBlockLines(mdLines, "markdown", null)
    expect(fallbackLines[0]).toContain("hljs-strong")
    expect(fallbackLines[1]).not.toContain("token-number")

    const mockHljs = {
      getLanguage: vi.fn((lang: string) => lang === "markdown"),
      highlight: vi.fn(() => ({
        value: '<span class="hljs-strong">**重度笔记用户**</span>\n2025年6月，13 年相伴',
      })),
    }
    const hljsLines = highlightCodeBlockLines(mdLines, "md", mockHljs)
    expect(mockHljs.highlight).toHaveBeenCalledWith(mdLines.join("\n"), {
      language: "markdown",
      ignoreIllegals: true,
    })
    expect(hljsLines[0]).toBe('<span class="hljs-strong">**重度笔记用户**</span>')
  })

  it("resolveLineNumberMinWidth 应按行数位数收窄行号槽宽", () => {
    expect(resolveLineNumberMinWidth(5)).toBe("1.2em")
    expect(resolveLineNumberMinWidth(24)).toBe("1.7em")
    expect(resolveLineNumberMinWidth(120)).toBe("2.2em")
    expect(resolveLineNumberMinWidth(1200)).toBe("2.7em")
  })

  it("resolveCodeLineNumbers 与 scope-mapper 应默认开启行号，显式 false 时关闭", () => {
    expect(resolveCodeLineNumbers(undefined)).toBe(true)
    expect(resolveCodeLineNumbers({ attributes: {} })).toBe(true)
    expect(resolveCodeLineNumbers({ attributes: { [ATTR_ELEM_LINE_NUMBERS]: "false" } })).toBe(false)
    expect(resolveCodeLineNumbers({ showLineNumbers: false })).toBe(false)

    expect(mapElementAttrs({})).not.toHaveProperty("showLineNumbers", false)
    expect(mapElementAttrs({ [ATTR_ELEM_LINE_NUMBERS]: "false" }).showLineNumbers).toBe(false)
    expect(mapElementAttrs({ [ATTR_ELEM_LINE_NUMBERS]: "true" }).showLineNumbers).toBe(true)
  })

  it("element-attr-actions toggleCodeLineNumbers 应支持切换显示行号并在重开时清除属性", () => {
    const activeBlockAttrs = ref<Record<string, string>>({})
    const saveAttr = vi.fn(async (key: string, val: string) => {
      activeBlockAttrs.value[key] = val
    })
    const codeLineNumbers = computed(() => activeBlockAttrs.value[ATTR_ELEM_LINE_NUMBERS] !== "false")
    const actions = createElementAttrActions(
      {
        activeBlockId: ref("b-code"),
        activeBlockType: ref("NodeCodeBlock"),
        activeBlockAttrs,
        rawSnippet: ref(""),
        currentDocId: ref("doc-1"),
        currentPageDividerId: ref(""),
        currentPageDividerLayout: ref(""),
        latestDoc: ref(null),
        targetSlide: computed(() => null),
        currentSlideNoteBlockId: computed(() => ""),
        currentSlideLayout: computed(() => "default"),
        isNoteBlock: computed(() => false),
        elemClick: computed(() => ""),
        videoAutoplay: computed(() => false),
        videoLoop: computed(() => false),
        videoMuted: computed(() => false),
        videoControls: computed(() => true),
        pageImage: ref(""),
        elemShikiLines: ref(""),
        elemMaxHeight: ref(""),
        codeLineNumbers,
        saveStatus: ref(""),
      },
      { saveAttr },
    )

    actions.toggleCodeLineNumbers()
    expect(saveAttr).toHaveBeenLastCalledWith(ATTR_ELEM_LINE_NUMBERS, "false")
    expect(codeLineNumbers.value).toBe(false)

    actions.toggleCodeLineNumbers()
    expect(saveAttr).toHaveBeenLastCalledWith(ATTR_ELEM_LINE_NUMBERS, "")
    expect(codeLineNumbers.value).toBe(true)
  })

  it("markdown-renderer 与独立导出在行号开启/关闭时应正确控制 .line-no 与 data-lineno-digits", () => {
    const codeWithLines: ISlidesBlockItem = {
      id: "b-1",
      type: "c",
      content: "```markdown\n**标题**\n2025年\n```",
      rawMarkdown: "```markdown\n**标题**\n2025年\n```",
    }
    const htmlOn = convertBlockToHtml(codeWithLines, { highlight: true })
    expect(htmlOn).toContain('data-lineno-digits="1"')
    expect(htmlOn).toContain('<span class="line-no">1</span>')
    expect(htmlOn).toContain('<span class="line-no">2</span>')
    expect(htmlOn).toContain("hljs-strong")

    const codeWithoutLines: ISlidesBlockItem = {
      ...codeWithLines,
      showLineNumbers: false,
      attrs: { [ATTR_ELEM_LINE_NUMBERS]: "false" },
    }
    const htmlOff = convertBlockToHtml(codeWithoutLines, { highlight: true })
    expect(htmlOff).not.toContain('class="line-no"')
    expect(htmlOff).not.toContain("data-lineno-digits")
  })

  it("预览沙箱、PDF、离线 HTML 与演讲者缩略图样式均应保持收窄左内边距与 0.85rem 小于正文的字号", () => {
    const sandboxHtml = fs.readFileSync(
      path.resolve(__dirname, "../public/slides-client/index.html"),
      "utf-8",
    )
    expect(sandboxHtml).toContain("padding: 12px 10px;")
    expect(sandboxHtml).toContain("font-size: 0.85rem;")
    expect(sandboxHtml).toContain("min-width: var(--slides-lineno-width, 1.2em) !important;")
    expect(sandboxHtml).toContain("margin-right: 8px !important;")

    const presenterScss = fs.readFileSync(
      path.resolve(__dirname, "../src/ui/tab/SlidesPresenterThumbnail.scss"),
      "utf-8",
    )
    expect(presenterScss).toContain("padding: 12px 10px;")
    expect(presenterScss).toContain("font-size: 0.85rem;")
    expect(presenterScss).toContain("min-width: 1.2em !important;")

    const sampleDoc: ISlidesDocument = {
      docId: "doc-1",
      config: {
        theme: "apple-basic",
        aspectRatio: "16/9",
        defaultTransition: "fade",
        colorSchema: "dark",
      },
      slides: [
        {
          pageIndex: 1,
          startBlockId: "s-1",
          frontmatter: { layout: "default" },
          notes: "",
          rawMarkdown: "",
          blocks: [
            {
              id: "b-md",
              type: "c",
              content: "```markdown\n**粗体**\n```",
              rawMarkdown: "```markdown\n**粗体**\n```",
            },
          ],
        },
      ],
    }
    const pdfHtml = buildPrintableHtml(sampleDoc)
    expect(pdfHtml).toContain("padding: 12px 10px;")
    expect(pdfHtml).toContain("font-size: 0.85rem;")
    expect(pdfHtml).toContain("hljs-strong")

    const standaloneHtml = buildStandaloneHtml(sampleDoc)
    expect(standaloneHtml).toContain("padding: 12px 10px;")
    expect(standaloneHtml).toContain("font-size: 0.85rem;")
    expect(standaloneHtml).toContain("data-lineno-digits")
  })

  it("exportStandaloneHtml 应支持预高亮代码块并内联 hljsCss", async () => {
    const doc: ISlidesDocument = {
      docId: "doc-2",
      config: {
        theme: "tech",
        aspectRatio: "16/9",
        defaultTransition: "fade",
        colorSchema: "dark",
      },
      slides: [
        {
          pageIndex: 1,
          startBlockId: "s-1",
          frontmatter: { layout: "default" },
          notes: "",
          rawMarkdown: "",
          blocks: [
            {
              id: "b-md",
              type: "c",
              content: "```markdown\n**笔记**\n```",
              rawMarkdown: "```markdown\n**笔记**\n```",
              showLineNumbers: false,
            },
          ],
        },
      ],
    }
    const html = await exportStandaloneHtml(doc, {
      hljsCss: '[data-theme="dark"] .hljs-strong{font-weight:700}',
    })
    expect(html).toContain('[data-theme="dark"] .hljs-strong{font-weight:700}')
    expect(html).toContain("hljs-strong")
    expect(html).toContain('"showLineNumbers":false')
  })
})
