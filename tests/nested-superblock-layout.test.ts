import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { buildSlidesDocument } from "../src/compiler/slides-ast-builder"
import { scanAndTagListSuperBlocks, scanAndTagSuperBlocks } from "../src/compiler/superblock-scanner"
import { computeSlideClicksPlan, getBlockClickStatus } from "../src/engine/v-click-resolver"
import { renderSlideBlocksToHtml } from "../src/export/markdown-renderer"
import { generatePdfExportStyles } from "../src/export/pdf-template-styles"
import { getNavigationHelpersSection } from "../src/export/standalone-runtime-sections/navigation-helpers"
import { getBlockRenderingSection } from "../src/export/standalone-runtime-sections/block-rendering"
import { generateStandaloneExportStyles } from "../src/export/standalone-template-styles"
import { buildStandaloneHtml, collectDocAssetsAsBase64Map } from "../src/export/single-html-exporter"
import type { ISiYuanBlockNode } from "../src/types/slides-protocol"
import { ATTR_ELEM_CLICK, ATTR_PAGE_LAYOUT } from "../src/types/slides-protocol"

describe("Nested SuperBlock Layout & Containment (多栏列表项内嵌套超级块与图片尺寸约束)", () => {
  it("多栏列表项包含横向双图超级块时，编译器保留嵌套超级块分栏结构并重写资源路径", () => {
    const blocks: ISiYuanBlockNode[] = [
      { id: "div-1", type: "tb", markdown: "---", ial: {} },
      { id: "h-1", type: "h", markdown: "## 测试", content: "测试", ial: {} },
      {
        id: "sb-outer",
        type: "s",
        subType: "col",
        children: [
          {
            id: "list-col1",
            type: "l",
            subType: "u",
            children: [
              {
                id: "item-111",
                type: "i",
                children: [
                  { id: "p-111", type: "p", markdown: "111", content: "111" },
                  {
                    id: "sb-inner-imgs",
                    type: "s",
                    subType: "col",
                    children: [
                      {
                        id: "img-left",
                        type: "p",
                        markdown: "![应用大小](assets/app-size.png)",
                        ial: { style: "width: calc(40% - 8px); flex: none; color: #ffffff;" },
                      },
                      {
                        id: "img-right",
                        type: "p",
                        markdown: "![图标网格](assets/icons.png)",
                        ial: { style: "width: calc(60% - 8px); flex: none;" },
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            id: "list-col2",
            type: "l",
            subType: "u",
            children: [
              {
                id: "item-222",
                type: "i",
                children: [
                  { id: "p-222", type: "p", markdown: "222", content: "222" },
                  { id: "p-222-body", type: "p", markdown: "测试", content: "测试" },
                ],
              },
            ],
          },
        ],
      },
    ]

    const scanRes = scanAndTagListSuperBlocks("doc-nested-sb", blocks)
    expect(scanRes.newTracked).toHaveLength(1)

    const doc = buildSlidesDocument("doc-nested-sb", {}, blocks)
    expect(doc.slides).toHaveLength(1)
    const slide = doc.slides[0]
    expect(slide.frontmatter.layout).toBe("cols-header")

    const col1Blocks = slide.blocks.filter(b => b.slot === "col-1")
    expect(col1Blocks).toHaveLength(2)
    expect(col1Blocks[0].rawMarkdown).toBe("111")

    const innerSb = col1Blocks[1]
    expect(innerSb.id).toBe("sb-inner-imgs")
    expect(innerSb.isSuperBlock).toBe(true)
    expect(innerSb.superBlockLayout).toBe("col")
    expect(innerSb.layoutRatio).toBe("4:6")
    expect(innerSb.isListContinuation).toBe(true)
    expect(innerSb.isParentMarkerStripped).toBe(true)
    expect(innerSb.children).toHaveLength(2)

    const leftChild = innerSb.children![0]
    const rightChild = innerSb.children![1]
    expect(leftChild.rawMarkdown).toBe("![应用大小](/assets/app-size.png)")
    expect(rightChild.rawMarkdown).toBe("![图标网格](/assets/icons.png)")
    // 剥离思源分栏的 width: calc(...) 与 flex: none，同时保留用户自定义 color 样式
    expect(leftChild.attributes?.style).toBe("color: #ffffff")
    expect(rightChild.attributes?.style).toBeUndefined()
  })

  it("列表项内嵌套“图+文”超级块不得被误判或打标为整页 image-left / image-right 版式", () => {
    const blocks: ISiYuanBlockNode[] = [
      { id: "div-1", type: "tb", markdown: "---", ial: {} },
      { id: "h-title", type: "h", markdown: "## 双栏卡片对比", ial: {} },
      {
        id: "sb-outer",
        type: "s",
        subType: "col",
        children: [
          {
            id: "item-1",
            type: "i",
            children: [
              { id: "p-1", type: "p", markdown: "方案一" },
              {
                id: "sb-nested-img-text",
                type: "s",
                subType: "col",
                children: [
                  { id: "nested-img", type: "p", markdown: "![左图](assets/left.png)", ial: {} },
                  { id: "nested-txt", type: "p", markdown: "右侧补充说明", ial: {} },
                ],
              },
            ],
          },
          {
            id: "item-2",
            type: "i",
            children: [{ id: "p-2", type: "p", markdown: "方案二" }],
          },
        ],
      },
    ]

    const imgTagChanges = scanAndTagSuperBlocks(blocks)
    expect(imgTagChanges).toHaveLength(0)
    expect(blocks[2].children![0].children![1].children![0].ial?.[ATTR_PAGE_LAYOUT]).toBeUndefined()

    scanAndTagListSuperBlocks("doc-no-hijack", blocks)
    const doc = buildSlidesDocument("doc-no-hijack", {}, blocks)
    const slide = doc.slides[0]
    expect(slide.frontmatter.layout).toBe("cols-header")
    expect(slide.frontmatter.image).toBeUndefined()

    const col1Sb = slide.blocks.find(b => b.id === "sb-nested-img-text")
    expect(col1Sb).toBeDefined()
    expect(col1Sb?.isSuperBlock).toBe(true)
    expect(col1Sb?.superBlockLayout).toBe("col")
    expect(col1Sb?.children).toHaveLength(2)
  })

  it("横向嵌套超级块的某一栏包含多子块时，自动收敛为纵向 row 包装保持列数一一对应", () => {
    const blocks: ISiYuanBlockNode[] = [
      { id: "div-1", type: "tb", markdown: "---", ial: {} },
      {
        id: "outer-list",
        type: "l",
        subType: "u",
        children: [
          {
            id: "outer-item",
            type: "i",
            children: [
              { id: "outer-title", type: "p", markdown: "外层列表项" },
              {
                id: "sb-regular",
                type: "s",
                subType: "col",
                children: [
                  {
                    id: "col-left-item",
                    type: "i",
                    children: [
                      { id: "left-title", type: "p", markdown: "左栏标题" },
                      { id: "left-img", type: "p", markdown: "![左图](assets/l.png)" },
                    ],
                  },
                  {
                    id: "col-right-img",
                    type: "p",
                    markdown: "![右图](assets/r.png)",
                  },
                ],
              },
            ],
          },
        ],
      },
    ]

    const doc = buildSlidesDocument("doc-multi-in-col", {}, blocks)
    const sb = doc.slides[0].blocks.find(b => b.id === "sb-regular")!
    expect(sb).toBeDefined()
    expect(sb.isSuperBlock).toBe(true)
    expect(sb.superBlockLayout).toBe("col")
    expect(sb.children).toHaveLength(2)
    expect(sb.children![0].isSuperBlock).toBe(true)
    expect(sb.children![0].superBlockLayout).toBe("row")
    expect(sb.children![0].children).toHaveLength(2)
    expect(sb.children![1].id).toBe("col-right-img")
  })

  it("v-click 步进调度支持嵌套超级块整体及内部子块独立渐进（引擎与独立导出端一致）", () => {
    const blocks: ISiYuanBlockNode[] = [
      { id: "h-1", type: "h", markdown: "## 分步展示", ial: {} },
      {
        id: "sb-outer",
        type: "s",
        subType: "col",
        children: [
          {
            id: "item-1",
            type: "i",
            ial: { [ATTR_ELEM_CLICK]: "+1" },
            children: [
              { id: "p-1", type: "p", markdown: "左栏标题" },
              {
                id: "sb-inner",
                type: "s",
                subType: "col",
                children: [
                  { id: "c-img1", type: "p", markdown: "![图1](assets/1.png)" },
                  { id: "c-img2", type: "p", markdown: "![图2](assets/2.png)", ial: { [ATTR_ELEM_CLICK]: "+1" } },
                ],
              },
            ],
          },
          {
            id: "item-2",
            type: "i",
            children: [{ id: "p-2", type: "p", markdown: "右栏标题" }],
          },
        ],
      },
    ]

    scanAndTagListSuperBlocks("doc-vclick-nested", blocks)
    const doc = buildSlidesDocument("doc-vclick-nested", {}, blocks)
    const slide = doc.slides[0]
    const plan = computeSlideClicksPlan(slide.blocks)

    expect(plan.maxStep).toBe(2)
    const innerSb = slide.blocks.find(b => b.id === "sb-inner")!
    const img1 = innerSb.children![0]
    const img2 = innerSb.children![1]

    expect(getBlockClickStatus(innerSb, 0, plan)).toBe("v-click-hidden")
    expect(getBlockClickStatus(innerSb, 1, plan)).toBe("v-click-visible")
    expect(getBlockClickStatus(img1, 1, plan)).toBe("v-click-visible")
    expect(getBlockClickStatus(img2, 1, plan)).toBe("v-click-hidden")
    expect(getBlockClickStatus(img2, 2, plan)).toBe("v-click-visible")

    // 校验 standalone navigation-helpers 同构调度
    const navCode = getNavigationHelpersSection()
    const factory = new Function(
      "window",
      "document",
      "viewport",
      "baseWidth",
      "baseHeight",
      "renderSlide",
      "currentIndex",
      `${navCode}\nreturn { computeSlideClicksPlanStandalone, getBlockClickStatusStandalone }`,
    )
    const mockWin = { addEventListener: () => {}, innerWidth: 1280, innerHeight: 720 }
    const mockDoc = { addEventListener: () => {}, fullscreenElement: null, body: { classList: { add: () => {}, remove: () => {} } } }
    const { computeSlideClicksPlanStandalone, getBlockClickStatusStandalone } = factory(
      mockWin,
      mockDoc,
      null,
      960,
      540,
      () => {},
      0,
    )
    const standalonePlan = computeSlideClicksPlanStandalone(slide.blocks)
    expect(standalonePlan.maxStep).toBe(2)
    expect(getBlockClickStatusStandalone(innerSb, 1, standalonePlan)).toBe("v-click-visible")
    expect(getBlockClickStatusStandalone(img2, 1, standalonePlan)).toBe("v-click-hidden")
    expect(getBlockClickStatusStandalone(img2, 2, standalonePlan)).toBe("v-click-visible")
  })

  it("PDF/缩略图渲染器、单文件 HTML 导出与沙箱客户端均输出嵌套超级块横向网格与尺寸约束", async () => {
    const blocks: ISiYuanBlockNode[] = [
      { id: "h-1", type: "h", markdown: "## 测试", ial: {} },
      {
        id: "sb-outer",
        type: "s",
        subType: "col",
        children: [
          {
            id: "item-1",
            type: "i",
            children: [
              { id: "p-111", type: "p", markdown: "111" },
              {
                id: "sb-imgs",
                type: "s",
                subType: "col",
                children: [
                  { id: "img-a", type: "p", markdown: "![图A](assets/a.png)", ial: { style: "width: calc(30% - 10px); flex: none;" } },
                  { id: "img-b", type: "p", markdown: "![图B](assets/b.png)", ial: { style: "width: calc(70% - 10px); flex: none;" } },
                ],
              },
            ],
          },
          {
            id: "item-2",
            type: "i",
            children: [{ id: "p-222", type: "p", markdown: "222" }],
          },
        ],
      },
    ]

    scanAndTagListSuperBlocks("doc-render-all", blocks)
    const doc = buildSlidesDocument("doc-render-all", {}, blocks)
    const slide = doc.slides[0]

    // 1. PDF / 演讲者缩略图 HTML 渲染
    const pdfHtml = renderSlideBlocksToHtml(slide)
    expect(pdfHtml).toContain("slide-superblock slide-superblock--col")
    expect(pdfHtml).toContain("--slide-sb-cols:minmax(0, 3fr) minmax(0, 7fr)")
    expect(pdfHtml).toContain("slide-superblock-col")
    expect(pdfHtml).toContain("/assets/a.png")
    expect(pdfHtml).toContain("/assets/b.png")

    // 2. Standalone & PDF 样式包含嵌套超级块约束
    const standaloneCss = generateStandaloneExportStyles()
    const pdfCss = generatePdfExportStyles({ pageRatio: "16:9" })
    for (const css of [standaloneCss, pdfCss]) {
      expect(css).toContain(".slide-superblock.slide-superblock--col")
      expect(css).toContain("var(--slide-sb-cols, repeat(2, minmax(0, 1fr)))")
      expect(css).toContain("object-fit: contain !important")
    }

    // 3. 单文件 HTML Base64 内联可递归覆盖嵌套超级块内图片
    const b64Map = await collectDocAssetsAsBase64Map(doc, {
      fetcher: async (u) => (u.includes("a.png") ? "QUJD" : "REVGRw=="),
    })
    const exportedHtml = buildStandaloneHtml(doc, { inlineAssetBase64Map: b64Map })
    expect(exportedHtml).toContain("data:image/png;base64,QUJD")
    expect(exportedHtml).toContain("data:image/png;base64,REVGRw==")

    // 4. Standalone renderBlock 运行时执行结果校验
    const blockRenderingCode = getBlockRenderingSection()
    const createdEls: any[] = []
    const makeMockEl = (tag: string) => {
      const classes = new Set<string>()
      const props = new Map<string, string>()
      const el: any = {
        tagName: tag.toUpperCase(),
        children: [] as any[],
        attributes: {} as Record<string, string>,
        innerHTML: "",
        style: {
          cssText: "",
          setProperty: (k: string, v: string) => { props.set(k, v) },
          getPropertyValue: (k: string) => props.get(k) || "",
        },
        classList: {
          add: (...names: string[]) => names.forEach(n => classes.add(n)),
          contains: (n: string) => classes.has(n),
        },
        setAttribute: (k: string, v: string) => { el.attributes[k] = v },
        appendChild: (c: any) => { el.children.push(c); return c },
      }
      createdEls.push(el)
      return el
    }
    const blockFactory = new Function(
      "document",
      "currentClicksPlan",
      "currentClickStep",
      "currentClickBlocks",
      "isRenderingOverviewThumb",
      "getBlockClickStatusStandalone",
      "hljsLoadedRevision",
      "resolveClientShowLineNumbers",
      "resolveClientLineNoWidth",
      "highlightClientCodeLines",
      `${blockRenderingCode}\nreturn { renderBlock, cleanColList }`,
    )
    const { renderBlock, cleanColList } = blockFactory(
      { createElement: makeMockEl },
      null,
      0,
      [],
      true,
      () => "v-click-visible",
      { value: 0 },
      () => false,
      () => "1.5em",
      () => [],
    )
    const cleanedCol1 = cleanColList(slide.blocks.filter(b => b.slot === "col-1"))
    expect(cleanedCol1).toHaveLength(2)
    const sbDom = renderBlock(cleanedCol1[1], "")
    expect(sbDom.classList.contains("slide-superblock")).toBe(true)
    expect(sbDom.classList.contains("slide-superblock--col")).toBe(true)
    expect(sbDom.style.getPropertyValue("--slide-sb-cols")).toBe("minmax(0, 3fr) minmax(0, 7fr)")
    expect(sbDom.children).toHaveLength(2)
    expect(sbDom.children[0].className).toBe("slide-superblock-col")
    expect(sbDom.children[0].children[0].innerHTML).toContain("/assets/a.png")
    expect(sbDom.children[1].children[0].innerHTML).toContain("/assets/b.png")

    // 5. 沙箱客户端包含嵌套超级块渲染与溢出修补
    const sandboxHtml = fs.readFileSync(path.join(process.cwd(), "public/slides-client/index.html"), "utf8")
    expect(sandboxHtml).toContain("function getSuperBlockGridColsStyle(")
    expect(sandboxHtml).toContain("slidesBlockHelpers")
    expect(sandboxHtml).toContain(".slide-superblock.slide-superblock--col")
    expect(sandboxHtml).toContain(".slide-block:has(> .slide-superblock--col)")
    expect(sandboxHtml).toContain("minmax(0, ${n}fr)")
  })
})
