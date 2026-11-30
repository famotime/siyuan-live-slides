import { describe, expect, it, vi, beforeEach } from "vitest"
import * as apiModule from "../src/api"
import * as selectionMirrorModule from "../src/sync/selection-mirror"
import { globalDocumentCompiler } from "../src/compiler/document-compiler"
import { insertNoteMarkdown, markNoteBlockAttrs } from "../src/ui/dock/actions/note-insert"
import type { ISlidesVirtualPage } from "../src/types/slides-protocol"

/**
 * RF-034 领域级单测：讲稿块插入定位（下页起始块前 → 末块后 → 文档尾三段式）
 * 与属性标记（ATTR_ELEM_NOTE 内核 + 编译 override + 选区镜像）。
 */
function makeSlide(id: string, overrides: Partial<ISlidesVirtualPage> = {}): ISlidesVirtualPage {
  return {
    pageIndex: 1,
    startBlockId: id,
    blocks: [{ id: `${id}-last` }],
    ...overrides,
  } as any
}

describe("note-insert (讲稿块插入定位与属性标记)", () => {
  let insertSpy: any
  let appendSpy: any

  beforeEach(() => {
    vi.restoreAllMocks()
    insertSpy = vi.spyOn(apiModule, "insertBlock").mockResolvedValue([{ doOperations: [{ id: "note-new" }] }] as any)
    appendSpy = vi.spyOn(apiModule, "appendBlock").mockResolvedValue([{ doOperations: [{ id: "appended-note" }] }] as any)
  })

  it("中间页插入到下页起始块之前", async () => {
    const slides = [makeSlide("div-1"), makeSlide("div-2"), makeSlide("div-3")]
    const newId = await insertNoteMarkdown("PAYLOAD", { slide: slides[0], idx: 0, slides, docId: "doc-1" })

    expect(newId).toBe("note-new")
    expect(insertSpy).toHaveBeenCalledTimes(1)
    expect(insertSpy).toHaveBeenCalledWith("markdown", "PAYLOAD", "div-2")
    expect(appendSpy).not.toHaveBeenCalled()
  })

  it("末页有锚点块时插入到末块之后", async () => {
    const slides = [makeSlide("div-1"), makeSlide("div-2", { noteBlocks: [{ id: "nb-1" }] })]
    const newId = await insertNoteMarkdown("PAYLOAD", { slide: slides[1], idx: 1, slides, docId: "doc-1" })

    expect(newId).toBe("note-new")
    // 末页锚点优先取讲稿块，其次正文末块
    expect(insertSpy).toHaveBeenCalledWith("markdown", "PAYLOAD", undefined, "nb-1")
  })

  it("末页无讲稿块时回退正文末块", async () => {
    const slides = [makeSlide("div-1")]
    await insertNoteMarkdown("PAYLOAD", { slide: slides[0], idx: 0, slides, docId: "doc-1" })
    expect(insertSpy).toHaveBeenCalledWith("markdown", "PAYLOAD", undefined, "div-1-last")
  })

  it("末页完全无锚点块时追加文档尾", async () => {
    const slides = [makeSlide("div-1", { startBlockId: "", blocks: [] })]
    const newId = await insertNoteMarkdown("PAYLOAD", { slide: slides[0], idx: 0, slides, docId: "doc-9" })

    expect(newId).toBe("appended-note")
    expect(appendSpy).toHaveBeenCalledWith("markdown", "PAYLOAD", "doc-9")
    expect(insertSpy).not.toHaveBeenCalled()
  })

  it("markNoteBlockAttrs 标记内核属性、编译 override 并镜像选区", async () => {
    const setAttrsSpy = vi.spyOn(apiModule, "setBlockAttrs").mockResolvedValue({} as any)
    const overrideSpy = vi.spyOn(globalDocumentCompiler, "setBlockAttrOverride").mockImplementation(() => {})
    const mirrorSpy = vi.spyOn(selectionMirrorModule, "mirrorBlockSelection").mockReturnValue(true)

    await markNoteBlockAttrs("note-x", { mirrorApp: { app: 1 } as any })

    expect(setAttrsSpy).toHaveBeenCalledWith("note-x", { "custom-slides-note": "true" })
    expect(overrideSpy).toHaveBeenCalledWith("note-x", { "custom-slides-note": "true" })
    expect(mirrorSpy).toHaveBeenCalledWith("note-x", { app: 1 })
  })

  it("markNoteBlockAttrs 未提供 mirrorApp 时跳过选区镜像", async () => {
    vi.spyOn(apiModule, "setBlockAttrs").mockResolvedValue({} as any)
    vi.spyOn(globalDocumentCompiler, "setBlockAttrOverride").mockImplementation(() => {})
    const mirrorSpy = vi.spyOn(selectionMirrorModule, "mirrorBlockSelection").mockReturnValue(true)

    await markNoteBlockAttrs("note-y")

    expect(mirrorSpy).not.toHaveBeenCalled()
  })
})
