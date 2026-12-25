import { describe, expect, it, vi, beforeEach } from "vitest"

vi.mock("@/main", () => ({
  navigateDockToBlock: vi.fn(),
  globalSandboxBridge: { detach: vi.fn() },
  mountInspectorDock: vi.fn(),
  mountPresenterTab: vi.fn(),
  mountPreviewTab: vi.fn(),
  unmountInspectorDock: vi.fn(),
  unmountPresenterTab: vi.fn(),
  unmountPreviewTab: vi.fn(),
  updateDockDocument: vi.fn(),
  updateInspectorCurrentBlock: vi.fn(),
}))

import { navigateDockToBlock } from "@/main"
import {
  handleEditorClick,
  handleSelectionChange,
  type ICursorLinkCtx,
} from "../src/sync/cursor-link"

/**
 * RF-037 领域级单测：编辑器 ↔ 幻灯片光标联动
 * （自 index.ts 的 onEditorClick / onSelectionChange 重复对抽离）。
 */

/** 有状态 ctx：激活/取消/文档 id 读写真实生效，其余能力默认 vi.fn 可按用例覆写 */
function makeCtx(opts: {
  docId?: string
  hasCompiled?: boolean
  overrides?: Partial<ICursorLinkCtx>
} = {}): ICursorLinkCtx {
  const state = { activeCursor: "", cancelled: "", docId: opts.docId ?? "doc-1" }
  const ctx: ICursorLinkCtx = {
    getActiveCursorBlockId: () => state.activeCursor,
    setActiveCursorBlockId: (id) => { state.activeCursor = id },
    getCancelledCursorBlockId: () => state.cancelled,
    setCancelledCursorBlockId: (id) => { state.cancelled = id },
    getCurrentDocId: () => state.docId,
    setCurrentDocId: (id) => { state.docId = id },
    hasLatestCompiledDoc: () => opts.hasCompiled ?? true,
    markCompileDirty: vi.fn(),
    resolveDocIdFromElement: () => "doc-1",
    switchToDocGlobalInspector: vi.fn(async () => {}),
    syncInspectorBlock: vi.fn(async () => {}),
    isLocatingLocked: () => false,
    ...(opts.overrides || {}),
  }
  // 关键派生探针包装为 spy，便于断言
  ctx.setActiveCursorBlockId = vi.fn(ctx.setActiveCursorBlockId)
  ctx.setCancelledCursorBlockId = vi.fn(ctx.setCancelledCursorBlockId)
  ctx.setCurrentDocId = vi.fn(ctx.setCurrentDocId)
  return ctx
}

describe("handleEditorClick (编辑器点击光标联动)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("无 target 时直接返回", async () => {
    const ctx = makeCtx()
    await handleEditorClick(ctx, { target: null } as any)
    expect(ctx.syncInspectorBlock).not.toHaveBeenCalled()
  })

  it("点击源自速览/放映编辑抽屉内部时应隔离，不触发全局光标联动", async () => {
    const blockEl = {
      getAttribute: (k: string) => (k === "data-node-id" ? "drawer-b1" : k === "data-type" ? "p" : null),
      closest: (sel: string) => (sel === ".spm-immersion-container" ? {} : sel === "[data-node-id]" ? blockEl : null),
    }
    const ctx = makeCtx()
    await handleEditorClick(ctx, { target: blockEl } as any)
    expect(ctx.switchToDocGlobalInspector).not.toHaveBeenCalled()
    expect(navigateDockToBlock).not.toHaveBeenCalled()
    expect(ctx.syncInspectorBlock).not.toHaveBeenCalled()
  })

  it("点击文档头（标题/背景）且块未激活时切换全局检查器", async () => {
    const titleEl = { closest: () => null, querySelector: () => null, innerText: " 文档标题 " }
    const target = {
      closest: (sel: string) => {
        if (sel === ".protyle-title" || sel === ".protyle-background") return titleEl
        return null
      },
    }
    vi.stubGlobal("document", { querySelector: vi.fn(() => null) })
    const ctx = makeCtx()

    await handleEditorClick(ctx, { target } as any)

    expect(ctx.switchToDocGlobalInspector).toHaveBeenCalledWith("doc-1", "文档标题")
    expect(ctx.syncInspectorBlock).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it("点击正文块：重置取消态、回填文档 id、登记首编译、激活块切换并同步检查器", async () => {
    const blockEl = {
      getAttribute: (k: string) => (k === "data-node-id" ? "block-9" : k === "data-type" ? "p" : null),
      closest: (sel: string) => (sel === "[data-node-id]" ? blockEl : sel === ".protyle-wysiwyg" ? {} : null),
    }
    const target = { closest: (sel: string) => (sel === ".protyle-wysiwyg" || sel === "[data-node-id]" ? blockEl : null) }
    const ctx = makeCtx({ docId: "", hasCompiled: false })

    await handleEditorClick(ctx, { target } as any)

    expect(ctx.setCancelledCursorBlockId).toHaveBeenCalledWith("")
    expect(ctx.setCurrentDocId).toHaveBeenCalledWith("doc-1")
    expect(ctx.markCompileDirty).toHaveBeenCalledWith("doc-1")
    expect(ctx.setActiveCursorBlockId).toHaveBeenCalledWith("block-9")
    expect(navigateDockToBlock).toHaveBeenCalledWith("block-9")
    expect(ctx.syncInspectorBlock).toHaveBeenCalledWith(blockEl, "block-9", "p")
  })

  it("点击已激活块时不重复触发面板跳转，但仍同步检查器", async () => {
    const blockEl = {
      getAttribute: (k: string) => (k === "data-node-id" ? "block-1" : k === "data-type" ? "p" : null),
      closest: (sel: string) => (sel === "[data-node-id]" || sel === ".protyle-wysiwyg" ? blockEl : null),
    }
    const target = { closest: (sel: string) => (sel === ".protyle-wysiwyg" || sel === "[data-node-id]" ? blockEl : null) }
    const ctx = makeCtx({ overrides: { getActiveCursorBlockId: () => "block-1" } })

    await handleEditorClick(ctx, { target } as any)

    expect(ctx.setActiveCursorBlockId).not.toHaveBeenCalled()
    expect(navigateDockToBlock).not.toHaveBeenCalled()
    expect(ctx.syncInspectorBlock).toHaveBeenCalledTimes(1)
  })
})

