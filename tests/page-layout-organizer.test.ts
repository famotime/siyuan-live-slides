import { describe, expect, it } from "vitest"
import { assignChapterNumbers, organizePageLayouts } from "../src/compiler/page-layout-organizer"
import type { ISlidesVirtualPage } from "../src/types/slides-protocol"

function makePage(partial: Partial<ISlidesVirtualPage>): ISlidesVirtualPage {
  return {
    pageIndex: 1,
    startBlockId: "p-1",
    frontmatter: { layout: "default" },
    notes: "",
    noteBlocks: [],
    blocks: [],
    rawMarkdown: "",
    ...partial,
  }
}

describe("page-layout-organizer (页面版式组织与章节编号)", () => {
  it("organizePageLayouts 应为 cols-header 页自动推导 header 与 col-1/col-2 插槽并清洗首项列表标记", () => {
    const page = makePage({
      frontmatter: { layout: "cols-header" },
      blocks: [
        { id: "h1", type: "h", content: "总标题", rawMarkdown: "# 总标题", attributes: {} },
        { id: "i1", type: "i", content: "- 左栏标题", rawMarkdown: "- 左栏标题", isListItem: true, attributes: {} },
        { id: "i2", type: "i", content: "- 右栏标题", rawMarkdown: "- 右栏标题", isListItem: true, attributes: {} },
      ],
    })

    organizePageLayouts([page])

    expect(page.blocks[0].slot).toBe("header")
    expect(page.blocks[1].slot).toBe("col-1")
    expect(page.blocks[1].rawMarkdown).toBe("左栏标题")
    expect(page.blocks[2].slot).toBe("col-2")
    expect(page.blocks[2].rawMarkdown).toBe("右栏标题")
    expect(page.rawMarkdown).toContain("# 总标题")
  })

  it("organizePageLayouts 应保持顺序流式切分中通栏正文段落不误填 col-1，并过滤 slot-divider-right", () => {
    const page = makePage({
      frontmatter: { layout: "cols-header" },
      blocks: [
        { id: "h1", type: "h", content: "总标题", rawMarkdown: "# 总标题", attributes: {} },
        { id: "p-lead", type: "p", content: "导语说明", rawMarkdown: "导语说明", attributes: {} },
        { id: "div", type: "p", content: "::right::", rawMarkdown: "::right::", slot: "slot-divider-right", attributes: {} },
        { id: "i1", type: "i", content: "- 卡片 A", rawMarkdown: "- 卡片 A", isListItem: true, attributes: {} },
        { id: "i2", type: "i", content: "- 卡片 B", rawMarkdown: "- 卡片 B", isListItem: true, attributes: {} },
      ],
    })

    organizePageLayouts([page])

    expect(page.blocks.find(b => b.id === "h1")?.slot).toBe("header")
    expect(page.blocks.find(b => b.id === "p-lead")?.slot).toBeUndefined()
    expect(page.blocks.find(b => b.id === "i1")?.slot).toBe("col-1")
    expect(page.blocks.find(b => b.id === "i2")?.slot).toBe("col-2")
    expect(page.rawMarkdown).not.toContain("::right::")
  })

  it("assignChapterNumbers 应按可见顺序为 chapter 页自动递增编号，跳过隐藏页且保留显式 chapterNo", () => {
    const pages: ISlidesVirtualPage[] = [
      makePage({ pageIndex: 1, frontmatter: { layout: "cover" } }),
      makePage({ pageIndex: 2, frontmatter: { layout: "chapter" } }),
      makePage({ pageIndex: 3, frontmatter: { layout: "chapter", hide: true } }),
      makePage({ pageIndex: 4, frontmatter: { layout: "chapter", chapterNo: 99 } }),
      makePage({ pageIndex: 5, frontmatter: { layout: "chapter" } }),
    ]

    assignChapterNumbers(pages)

    expect(pages[0].frontmatter.chapterNo).toBeUndefined()
    expect(pages[1].frontmatter.chapterNo).toBe(1)
    expect(pages[2].frontmatter.chapterNo).toBeUndefined()
    expect(pages[3].frontmatter.chapterNo).toBe(99)
    expect(pages[4].frontmatter.chapterNo).toBe(3)
  })
})
