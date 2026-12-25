import { describe, expect, it } from "vitest"
import { resolveEditTarget } from "../src/ui/tab/edit-target-resolver"
import type { ISlidesDocument } from "../src/types/slides-protocol"

function makeDoc(slides: any[], docId = "doc-root"): ISlidesDocument {
  return {
    docId,
    config: {
      theme: "apple-basic",
      aspectRatio: "16/9",
      defaultTransition: "none",
      colorSchema: "auto",
    },
    slides,
  }
}

describe("resolveEditTarget (放映原位编辑目标块智能定位)", () => {
  it("已选中有效正文块时应返回块聚焦模式", () => {
    const doc = makeDoc([
      {
        pageIndex: 1,
        startBlockId: "doc-root",
        frontmatter: {},
        notes: "",
        rawMarkdown: "",
        blocks: [{ id: "b-1" }, { id: "b-2" }],
      },
    ])

    expect(resolveEditTarget(doc, 1, "b-2")).toEqual({
      blockId: "b-2",
      initialFocusMode: true,
      title: "编辑第 1 页 · 当前块",
    })
  })

  it("未选中块或选中分页分割线/文档根块时，应定位当前页首个正文块并展开文档上下文", () => {
    const doc = makeDoc([
      {
        pageIndex: 1,
        startBlockId: "doc-root",
        frontmatter: {},
        notes: "",
        rawMarkdown: "",
        blocks: [{ id: "p1-b1" }],
      },
      {
        pageIndex: 2,
        startBlockId: "hr-2",
        frontmatter: {},
        notes: "",
        rawMarkdown: "",
        blocks: [{ id: "p2-b1" }, { id: "p2-b2" }],
      },
    ])

    expect(resolveEditTarget(doc, 2)).toEqual({
      blockId: "p2-b1",
      initialFocusMode: false,
      title: "编辑第 2 页",
    })

    // 传入分割线 ID 时自动跳过，降级为当前页首个内容块
    expect(resolveEditTarget(doc, 2, "hr-2")).toEqual({
      blockId: "p2-b1",
      initialFocusMode: false,
      title: "编辑第 2 页",
    })

    // 传入文档根 ID 时自动跳过
    expect(resolveEditTarget(doc, 1, "doc-root")).toEqual({
      blockId: "p1-b1",
      initialFocusMode: false,
      title: "编辑第 1 页",
    })
  })

  it("存在隐藏页时应按可见页顺序精准定位", () => {
    const doc = makeDoc([
      {
        pageIndex: 1,
        startBlockId: "doc-root",
        frontmatter: {},
        notes: "",
        rawMarkdown: "",
        blocks: [{ id: "v1-b1" }],
      },
      {
        pageIndex: 2,
        startBlockId: "hr-hidden",
        frontmatter: { hide: true },
        notes: "",
        rawMarkdown: "",
        blocks: [{ id: "hidden-b1" }],
      },
      {
        pageIndex: 3,
        startBlockId: "hr-3",
        frontmatter: {},
        notes: "",
        rawMarkdown: "",
        blocks: [{ id: "v2-b1" }],
      },
    ])

    expect(resolveEditTarget(doc, 2)).toEqual({
      blockId: "v2-b1",
      initialFocusMode: false,
      title: "编辑第 2 页",
    })
  })

  it("正文块为空时应依次回退至侧边配图、备注块、allBlockIds 与文档根 ID", () => {
    const doc = makeDoc([
      {
        pageIndex: 1,
        startBlockId: "hr-1",
        frontmatter: {},
        notes: "",
        rawMarkdown: "",
        blocks: [],
        imageBlockId: "img-1",
      },
      {
        pageIndex: 2,
        startBlockId: "hr-2",
        frontmatter: {},
        notes: "",
        rawMarkdown: "",
        blocks: [],
        noteBlocks: [{ id: "note-2" }],
      },
      {
        pageIndex: 3,
        startBlockId: "hr-3",
        frontmatter: {},
        notes: "",
        rawMarkdown: "",
        blocks: [],
        allBlockIds: ["hr-3", "nested-3"],
      },
      {
        pageIndex: 4,
        startBlockId: "hr-4",
        frontmatter: {},
        notes: "",
        rawMarkdown: "",
        blocks: [],
      },
    ])

    expect(resolveEditTarget(doc, 1)?.blockId).toBe("img-1")
    expect(resolveEditTarget(doc, 2)?.blockId).toBe("note-2")
    expect(resolveEditTarget(doc, 3)?.blockId).toBe("nested-3")
    expect(resolveEditTarget(doc, 4)?.blockId).toBe("doc-root")
  })

  it("无文档快照时仅在存在 preferredBlockId 时返回单块目标", () => {
    expect(resolveEditTarget(null, 1)).toBeNull()
    expect(resolveEditTarget(null, 1, "only-block")).toEqual({
      blockId: "only-block",
      initialFocusMode: true,
      title: "编辑当前块",
    })
  })
})
