/**
 * 放映原位编辑目标块智能定位（纯领域逻辑，无宿主依赖）
 *
 * 定位策略：
 * 1. 若用户已在放映画布上单击选中了具体正文块（排除文档根块与分页分割线），
 *    直接以「块聚焦」模式打开该块，适合秒改单块内容。
 * 2. 若未选中具体块，则解析当前可见页的首个有效内容块，
 *    以「文档全文上下文」模式打开并高亮定位至该页首块，方便连续修改整页结构。
 */

import type { ISlidesDocument, ISlidesVirtualPage } from "@/types/slides-protocol"
import { getVisibleSlidesDoc } from "@/types/slides-protocol"

export interface IResolvedEditTarget {
  /** 要交由 Protyle 打开并定位的目标思源块 ID */
  blockId: string
  /** 是否默认开启块聚焦模式（选中单块为 true，按页打开为 false 展开文档上下文） */
  initialFocusMode: boolean
  /** 抽屉顶栏展示标题 */
  title: string
}

function isUsableContentBlockId(
  id: string | undefined,
  docId: string,
  startBlockId?: string,
): id is string {
  if (!id || !id.trim()) return false
  if (docId && id === docId) return false
  if (startBlockId && id === startBlockId) return false
  return true
}

function pickFirstContentBlockId(slide: ISlidesVirtualPage | undefined, docId: string): string {
  if (!slide) return docId
  const startId = slide.startBlockId

  for (const block of slide.blocks || []) {
    if (isUsableContentBlockId(block?.id, docId, startId)) {
      return block.id
    }
  }

  if (isUsableContentBlockId(slide.imageBlockId, docId, startId)) {
    return slide.imageBlockId
  }

  for (const noteBlock of slide.noteBlocks || []) {
    if (isUsableContentBlockId(noteBlock?.id, docId, startId)) {
      return noteBlock.id
    }
  }

  for (const id of slide.allBlockIds || []) {
    if (isUsableContentBlockId(id, docId, startId)) {
      return id
    }
  }

  return docId
}

/**
 * 解析放映原位编辑的目标块、聚焦模式与标题
 */
export function resolveEditTarget(
  doc: ISlidesDocument | null | undefined,
  currentPage: number,
  preferredBlockId?: string,
): IResolvedEditTarget | null {
  const cleanPreferred = (preferredBlockId || "").trim()
  if (!doc) {
    if (!cleanPreferred) return null
    return {
      blockId: cleanPreferred,
      initialFocusMode: true,
      title: "编辑当前块",
    }
  }

  const visibleSlides = getVisibleSlidesDoc(doc).slides
  const safePage = visibleSlides.length > 0
    ? Math.max(1, Math.min(Math.floor(currentPage || 1), visibleSlides.length))
    : 1
  const currentSlide = visibleSlides.length > 0 ? visibleSlides[safePage - 1] : undefined

  // 优先响应用户在放映画布上选中的具体块（跳过文档根块与分页分割线）
  if (isUsableContentBlockId(cleanPreferred, doc.docId, currentSlide?.startBlockId)) {
    return {
      blockId: cleanPreferred,
      initialFocusMode: true,
      title: `编辑第 ${safePage} 页 · 当前块`,
    }
  }

  const pageTargetId = pickFirstContentBlockId(currentSlide, doc.docId)
  if (!pageTargetId) {
    return null
  }

  return {
    blockId: pageTargetId,
    initialFocusMode: false,
    title: currentSlide ? `编辑第 ${safePage} 页` : "编辑当前文档",
  }
}
