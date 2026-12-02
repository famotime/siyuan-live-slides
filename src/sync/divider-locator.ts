import { syncDomBlockAttrs } from "@/sync/dom-attr-sync"
import type { ISlidesVirtualPage } from "@/types/slides-protocol"
import { ATTR_ELEM_ROLE, ATTR_PAGE_LAYOUT } from "@/types/slides-protocol"

/** 从顶层块向前遍历兄弟节点，查找最近的前置分页符块 ID */
export function findPrecedingDividerInDom(topBlockEl: HTMLElement | null | undefined): string {
  let prev = topBlockEl?.previousElementSibling
  while (prev) {
    const pType = prev.getAttribute?.("data-type")
    if (pType === "NodeThematicBreak" || pType === "tb" || prev.classList?.contains("hr")) {
      return prev.getAttribute?.("data-node-id") || ""
    }
    prev = prev.previousElementSibling
  }
  return ""
}

/** 向上收集从目标元素到 Protyle 编辑根之间的所有块 ID（用于虚拟滚动下反查编译页） */
export function collectAncestorBlockIds(el: HTMLElement | null | undefined, initialIds: string[] = []): string[] {
  const candidateIds = [...initialIds]
  let parentEl = el?.parentElement
  while (parentEl && !parentEl.classList?.contains("protyle-wysiwyg")) {
    const nid = parentEl.getAttribute?.("data-node-id")
    if (nid && !candidateIds.includes(nid)) {
      candidateIds.push(nid)
    }
    parentEl = parentEl.parentElement
  }
  return candidateIds
}

/** 在编译幻灯片数组中查找包含任意候选块 ID 的页面 */
export function findSlideContainingIds(
  slides: ISlidesVirtualPage[] | undefined,
  candidateIds: string[],
): ISlidesVirtualPage | undefined {
  if (!slides || candidateIds.length === 0) return undefined
  return slides.find(s =>
    candidateIds.includes(s.startBlockId) ||
    s.blocks?.some(b => candidateIds.includes(b.id)) ||
    s.allBlockIds?.some(id => candidateIds.includes(id)) ||
    s.noteBlocks?.some(b => candidateIds.includes(b.id)),
  )
}

/**
 * 校验 DOM 元素上的 `custom-slides-layout` 与 `custom-slides-role` 属性，
 * 若与持久化真实属性不一致则通过 syncFn 清理或修正幽灵 DOM 属性。
 */
export function healDomSlidesAttrsIfStale(
  el: HTMLElement | null | undefined,
  blockId: string,
  finalAttrs: Record<string, string>,
  syncFn: (id: string, attrs: Record<string, string>) => void = syncDomBlockAttrs,
): void {
  if (!el || !blockId) return
  const pairs: [string, string][] = [
    [ATTR_PAGE_LAYOUT, "custom-slides-layout"],
    [ATTR_ELEM_ROLE, "custom-slides-role"],
  ]
  const patch: Record<string, string> = {}
  for (const [primaryKey, legacyKey] of pairs) {
    const currentDomVal = el.getAttribute?.(primaryKey) || el.getAttribute?.(legacyKey)
    const expectedVal = finalAttrs[primaryKey] || finalAttrs[legacyKey] || ""
    if (currentDomVal && currentDomVal !== expectedVal) {
      patch[primaryKey] = expectedVal
    }
  }
  if (Object.keys(patch).length > 0) {
    syncFn(blockId, patch)
  }
}
