/**
 * 编辑器 ↔ 幻灯片光标联动（自 index.ts 抽离，RF-037）
 *
 * 职责：合并 onEditorClick / onSelectionChange 两路逐行重复的文档头切换与正文块联动逻辑，
 * 插件入口仅保留事件委托。状态（activeCursorBlockId / cancelledCursorBlockId / currentDocId）
 * 仍由插件持有，经 ICursorLinkCtx 读写，保证跨模块状态单点。
 */

import { navigateDockToBlock } from "@/main"
import { isMultiBlockSelected } from "@/sync/selection-mirror"

/** 光标联动所需的宿主能力（getter/setter 形式，兼容插件字段读写） */
export interface ICursorLinkCtx {
  getActiveCursorBlockId(): string
  setActiveCursorBlockId(id: string): void
  getCancelledCursorBlockId(): string
  setCancelledCursorBlockId(id: string): void
  getCurrentDocId(): string
  setCurrentDocId(id: string): void
  hasLatestCompiledDoc(): boolean
  markCompileDirty(docId: string): void
  resolveDocIdFromElement(el: HTMLElement): string
  switchToDocGlobalInspector(docId: string, titleText?: string): Promise<void>
  syncInspectorBlock(blockEl: HTMLElement, blockId: string, blockType: string): Promise<void>
  isLocatingLocked(blockId: string): boolean
}

/**
 * 文档头（标题/背景）点击或光标进入：切换全局检查器到该文档
 * 两路事件共用；仅在目标文档与当前激活光标不同时切换，并解析标题输入框文本
 */
async function switchDocHeaderCursor(ctx: ICursorLinkCtx, rootEl: HTMLElement, titleEl: HTMLElement | null) {
  const docId = ctx.resolveDocIdFromElement(rootEl)
  if (docId && ctx.getActiveCursorBlockId() !== docId) {
    const actualTitleEl = (titleEl ||
      document.querySelector(`.protyle-title[data-node-id="${docId}"]`) ||
      document.querySelector(`.protyle[data-doc-id="${docId}"] .protyle-title`)) as HTMLElement | null
    const titleInput = actualTitleEl?.querySelector(".protyle-title__input") as HTMLElement | null
    const titleText = (titleInput?.innerText || actualTitleEl?.innerText || "").trim()
    await ctx.switchToDocGlobalInspector(docId, titleText)
  }
}

/**
 * 正文块光标落点共用管线：
 * - 文档 id 缺失时从落点元素反查回填；尚未编译过时登记脏编译；
 * - 激活块变化时同步 Dock 面板导航（选区路径含反向定位锁与取消态守卫）；
 * - 最终同步检查器块属性。
 */
async function syncBlockCursor(
  ctx: ICursorLinkCtx,
  rootEl: HTMLElement,
  blockEl: HTMLElement,
  blockId: string,
  blockType: string,
  options: { isSelection: boolean },
) {
  // FSM-2 缺陷修复：反向定位平滑滚动期间屏蔽沿途中间过渡块的选区触发
  if (options.isSelection && ctx.isLocatingLocked(blockId)) {
    return
  }

  if (!ctx.getCurrentDocId()) {
    ctx.setCurrentDocId(ctx.resolveDocIdFromElement(rootEl) || "")
  }
  if (ctx.getCurrentDocId() && !ctx.hasLatestCompiledDoc()) {
    ctx.markCompileDirty(ctx.getCurrentDocId())
  }
  if (blockId !== ctx.getActiveCursorBlockId()) {
    if (options.isSelection && blockId === ctx.getCancelledCursorBlockId()) {
      return
    }
    ctx.setActiveCursorBlockId(blockId)
    navigateDockToBlock(blockId)
  }
  await ctx.syncInspectorBlock(blockEl, blockId, blockType)
}

/**
 * 判断 DOM 节点是否位于放映速览 / 原位编辑抽屉内
 * 抽屉内嵌 Protyle 的点击与光标移动不得反向污染全局 currentDocId 或触发预览跳页
 */
function isInsideImmersionDrawer(el: HTMLElement | null): boolean {
  return Boolean(el?.closest?.(".spm-immersion-container"))
}

/**
 * 编辑器点击联动（document capture click）
 * 多选状态下保持当前设置界面与预览不跳转
 */
export async function handleEditorClick(ctx: ICursorLinkCtx, e: MouseEvent): Promise<void> {
  const target = e.target as HTMLElement | null
  if (!target) return
  if (isInsideImmersionDrawer(target)) return

  // 若当前编辑区处于多选状态（包含思源整块多选或跨块文本连续划选），保持当前设置界面与预览不跳转
  const protyleRoot = target.closest?.(".protyle") || target.closest?.(".protyle-wysiwyg")
  if (isMultiBlockSelected(protyleRoot)) {
    return
  }

  const titleEl = (target.closest(".protyle-title") || target.closest(".protyle-background")) as HTMLElement | null
  const isDocHeader = Boolean(titleEl)

  if (isDocHeader) {
    await switchDocHeaderCursor(ctx, target, titleEl)
    return
  }

  const protyle = target.closest(".protyle-wysiwyg")
  if (!protyle) return

  const blockEl = target.closest("[data-node-id]") as HTMLElement | null
  if (!blockEl) return

  const blockId = blockEl.getAttribute("data-node-id")
  const blockType = blockEl.getAttribute("data-type") || ""
  if (blockId) {
    ctx.setCancelledCursorBlockId("")
    await syncBlockCursor(ctx, target, blockEl, blockId, blockType, { isSelection: false })
  }
}

/**
 * 选区变化联动（键盘上下左右移动光标时联动幻灯片与配置面板）
 */
export async function handleSelectionChange(ctx: ICursorLinkCtx): Promise<void> {
  if (typeof window === "undefined") return
  const sel = window.getSelection()
  if (!sel || sel.rangeCount === 0) return
  const anchor = sel.anchorNode
  if (!anchor) return

  // Node.ELEMENT_NODE === 1（标准 DOM 常量，Node 测试环境无 Node 全局，用字面量比较）
  const el = (anchor.nodeType === 1 ? (anchor as Element) : anchor.parentElement) as HTMLElement | null
  if (!el) return
  if (isInsideImmersionDrawer(el)) return

  // 若当前编辑区处于多选状态（包含思源整块多选或跨块文本连续划选），保持当前设置界面与预览不跳转
  const protyleRoot = el.closest?.(".protyle") || el.closest?.(".protyle-wysiwyg")
  if (isMultiBlockSelected(protyleRoot)) {
    return
  }

  const titleEl = (el.closest(".protyle-title") || el.closest(".protyle-background")) as HTMLElement | null
  const isDocHeader = Boolean(titleEl)

  if (isDocHeader) {
    await switchDocHeaderCursor(ctx, el as HTMLElement, titleEl)
    return
  }

  if (!el.closest(".protyle-wysiwyg")) return

  const blockEl = el.closest("[data-node-id]") as HTMLElement | null
  const blockId = blockEl?.getAttribute("data-node-id")
  const blockType = blockEl?.getAttribute("data-type") || ""
  if (blockEl && blockId) {
    await syncBlockCursor(ctx, el, blockEl, blockId, blockType, { isSelection: true })
  }
}
