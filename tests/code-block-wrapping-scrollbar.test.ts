import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { mapElementAttrs } from "../src/compiler/scope-mapper"
import { normalizeMaxHeight } from "../src/compiler/directive-wrapper"
import { convertBlockToHtml } from "../src/export/markdown-renderer"
import { buildPrintableHtml } from "../src/export/pdf-exporter"
import { buildStandaloneHtml } from "../src/export/single-html-exporter"
import {
  ATTR_ELEM_MAX_HEIGHT,
  type ISlidesBlockItem,
  type ISlidesDocument,
} from "../src/types/slides-protocol"

describe("Code Block Wrapping & Subtle Scrollbar (代码块换行、无横向滚动条与弱提示滚动条测试)", () => {
  const sampleDoc: ISlidesDocument = {
    docId: "doc-code-wrap-test",
    config: {
      theme: "default",
      aspectRatio: "16/9",
      highlighter: "shiki",
      defaultTransition: "fade",
      colorSchema: "dark",
    },
    slides: [
      {
        pageIndex: 1,
        startBlockId: "b-slide-1",
        frontmatter: { layout: "image-right" },
        notes: "",
        blocks: [
          {
            id: "b-code-1",
            type: "c",
            content: "```ts [demo.ts]\nconst veryLongCodeLine = '这是一行非常长非常长非常长的代码，在双栏或三栏以及image-right排版时绝不能产生横向滚动条，而应该自动换行排版';\n```",
            rawMarkdown: "```ts [demo.ts]\nconst veryLongCodeLine = '这是一行非常长非常长非常长的代码，在双栏或三栏以及image-right排版时绝不能产生横向滚动条，而应该自动换行排版';\n```",
            attrs: {
              [ATTR_ELEM_MAX_HEIGHT]: "360px",
            },
          },
        ],
        rawMarkdown: "",
      },
    ],
    fullMarkdown: "",
  }

  it("scope-mapper 应正确将 custom-slides-max-height 映射为 block.maxHeight", () => {
    const rawAttrs = {
      [ATTR_ELEM_MAX_HEIGHT]: "400px",
    }
    const mapped = mapElementAttrs(rawAttrs)
    expect(mapped.maxHeight).toBe("400px")
  })

  it("Web Sandbox HTML 模版应包含禁止横向滚动、自动换行与弱提示滚动条样式", () => {
    const indexPath = path.resolve(__dirname, "../public/slides-client/index.html")
    const content = fs.readFileSync(indexPath, "utf-8")

    // 1. 禁止横向滚动条，支持自动换行
    expect(content).toContain("overflow-x: hidden !important")
    expect(content).toContain("overflow-y: auto !important")
    expect(content).toContain("white-space: pre-wrap !important")
    expect(content).toContain("word-break: break-all !important")
    expect(content).toContain("overflow-wrap: anywhere !important")

    // 2. 行号与代码置顶弹性布局
    expect(content).toContain(".slide-block .code-line")
    expect(content).toContain("display: flex !important")
    expect(content).toContain("align-items: flex-start !important")
    expect(content).toContain(".slide-block .code-line .line-no")
    expect(content).toContain(".slide-block .code-line .line-content")

    // 3. 亮色与暗色模式下的 4px 细弱提示滚动条
    expect(content).toContain("[data-theme=\"light\"] *::-webkit-scrollbar")
    expect(content).toContain("[data-theme=\"dark\"] *::-webkit-scrollbar")
    expect(content).toContain("scrollbar-width: thin")
    expect(content).toContain("rgba(0, 0, 0, 0.15)")
    expect(content).toContain("rgba(255, 255, 255, 0.20)")
  })

  it("markdown-renderer 渲染代码块时应将 custom-slides-max-height 注入为 style max-height", () => {
    const block: ISlidesBlockItem = {
      id: "b-test",
      type: "c",
      content: "```ts\nconsole.log(1)\n```",
      rawMarkdown: "```ts\nconsole.log(1)\n```",
      attrs: {
        [ATTR_ELEM_MAX_HEIGHT]: "350px",
      },
    }
    const html = convertBlockToHtml(block)
    expect(html).toContain('style="max-height:350px;overflow-y:auto;"')
    expect(html).toContain("code-line")
    expect(html).toContain("line-no")
    expect(html).toContain("line-content")
  })

  it("Single-HTML Exporter 导出的独立离线 HTML 应包含代码换行、无横向滚动条与弱提示滚动条规则", () => {
    const html = buildStandaloneHtml(sampleDoc)
    expect(html).toContain("overflow-x: hidden !important")
    expect(html).toContain("overflow-y: auto !important")
    expect(html).toContain("white-space: pre-wrap !important")
    expect(html).toContain("word-break: break-all !important")
    expect(html).toContain("scrollbar-width: thin")
    expect(html).toContain("width: 4px")
  })

  it("PDF Exporter 导出的打印 HTML 应包含代码自动换行与行号对齐规则", () => {
    const html = buildPrintableHtml(sampleDoc)
    expect(html).toContain("white-space: pre-wrap !important")
    expect(html).toContain("word-break: break-all !important")
    expect(html).toContain("overflow-wrap: anywhere !important")
    expect(html).toContain(".code-line")
    expect(html).toContain("align-items: flex-start !important")
  })

  it("markdown-renderer 遇到纯数字高度配置时应自动补齐 px 单位并正常渲染", () => {
    const block: ISlidesBlockItem = {
      id: "b-num-height",
      type: "c",
      content: "```ts\nconsole.log(1)\n```",
      rawMarkdown: "```ts\nconsole.log(1)\n```",
      attrs: {
        [ATTR_ELEM_MAX_HEIGHT]: "350",
      },
    }
    const html = convertBlockToHtml(block)
    expect(html).toContain('style="max-height:350px;overflow-y:auto;"')
  })

  it("normalizeMaxHeight 应正确处理纯数字、百分比以及 vh 视口单位转换", () => {
    expect(normalizeMaxHeight("")).toBe("")
    expect(normalizeMaxHeight("320")).toBe("320px")
    expect(normalizeMaxHeight("400px")).toBe("400px")
    expect(normalizeMaxHeight("50%")).toBe("50cqh")
    expect(normalizeMaxHeight("60%")).toBe("60cqh")
    expect(normalizeMaxHeight("50vh")).toBe("50cqh")
    expect(normalizeMaxHeight("40vh")).toBe("40cqh")
    expect(normalizeMaxHeight("50cqh")).toBe("50cqh")
  })

  it("markdown-renderer 遇到百分比高度 50% 与 50vh 时应转换为 50cqh 容器查询限高", () => {
    const blockPct: ISlidesBlockItem = {
      id: "b-pct-height",
      type: "c",
      content: "```ts\nconsole.log(1)\n```",
      rawMarkdown: "```ts\nconsole.log(1)\n```",
      attrs: {
        [ATTR_ELEM_MAX_HEIGHT]: "50%",
      },
    }
    const htmlPct = convertBlockToHtml(blockPct)
    expect(htmlPct).toContain('style="max-height:50cqh;overflow-y:auto;"')

    const blockVh: ISlidesBlockItem = {
      id: "b-vh-height",
      type: "c",
      content: "```ts\nconsole.log(1)\n```",
      rawMarkdown: "```ts\nconsole.log(1)\n```",
      attrs: {
        [ATTR_ELEM_MAX_HEIGHT]: "50vh",
      },
    }
    const htmlVh = convertBlockToHtml(blockVh)
    expect(htmlVh).toContain('style="max-height:50cqh;overflow-y:auto;"')
  })

  it("Web Sandbox HTML 模版应包含选中代码块控制垂直滚动、未选中默认翻页的调度逻辑", () => {
    const indexPath = path.resolve(__dirname, "../public/slides-client/index.html")
    const clientHtml = fs.readFileSync(indexPath, "utf-8")
    expect(clientHtml).toContain("targetPre && isSelected")
    expect(clientHtml).toContain("targetPre.scrollTop += deltaY")
    expect(clientHtml).toContain(".slide-block.highlighted pre::-webkit-scrollbar-thumb")
  })

  it("四端代码块应避免 .code-line 间插入换行符并确保 code 容器折叠空白，防止多栏/4栏行距异常拉大", () => {
    // 1. markdown-renderer 多行代码块不应在 </span> 与下一行 <span class="code-line"> 之间插入 \n
    const multiLineBlock: ISlidesBlockItem = {
      id: "b-code-multiline",
      type: "c",
      content: "```python\nimport asyncio\nimport logging\n\nprint('ok')\n```",
      rawMarkdown: "```python\nimport asyncio\nimport logging\n\nprint('ok')\n```",
    }
    const rendered = convertBlockToHtml(multiLineBlock)
    expect(rendered).toContain('<span class="code-line')
    expect(rendered).not.toMatch(/<\/span>\s*\n\s*<span class="code-line/)

    // 2. Web Sandbox 客户端：不以 \n 拼接 .code-line，且配置 code white-space: normal 与 min-height: 1.55em
    const indexPath = path.resolve(__dirname, "../public/slides-client/index.html")
    const clientHtml = fs.readFileSync(indexPath, "utf-8")
    expect(clientHtml).toContain(".slide-block pre.shiki-container > code")
    expect(clientHtml).toContain("white-space: normal !important")
    expect(clientHtml).toContain("min-height: 1.55em")
    expect(clientHtml).not.toContain('<span class="line-content">${highlightedLines[idx] ?? escapeCodeHtml(line)}</span></span>`\n            }).join("\\n")')
    expect(clientHtml).not.toContain('<span class="line-content">${highlightedContent}</span></span>`\n            }).join("\\n")')

    // 3. Single-HTML 与 PDF 导出样式均应包含 shiki-container > code 空白折叠与 .code-line 最小行高
    const standaloneHtml = buildStandaloneHtml(sampleDoc)
    expect(standaloneHtml).toContain("pre.shiki-container > code")
    expect(standaloneHtml).toContain("white-space: normal !important")
    expect(standaloneHtml).toContain("min-height: 1.55em")
    expect(standaloneHtml).not.toContain("+ '</span></span>';\n          }).join(\"\\n\");")

    const pdfHtml = buildPrintableHtml(sampleDoc)
    expect(pdfHtml).toContain("pre.shiki-container > code")
    expect(pdfHtml).toContain("white-space: normal !important")
    expect(pdfHtml).toContain("min-height: 1.55em")

    // 4. 演讲者缩略图样式同样需要折叠 code 节点间空白并保留 .line-content pre-wrap
    const thumbScssPath = path.resolve(__dirname, "../src/ui/tab/SlidesPresenterThumbnail.scss")
    const thumbScss = fs.readFileSync(thumbScssPath, "utf-8")
    expect(thumbScss).toContain(".shiki-container > code")
    expect(thumbScss).toContain(".code-line .line-content")
    expect(thumbScss).toContain("min-height: 1.55em")
  })
})