describe("handleSelectionChange (选区光标联动)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("选区为空或锚点缺失时直接返回", async () => {
    const ctx = makeCtx()
    vi.stubGlobal("window", { getSelection: () => null })
    await handleSelectionChange(ctx)
    expect(ctx.syncInspectorBlock).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it("反向定位锁定期间屏蔽中间过渡块触发（FSM-2）", async () => {
    const blockEl = {
      getAttribute: (k: string) => (k === "data-node-id" ? "block-mid" : k === "data-type" ? "p" : null),
      closest: (sel: string) => (sel === "[data-node-id]" || sel === ".protyle-wysiwyg" ? blockEl : null),
    }
    const el = { nodeType: 1, closest: (sel: string) => (sel === ".protyle-wysiwyg" || sel === "[data-node-id]" ? blockEl : null) }
    vi.stubGlobal("window", { getSelection: () => ({ rangeCount: 1, anchorNode: el }) })
    const ctx = makeCtx({ overrides: { isLocatingLocked: (id: string) => id === "block-mid" } })

    await handleSelectionChange(ctx)

    expect(ctx.syncInspectorBlock).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it("键盘回到刚被取消的块时不触发面板跳转（cancelled 守卫）", async () => {
    const blockEl = {
      getAttribute: (k: string) => (k === "data-node-id" ? "block-c" : k === "data-type" ? "p" : null),
      closest: (sel: string) => (sel === "[data-node-id]" || sel === ".protyle-wysiwyg" ? blockEl : null),
    }
    const el = { nodeType: 1, closest: (sel: string) => (sel === ".protyle-wysiwyg" || sel === "[data-node-id]" ? blockEl : null) }
    vi.stubGlobal("window", { getSelection: () => ({ rangeCount: 1, anchorNode: el }) })
    const ctx = makeCtx({
      docId: "",
      overrides: { getActiveCursorBlockId: () => "", getCancelledCursorBlockId: () => "block-c" },
    })

    await handleSelectionChange(ctx)

    expect(ctx.setActiveCursorBlockId).not.toHaveBeenCalled()
    expect(navigateDockToBlock).not.toHaveBeenCalled()
    // cancelled 守卫直接中断整段联动管线，检查器同步同样不执行（对齐既有插件行为）
    expect(ctx.syncInspectorBlock).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it("正常选区移动：激活块切换、文档 id 回填与检查器同步", async () => {
    const blockEl = {
      getAttribute: (k: string) => (k === "data-node-id" ? "block-2" : k === "data-type" ? "h" : null),
      closest: (sel: string) => (sel === "[data-node-id]" || sel === ".protyle-wysiwyg" ? blockEl : null),
    }
    const el = { nodeType: 1, closest: (sel: string) => (sel === ".protyle-wysiwyg" || sel === "[data-node-id]" ? blockEl : null) }
    vi.stubGlobal("window", { getSelection: () => ({ rangeCount: 1, anchorNode: el }) })
    const ctx = makeCtx({ docId: "", hasCompiled: false })

    await handleSelectionChange(ctx)

    expect(ctx.setCurrentDocId).toHaveBeenCalledWith("doc-1")
    expect(ctx.markCompileDirty).toHaveBeenCalledWith("doc-1")
    expect(ctx.setActiveCursorBlockId).toHaveBeenCalledWith("block-2")
    expect(navigateDockToBlock).toHaveBeenCalledWith("block-2")
    expect(ctx.syncInspectorBlock).toHaveBeenCalledWith(blockEl, "block-2", "h")
    vi.unstubAllGlobals()
  })

  it("选区位于速览/放映编辑抽屉内部时应隔离，不触发预览跳页", async () => {
    const el = {
      nodeType: 1,
      closest: (sel: string) => (sel === ".spm-immersion-container" ? {} : null),
    }
    vi.stubGlobal("window", { getSelection: () => ({ rangeCount: 1, anchorNode: el }) })
    const ctx = makeCtx()

    await handleSelectionChange(ctx)

    expect(navigateDockToBlock).not.toHaveBeenCalled()
    expect(ctx.syncInspectorBlock).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it("文本选区（anchorNode 为文本节点）经由 parentElement 解析", async () => {
    const blockEl = {
      getAttribute: (k: string) => (k === "data-node-id" ? "block-3" : k === "data-type" ? "p" : null),
      closest: (sel: string) => (sel === "[data-node-id]" || sel === ".protyle-wysiwyg" ? blockEl : null),
    }
    const parentEl = { nodeType: 1, closest: (sel: string) => (sel === ".protyle-wysiwyg" || sel === "[data-node-id]" ? blockEl : null) }
    vi.stubGlobal("window", { getSelection: () => ({ rangeCount: 1, anchorNode: { nodeType: 3, parentElement: parentEl } }) })
    const ctx = makeCtx()

    await handleSelectionChange(ctx)

    expect(ctx.syncInspectorBlock).toHaveBeenCalledWith(blockEl, "block-3", "p")
    vi.unstubAllGlobals()
  })
})
