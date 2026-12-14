import { describe, it, expect } from "vitest"
import { buildSlidesDocument } from "../src/compiler/slides-ast-builder"
import { convertBlockToHtml } from "../src/export/markdown-renderer"
import type { ISiYuanBlockNode } from "../src/types/slides-protocol"

describe("列表项解包与对齐一致性 (解决同列表块末项偏左问题)", () => {
  it("场景 1：图文分栏 (image-right) 下列表包含多子块（段落+标题+图片），所有列表项保持一致的列表标记与对齐缩进", () => {
    const listNode: ISiYuanBlockNode = {
      id: "list-root",
      type: "l",
      markdown: "* 个性化软件的春天已经到来\n* AI 时代，一切才刚刚开始\n* 这是 Builder 的美好时代，也是产品经理的\n  ### Enjoy Building!\n  ![space](assets/space.jpg)",
      children: [
        {
          id: "item-1",
          type: "i",
          markdown: "* 个性化软件的春天已经到来",
          children: [
            { id: "p-1", type: "p", markdown: "个性化软件的春天已经到来", content: "个性化软件的春天已经到来" },
          ],
        },
        {
          id: "item-2",
          type: "i",
          markdown: "* AI 时代，一切才刚刚开始",
          children: [
            { id: "p-2", type: "p", markdown: "AI 时代，一切才刚刚开始", content: "AI 时代，一切才刚刚开始" },
          ],
        },
        {
          id: "item-3",
          type: "i",
          ial: { "custom-slides-slot": "col-2" },
          markdown: "* 这是 Builder 的美好时代，也是产品经理的\n  ### Enjoy Building!\n  ![space](assets/space.jpg)",
          children: [
            { id: "p-3", type: "p", markdown: "这是 Builder 的美好时代，也是产品经理的", content: "这是 Builder 的美好时代，也是产品经理的" },
            { id: "h-enjoy", type: "h", markdown: "### Enjoy Building!", content: "Enjoy Building!" },
            { id: "img-1", type: "p", markdown: "![space](assets/space.jpg)", content: "space", ial: { "custom-slides-role": "image-right" } },
          ],
        },
      ],
    }

    const doc = buildSlidesDocument("doc-1", {}, [
      { id: "heading-1", type: "h", markdown: "# 结语", content: "结语" },
      listNode,
    ])

    const slide = doc.slides[0]
    expect(slide.frontmatter.layout).toBe("image-right")
    expect(slide.frontmatter.image).toBe("/assets/space.jpg")

    // 验证列表被整洁逐项解包，且每个列表项的首行都统一带有列表标记
    const p1Block = slide.blocks.find(b => b.id === "p-1")
    const p2Block = slide.blocks.find(b => b.id === "p-2")
    const p3Block = slide.blocks.find(b => b.id === "p-3")

    expect(p1Block).toBeDefined()
    expect(p2Block).toBeDefined()
    expect(p3Block).toBeDefined()

    expect(p1Block?.rawMarkdown).toMatch(/^[-*+]\s+个性化软件/)
    expect(p2Block?.rawMarkdown).toMatch(/^[-*+]\s+AI 时代/)
    expect(p3Block?.rawMarkdown).toMatch(/^[-*+]\s+这是 Builder/)

    expect(p1Block?.isListItem).toBe(true)
    expect(p2Block?.isListItem).toBe(true)
    expect(p3Block?.isListItem).toBe(true)

    // 验证渲染出的 HTML 均统一为列表容器包裹，具备完全一致的左侧缩进对齐
    const html1 = convertBlockToHtml(p1Block!)
    const html2 = convertBlockToHtml(p2Block!)
    const html3 = convertBlockToHtml(p3Block!)

    expect(html1).toContain("pdf-list-item")
    expect(html2).toContain("pdf-list-item")
    expect(html3).toContain("pdf-list-item")

    expect(html1).toContain("<ul")
    expect(html2).toContain("<ul")
    expect(html3).toContain("<ul")

    expect(html3).not.toMatch(/^<div[^>]*><p>这是 Builder/i)
  })

  it("场景 2：列表项即便带有 slot=\"col-2\"，在图文分栏或单栏下绝不误清洗列表标记", () => {
    const listNode: ISiYuanBlockNode = {
      id: "list-slot",
      type: "l",
      children: [
        {
          id: "item-slot-1",
          type: "i",
          children: [
            { id: "p-slot-1", type: "p", markdown: "第一点：全栈赋能", content: "第一点：全栈赋能" },
          ],
        },
        {
          id: "item-slot-2",
          type: "i",
          ial: { "custom-slides-slot": "col-2" }, // 偶发配置或残留了 slot="col-2"
          children: [
            { id: "p-slot-2", type: "p", markdown: "第二点：极速落地", content: "第二点：极速落地" },
          ],
        },
      ],
    }

    const doc = buildSlidesDocument("doc-slot", {}, [
      listNode,
      { id: "img-1", type: "p", markdown: "![img](test.png)", ial: { "custom-slides-role": "image-right" } },
    ])
    const slide = doc.slides[0]

    const b1 = slide.blocks.find(b => b.id === "p-slot-1")
    const b2 = slide.blocks.find(b => b.id === "p-slot-2")

    expect(b1?.rawMarkdown).toMatch(/^[-*+]\s+第一点/)
    expect(b2?.rawMarkdown).toMatch(/^[-*+]\s+第二点/)
  })

  it("场景 3：在真正的多栏超级块卡片布局 (cols-header) 中，作为卡片标题的列表项首行正常清洗前缀", () => {
    const colListBlock: ISiYuanBlockNode = {
      id: "col-list-real",
      type: "l",
      children: [
        {
          id: "card-item-1",
          type: "i",
          ial: { "custom-slides-slot": "col-1" },
          children: [
            { id: "card-p-1", type: "p", markdown: "* 第一栏卡片标题\n说明文字", content: "* 第一栏卡片标题\n说明文字" },
          ],
        },
      ],
    }

    const doc = buildSlidesDocument("doc-col-real", { "custom-slides-layout": "two-cols-header" }, [colListBlock])
    const slide = doc.slides[0]

    const cardBlock = slide.blocks.find(b => b.id === "card-p-1")
    expect(cardBlock).toBeDefined()
    expect(cardBlock?.rawMarkdown).not.toMatch(/^\*\s+第一栏卡片标题/)
    expect(cardBlock?.rawMarkdown).toContain("第一栏卡片标题")
  })

  it("场景 4：有序列表包含复合多子块解包时，按顺序补齐对应数字序号并保持左侧对齐", () => {
    const orderedListBlock: ISiYuanBlockNode = {
      id: "ordered-list",
      type: "l",
      subType: "o",
      markdown: "1. 第一阶段目标\n2. 第二阶段规划\n   ### 详细路线\n   ![路线图](assets/roadmap.png)",
      children: [
        {
          id: "o-item-1",
          type: "i",
          children: [
            { id: "o-p-1", type: "p", markdown: "第一阶段目标", content: "第一阶段目标" },
          ],
        },
        {
          id: "o-item-2",
          type: "i",
          children: [
            { id: "o-p-2", type: "p", markdown: "第二阶段规划", content: "第二阶段规划" },
            { id: "o-h-1", type: "h", markdown: "### 详细路线", content: "详细路线" },
            { id: "o-img-1", type: "p", markdown: "![路线图](assets/roadmap.png)", content: "路线图", ial: { "custom-slides-role": "image-right" } },
          ],
        },
      ],
    }

    const doc = buildSlidesDocument("doc-ordered", { "custom-slides-layout": "image-right" }, [orderedListBlock])
    const slide = doc.slides[0]

    const b1 = slide.blocks.find(b => b.id === "o-p-1")
    const b2 = slide.blocks.find(b => b.id === "o-p-2")

    expect(b1?.rawMarkdown).toBe("1. 第一阶段目标")
    expect(b2?.rawMarkdown).toBe("2. 第二阶段规划")

    const html1 = convertBlockToHtml(b1!)
    const html2 = convertBlockToHtml(b2!)

    expect(html1).toContain("<ol")
    expect(html1).not.toContain('start="1"')
    expect(html2).toContain('<ol class="pdf-list pdf-list--ordered" start="2">')
    expect(html1).toContain("pdf-list-item")
    expect(html2).toContain("pdf-list-item")
  })

  it("场景 5：即使列表项因特殊原因 rawMarkdown 丢失前缀符号，若 isListItem 为 true，渲染器防御兜底生成列表容器保持对齐", () => {
    const rawBlock = {
      id: "p-no-prefix",
      type: "p",
      content: "无前缀的特殊列表项文本",
      rawMarkdown: "无前缀的特殊列表项文本",
      isListItem: true,
      rawNode: { id: "p-no-prefix", type: "p" },
    }

    const html = convertBlockToHtml(rawBlock as any)
    expect(html).toContain("pdf-list-item")
    expect(html).toContain("<ul")
    expect(html).toContain("<li")
    expect(html).toContain("无前缀的特殊列表项文本")
  })

  it("场景 6：配图位于列表下方独立块且文档未配置 layout 时，整页通过预扫描提前识别为 image-right 且列表项均保留列表前缀", () => {
    const doc = buildSlidesDocument("doc-scan", {}, [
      { id: "h1", type: "h", markdown: "# 总结页面" },
      {
        id: "list-1",
        type: "l",
        children: [
          {
            id: "it-1",
            type: "i",
            children: [{ id: "p-it-1", type: "p", markdown: "项一" }],
          },
          {
            id: "it-2",
            type: "i",
            ial: { "custom-slides-slot": "col-2" },
            children: [{ id: "p-it-2", type: "p", markdown: "项二（带插槽）" }],
          },
        ],
      },
      {
        id: "img-space-below",
        type: "p",
        markdown: "![space](assets/space.png)",
        ial: { "custom-slides-role": "image-right" },
      },
    ])

    const slide = doc.slides[0]
    expect(slide.frontmatter.layout).toBe("image-right")
    expect(slide.frontmatter.image).toBe("/assets/space.png")

    const b1 = slide.blocks.find(b => b.id === "p-it-1")
    const b2 = slide.blocks.find(b => b.id === "p-it-2")
    expect(b1?.rawMarkdown).toBe("- 项一")
    expect(b2?.rawMarkdown).toBe("- 项二（带插槽）")
  })

  it("场景 7：列表项解包后，首个子块之后的纯文本延续段不得被标记为列表项，也不渲染 ul/li 圆点", () => {
    const doc = buildSlidesDocument("doc-continuation", { "custom-slides-layout": "image-right" }, [
      {
        id: "list-cont",
        type: "l",
        children: [
          {
            id: "it-cont",
            type: "i",
            children: [
              { id: "p-main", type: "p", markdown: "列表项主文本" },
              { id: "p-plain", type: "p", markdown: "列表项下的纯文本说明" },
            ],
          },
        ],
      },
      { id: "img-c", type: "p", markdown: "![img](test.png)", ial: { "custom-slides-role": "image-right" } },
    ])

    const slide = doc.slides[0]
    const main = slide.blocks.find(b => b.id === "p-main")
    const plain = slide.blocks.find(b => b.id === "p-plain")

    expect(main?.isListItem).toBe(true)
    expect(main?.rawMarkdown).toBe("- 列表项主文本")
    expect(plain?.isListItem).toBe(false)
    expect(plain?.isListContinuation).toBe(true)
    expect(plain?.rawMarkdown).not.toMatch(/^[-*+]\s+/)

    const html = convertBlockToHtml(plain!)
    expect(html).not.toContain("<ul")
    expect(html).not.toContain("<li")
    expect(html).toContain("slide-list-continuation")
    expect(html).toContain("slide-list-continuation--unordered")
    expect(html).not.toContain("slide-list-continuation--no-marker")
    expect(html).toContain("列表项下的纯文本说明")
  })

  it("场景 8：多栏超级块卡片首项剥离圆点后，其直属普通文本归零缩进、直属子列表作一级列表起始、媒体块居中", async () => {
    const { renderSlideBlocksToHtml } = await import("../src/export/markdown-renderer")

    const doc = buildSlidesDocument("doc-card-align", { "custom-slides-layout": "cols-header" }, [
      { id: "h-top", type: "h", markdown: "## 怎么做出差异化呢？", content: "怎么做出差异化呢？" },
      {
        id: "sb-cols",
        type: "s",
        subType: "col",
        children: [
          {
            id: "l-col1",
            type: "l",
            children: [
              {
                id: "i-col1",
                type: "i",
                children: [
                  { id: "p-c1-title", type: "p", markdown: "这么多手写笔记……" },
                  { id: "p-c1-img", type: "p", markdown: "![img1](assets/1.png)" },
                ],
              },
            ],
          },
          {
            id: "l-col2",
            type: "l",
            children: [
              {
                id: "i-col2",
                type: "i",
                children: [
                  { id: "p-c2-title", type: "p", markdown: "人们希望手写什么呢？" },
                  { id: "p-c2-plain", type: "p", markdown: "我画的还不错吧？" },
                  { id: "p-c2-img", type: "p", markdown: "![img2](assets/2.png)" },
                ],
              },
            ],
          },
          {
            id: "l-col3",
            type: "l",
            children: [
              {
                id: "i-col3",
                type: "i",
                children: [
                  { id: "p-c3-title", type: "p", markdown: "找到需求背后的心理诉求" },
                  {
                    id: "l-c3-sub",
                    type: "l",
                    children: [
                      {
                        id: "i-c3-sub1",
                        type: "i",
                        children: [
                          { id: "p-c3-sub1", type: "p", markdown: "直属子项" },
                          {
                            id: "l-c3-grand",
                            type: "l",
                            children: [
                              {
                                id: "i-c3-grand1",
                                type: "i",
                                children: [{ id: "p-c3-grand1", type: "p", markdown: "孙级子项" }],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ])

    const slide = doc.slides[0]
    const plain2 = slide.blocks.find(b => b.id === "p-c2-plain")
    const sub3 = slide.blocks.find(b => b.id === "p-c3-sub1")
    const grand3 = slide.blocks.find(b => b.id === "p-c3-grand1")

    expect(plain2?.isListContinuation).toBe(true)
    expect(plain2?.isParentMarkerStripped).toBe(true)
    expect(plain2?.listLevel).toBe(0)

    // 卡片首项已剥离圆点，其直属子列表降为 level 0，孙级子列表为 level 1
    expect(sub3?.isListItem).toBe(true)
    expect(sub3?.listLevel).toBe(0)
    expect(grand3?.isListItem).toBe(true)
    expect(grand3?.listLevel).toBe(1)

    const slideHtml = renderSlideBlocksToHtml(slide)
    expect(slideHtml).toContain("slide-list-continuation--no-marker")
    expect(slideHtml).toContain("--slides-list-level:1")
    expect(slideHtml).toContain("slide-list-item--nested")
  })

  it("场景 9：常规列表解包后，子列表项与子列表下普通文本保留嵌套层级（--slides-list-level），且同栏第二项延续文本仍保留缩进", async () => {
    const { renderSlideBlocksToHtml } = await import("../src/export/markdown-renderer")

    const doc = buildSlidesDocument("doc-nested-unpack", { "custom-slides-layout": "image-right" }, [
      {
        id: "l-root",
        type: "l",
        subType: "o",
        markdown: "1. 父项\n   父项延续\n   - 子项\n     子项延续",
        children: [
          {
            id: "i-parent",
            type: "i",
            children: [
              { id: "p-parent", type: "p", markdown: "父项" },
              { id: "p-parent-cont", type: "p", markdown: "父项延续" },
              {
                id: "l-sub",
                type: "l",
                children: [
                  {
                    id: "i-sub",
                    type: "i",
                    children: [
                      { id: "p-sub", type: "p", markdown: "子项" },
                      { id: "p-sub-cont", type: "p", markdown: "子项延续" },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      { id: "img-right", type: "p", markdown: "![img](assets/r.png)", ial: { "custom-slides-role": "image-right" } },
    ])

    const slide = doc.slides[0]
    const parentCont = slide.blocks.find(b => b.id === "p-parent-cont")
    const subItem = slide.blocks.find(b => b.id === "p-sub")
    const subCont = slide.blocks.find(b => b.id === "p-sub-cont")

    expect(parentCont?.isListContinuation).toBe(true)
    expect(parentCont?.listType).toBe("ordered")
    expect(parentCont?.listLevel).toBe(0)
    expect(parentCont?.isParentMarkerStripped).toBeUndefined()

    expect(subItem?.isListItem).toBe(true)
    expect(subItem?.listLevel).toBe(1)
    expect(subItem?.listType).toBe("unordered")

    expect(subCont?.isListContinuation).toBe(true)
    expect(subCont?.listLevel).toBe(1)
    expect(subCont?.listType).toBe("unordered")

    const slideHtml = renderSlideBlocksToHtml(slide)
    expect(slideHtml).toContain("slide-list-continuation--ordered")
    expect(slideHtml).toContain("slide-list-continuation--unordered")
    expect(slideHtml).toContain("slide-list-item--nested")
    expect(slideHtml).toContain("--slides-list-level:1")
    expect(slideHtml).toContain("margin-left:1.25em")
  })

  it("场景 10：三端样式与隐藏标记规则不覆盖嵌套子列表缩进，并支持按列表类型归零延续文本与排除媒体块", async () => {
    const { generateStandaloneExportStyles } = await import("../src/export/standalone-template-styles")
    const { generatePdfExportStyles } = await import("../src/export/pdf-template-styles")
    const fs = await import("fs")
    const path = await import("path")
    const thumbScss = fs.readFileSync(
      path.join(__dirname, "../src/ui/tab/SlidesPresenterThumbnail.scss"),
      "utf8",
    )

    for (const css of [generateStandaloneExportStyles(), generatePdfExportStyles()]) {
      expect(css).toContain(".pdf-col li:not(.slide-list-item--nested)")
      expect(css).toContain(".slide-list-continuation--no-marker")
      expect(css).toContain('[data-hide-unordered-markers="true"] .slide-list-continuation.slide-list-continuation--unordered')
      expect(css).toContain('[data-hide-ordered-markers="true"] .slide-list-continuation.slide-list-continuation--ordered')
      expect(css).toContain('[data-hide-unordered-markers="true"] ul > li.slide-list-item--nested')
      expect(css).toContain(".slide-list-continuation:is(.slide-media-block, .slide-media-container, .slide-video-container, .slide-block--image, .slide-block--video, :has(img), :has(video))")
    }

    expect(thumbScss).toContain(".pdf-col li:not(.slide-list-item--nested)")
    expect(thumbScss).toContain(".slide-list-continuation--no-marker")
    expect(thumbScss).toContain(".slide-list-continuation.slide-list-continuation--unordered")
    expect(thumbScss).toContain("ul > li.slide-list-item--nested")
  })

  it("场景 11：已移除 --col-title-inset 与 syncSuperblockColTitleInsets，同时保留延续列表对齐与无标记修复", async () => {
    const fs = await import("fs")
    const path = await import("path")
    const { generateStandaloneExportStyles } = await import("../src/export/standalone-template-styles")
    const { generatePdfExportStyles } = await import("../src/export/pdf-template-styles")

    const clientHtml = fs.readFileSync(
      path.join(__dirname, "../public/slides-client/index.html"),
      "utf8",
    )
    const thumbScss = fs.readFileSync(
      path.join(__dirname, "../src/ui/tab/SlidesPresenterThumbnail.scss"),
      "utf8",
    )

    expect(clientHtml).not.toContain("syncSuperblockColTitleInsets")
    expect(clientHtml).not.toContain("--col-title-inset")
    expect(clientHtml).toContain("slide-list-continuation--no-marker")
    expect(clientHtml).toContain("--slides-list-level")
    expect(clientHtml).toContain("ul > li.slide-list-item--nested")
    expect(clientHtml).not.toMatch(/\.layout-cols-grid\s+\.slide-list-item\s*\{[^}]*list-style-type:\s*disc\s*!important/)

    expect(thumbScss).not.toContain("--col-title-inset")

    for (const css of [generateStandaloneExportStyles(), generatePdfExportStyles()]) {
      expect(css).not.toContain("--col-title-inset")
      expect(css).not.toContain("calc(var(--col-title-inset, 0px)")
    }
  })

  it("场景 12：custom-slides-align 属性支持解析、列表拆包继承、不跨标题继承与 HTML 类名输出", async () => {
    const { ATTR_ELEM_ALIGN } = await import("../src/types/slides-protocol")
    const { parseElementAttrs } = await import("../src/compiler/scope-mapper")
    const { buildSlidesDocument } = await import("../src/compiler/slides-ast-builder")
    const { convertBlockToHtml } = await import("../src/export/markdown-renderer")

    expect(parseElementAttrs({ [ATTR_ELEM_ALIGN]: "center" }).align).toBe("center")
    expect(parseElementAttrs({ [ATTR_ELEM_ALIGN]: "left" }).align).toBe("left")
    expect(parseElementAttrs({ [ATTR_ELEM_ALIGN]: "right" }).align).toBe("right")
    expect(parseElementAttrs({ [ATTR_ELEM_ALIGN]: "invalid" as string }).align).toBeUndefined()

    const docAst: any[] = [
      {
        id: "h-1",
        type: "NodeHeading",
        subtype: "h2",
        markdown: "## 标题",
        ial: { [ATTR_ELEM_ALIGN]: "right" },
      },
      {
        id: "p-after-h",
        type: "NodeParagraph",
        markdown: "普通段落不应继承上一标题的对齐方式",
      },
      {
        id: "list-1",
        type: "NodeList",
        subtype: "u",
        ial: { [ATTR_ELEM_ALIGN]: "center" },
        children: [
          {
            id: "li-1",
            type: "NodeListItem",
            subtype: "u",
            children: [
              {
                id: "li-1-p1",
                type: "NodeParagraph",
                markdown: "列表首段继承居中",
              },
              {
                id: "li-1-p2",
                type: "NodeParagraph",
                markdown: "显式左对齐覆盖父列表",
                ial: { [ATTR_ELEM_ALIGN]: "left" },
              },
            ],
          },
        ],
      },
    ]

    const doc = buildSlidesDocument("doc-align-1", {}, docAst)
    const blocks = doc.slides[0].blocks
    const headingBlock = blocks.find((b) => b.id === "h-1")
    const paraAfterHeading = blocks.find((b) => b.id === "p-after-h")
    const listFirstPara = blocks.find((b) => b.id === "li-1-p1")
    const listOverridePara = blocks.find((b) => b.id === "li-1-p2")

    expect(headingBlock?.align).toBe("right")
    expect(paraAfterHeading?.align).toBeUndefined()
    expect(listFirstPara?.align).toBe("center")
    expect(listOverridePara?.align).toBe("left")

    const headingHtml = convertBlockToHtml(headingBlock!)
    const overrideHtml = convertBlockToHtml(listOverridePara!)
    expect(headingHtml).toContain("slide-align--right")
    expect(overrideHtml).toContain("slide-align--left")
  })

  it("场景 13：预览端、导出端与演讲者缩略图均包含 .slide-align--left/center/right 样式覆盖规则", async () => {
    const fs = await import("fs")
    const path = await import("path")
    const { generateStandaloneExportStyles } = await import("../src/export/standalone-template-styles")
    const { generatePdfExportStyles } = await import("../src/export/pdf-template-styles")

    const clientHtml = fs.readFileSync(
      path.join(__dirname, "../public/slides-client/index.html"),
      "utf8",
    )
    const thumbScss = fs.readFileSync(
      path.join(__dirname, "../src/ui/tab/SlidesPresenterThumbnail.scss"),
      "utf8",
    )

    for (const content of [
      clientHtml,
      thumbScss,
      generateStandaloneExportStyles(),
      generatePdfExportStyles(),
    ]) {
      expect(content).toContain(".slide-align--left")
      expect(content).toContain(".slide-align--center")
      expect(content).toContain(".slide-align--right")
    }
  })

  it("场景 14：元素配置侧栏 (BlockInspectorSection.vue) 底部包含默认折叠的「高级设置」对齐控制", async () => {
    const fs = await import("fs")
    const path = await import("path")
    const sfc = fs.readFileSync(
      path.join(__dirname, "../src/ui/components/BlockInspectorSection.vue"),
      "utf8",
    )

    expect(sfc).toContain("isBlockAdvancedExpanded = ref(false)")
    expect(sfc).toContain("spm-advanced-menu")
    expect(sfc).toContain("高级设置")
    expect(sfc).toContain("elemAlign")
    expect(sfc).toContain("update:elemAlign")
    expect(sfc).toContain("ALIGN_OPTIONS")
  })

  it("场景 15：多栏卡片内解包的有序子列表（及非 1 起始列表）在预览端与导出端保留 start/value 序号", async () => {
    const fs = await import("fs")
    const path = await import("path")

    const colSuperBlock: ISiYuanBlockNode = {
      id: "sb-ordered-card",
      type: "NodeSuperBlock",
      subType: "col",
      children: [
        {
          id: "col-1-list",
          type: "l",
          subType: "u",
          children: [
            {
              id: "col-1-li",
              type: "i",
              children: [{ id: "col-1-p", type: "p", markdown: "左栏标题", content: "左栏标题" }],
            },
          ],
        },
        {
          id: "col-2-list",
          type: "l",
          subType: "u",
          children: [
            {
              id: "col-2-li",
              type: "i",
              children: [
                { id: "col-2-p", type: "p", markdown: "LLM Wiki 产品化思考", content: "LLM Wiki 产品化思考" },
                {
                  id: "col-2-nested-ol",
                  type: "l",
                  subType: "o",
                  children: [
                    {
                      id: "col-2-ol-i1",
                      type: "i",
                      children: [{ id: "col-2-ol-p1", type: "p", markdown: "产品形态", content: "产品形态" }],
                    },
                    {
                      id: "col-2-ol-i2",
                      type: "i",
                      children: [{ id: "col-2-ol-p2", type: "p", markdown: "文档组织", content: "文档组织" }],
                    },
                    {
                      id: "col-2-ol-i3",
                      type: "i",
                      children: [{ id: "col-2-ol-p3", type: "p", markdown: "Wiki", content: "Wiki" }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    }

    const doc = buildSlidesDocument("doc-ordered-card", { "custom-slides-layout": "two-cols-header" }, [colSuperBlock])
    const blocks = doc.slides[0].blocks
    const b1 = blocks.find((b) => b.id === "col-2-ol-p1")!
    const b2 = blocks.find((b) => b.id === "col-2-ol-p2")!
    const b3 = blocks.find((b) => b.id === "col-2-ol-p3")!

    expect(b1.rawMarkdown).toBe("1. 产品形态")
    expect(b2.rawMarkdown).toBe("2. 文档组织")
    expect(b3.rawMarkdown).toBe("3. Wiki")

    expect(convertBlockToHtml(b1)).toContain('<ol class="pdf-list pdf-list--ordered">')
    expect(convertBlockToHtml(b2)).toContain('<ol class="pdf-list pdf-list--ordered" start="2">')
    expect(convertBlockToHtml(b3)).toContain('<ol class="pdf-list pdf-list--ordered" start="3">')

    const clientHtml = fs.readFileSync(
      path.join(__dirname, "../public/slides-client/index.html"),
      "utf8",
    )
    expect(clientHtml).toContain("start=\"${orderedStart}\"")
    expect(clientHtml).toContain("value=\"${item.order}\"")
  })

  it("场景 16：常规单栏 4 级嵌套无序列表（末级为单段落无属性）统一拆包并逐级递增缩进，第 3 级起固定为 square", async () => {
    const { renderSlideBlocksToHtml } = await import("../src/export/markdown-renderer")

    const doc = buildSlidesDocument("doc-deep-nested-ul", {}, [
      { id: "h-title", type: "h", markdown: "## 标题", content: "标题" },
      {
        id: "l-1",
        type: "l",
        subType: "u",
        children: [
          {
            id: "i-1",
            type: "i",
            children: [
              { id: "p-1", type: "p", markdown: "111", content: "111" },
              {
                id: "l-2",
                type: "l",
                subType: "u",
                children: [
                  {
                    id: "i-2",
                    type: "i",
                    children: [
                      { id: "p-2", type: "p", markdown: "1234-L2", content: "1234-L2" },
                      {
                        id: "l-3",
                        type: "l",
                        subType: "u",
                        children: [
                          {
                            id: "i-3",
                            type: "i",
                            children: [
                              { id: "p-3", type: "p", markdown: "1234-L3", content: "1234-L3" },
                              {
                                id: "l-4",
                                type: "l",
                                subType: "u",
                                children: [
                                  {
                                    id: "i-4",
                                    type: "i",
                                    children: [{ id: "p-4", type: "p", markdown: "1234-L4", content: "1234-L4" }],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ])

    const blocks = doc.slides[0].blocks
    const b1 = blocks.find((b) => b.id === "p-1")
    const b2 = blocks.find((b) => b.id === "p-2")
    const b3 = blocks.find((b) => b.id === "p-3")
    const b4 = blocks.find((b) => b.id === "p-4")

    expect(b1?.isListItem).toBe(true)
    expect(b1?.listLevel).toBe(0)
    expect(b2?.isListItem).toBe(true)
    expect(b2?.listLevel).toBe(1)
    expect(b3?.isListItem).toBe(true)
    expect(b3?.listLevel).toBe(2)
    expect(b4?.isListItem).toBe(true)
    expect(b4?.listLevel).toBe(3)

    const slideHtml = renderSlideBlocksToHtml(doc.slides[0])
    expect(slideHtml).toContain("--slides-list-level:1;margin-left:1.25em;list-style-type:circle !important;")
    expect(slideHtml).toContain("--slides-list-level:2;margin-left:2.50em;list-style-type:square !important;")
    expect(slideHtml).toContain("--slides-list-level:3;margin-left:3.75em;list-style-type:square !important;")
  })

  it("场景 17：常规单栏 3 级嵌套有序列表与超级块内嵌套 3 级列表均持续递增 listLevel 且有序序号保持 decimal", async () => {
    const doc = buildSlidesDocument("doc-deep-nested-ol", {}, [
      {
        id: "ol-1",
        type: "l",
        subType: "o",
        children: [
          {
            id: "oi-1",
            type: "i",
            children: [
              { id: "op-1", type: "p", markdown: "一级", content: "一级" },
              {
                id: "ol-2",
                type: "l",
                subType: "o",
                children: [
                  {
                    id: "oi-2",
                    type: "i",
                    children: [
                      { id: "op-2", type: "p", markdown: "二级", content: "二级" },
                      {
                        id: "ol-3",
                        type: "l",
                        subType: "o",
                        children: [
                          {
                            id: "oi-3",
                            type: "i",
                            children: [{ id: "op-3", type: "p", markdown: "三级", content: "三级" }],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: "sb-cols-nested",
        type: "NodeSuperBlock",
        subType: "col",
        children: [
          {
            id: "sb-l1",
            type: "l",
            subType: "u",
            children: [
              {
                id: "sb-i1",
                type: "i",
                children: [
                  { id: "sb-p1", type: "p", markdown: "栏内一级", content: "栏内一级" },
                  {
                    id: "sb-l2",
                    type: "l",
                    subType: "u",
                    children: [
                      {
                        id: "sb-i2",
                        type: "i",
                        children: [
                          { id: "sb-p2", type: "p", markdown: "栏内二级", content: "栏内二级" },
                          {
                            id: "sb-l3",
                            type: "l",
                            subType: "u",
                            children: [
                              {
                                id: "sb-i3",
                                type: "i",
                                children: [{ id: "sb-p3", type: "p", markdown: "栏内三级", content: "栏内三级" }],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
          { id: "sb-r", type: "p", markdown: "右栏", content: "右栏" },
        ],
      },
    ])

    const blocks = doc.slides[0].blocks
    expect(blocks.find((b) => b.id === "op-1")?.listLevel).toBe(0)
    expect(blocks.find((b) => b.id === "op-2")?.listLevel).toBe(1)
    expect(blocks.find((b) => b.id === "op-3")?.listLevel).toBe(2)

    const sbBlock = blocks.find((b) => b.id === "sb-cols-nested")!
    const sbLeftItems = sbBlock.children?.[0]?.children || []
    expect(sbLeftItems.find((b) => b.id === "sb-p1")?.listLevel).toBe(0)
    expect(sbLeftItems.find((b) => b.id === "sb-p2")?.listLevel).toBe(1)
    expect(sbLeftItems.find((b) => b.id === "sb-p3")?.listLevel).toBe(2)

    const html3 = convertBlockToHtml(blocks.find((b) => b.id === "op-3")!)
    expect(html3).toContain("margin-left:2.50em;list-style-type:decimal !important;")
  })

  it("场景 18：四端渲染器第 3 级起固定为 square 且包含相邻拆包列表块间距收敛样式", async () => {
    const fs = await import("fs")
    const path = await import("path")
    const { generateStandaloneExportStyles } = await import("../src/export/standalone-template-styles")
    const { generatePdfExportStyles } = await import("../src/export/pdf-template-styles")
    const { getBlockRenderingSection } = await import("../src/export/standalone-runtime-sections/block-rendering")

    const clientHtml = fs.readFileSync(
      path.join(__dirname, "../public/slides-client/index.html"),
      "utf8",
    )
    const thumbScss = fs.readFileSync(
      path.join(__dirname, "../src/ui/tab/SlidesPresenterThumbnail.scss"),
      "utf8",
    )
    const runtimeCode = getBlockRenderingSection()

    expect(clientHtml).toContain("level === 1 ? 'circle' : 'square'")
    expect(runtimeCode).toContain("lvl === 1 ? 'circle' : 'square'")

    for (const styleContent of [
      clientHtml,
      thumbScss,
      generateStandaloneExportStyles(),
      generatePdfExportStyles(),
    ]) {
      expect(styleContent).toContain(":has(> :is(ul, ol):only-child")
      expect(styleContent).toContain("ul ul ul")
    }
  })
})
