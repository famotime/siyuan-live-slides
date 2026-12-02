import { getBlockAttrs } from "@/api"
import { globalDocumentCompiler } from "@/compiler/document-compiler"
import {
  navigateDockToBlock,
  updateInspectorCurrentBlock,
} from "@/main"
import { purgeStaleDomSlidesAttrs as purgeStaleDomAttrs, syncDomBlockAttrs } from "@/sync/dom-attr-sync"
import {
  collectAncestorBlockIds,
  findPrecedingDividerInDom,
  findSlideContainingIds,
  healDomSlidesAttrsIfStale,
} from "@/sync/divider-locator"
import { mirrorBlockSelection, clearBlockSelectionHighlight } from "@/sync/selection-mirror"
import { BlockAttrCache, buildCompiledIalIndex } from "@/sync/inspector-sync-cache"
import type { ISlidesDocument } from "@/types/slides-protocol"
import {
  ATTR_ELEM_NOTE,
  ATTR_ELEM_ROLE,
  ATTR_PAGE_LAYOUT,
  ATTR_ELEM_SLOT,
  ATTR_ELEM_CLICK,
} from "@/types/slides-protocol"

export class InspectorSyncCoordinator {
  private attrCache = new BlockAttrCache()
  private compiledIalIndex: { doc: ISlidesDocument | null; map: Map<string, Record<string, string>> } = {
    doc: null,
    map: new Map(),
  }
  private locatingLockUntil = 0
  private lockedTargetBlockId = ""
  private lastKnownPageDividerId = ""
  private lastKnownDocId = ""
  /** 光标联动代际号：多 await 解析期间有更新请求发起时，陈旧完成的回写被丢弃（P1-E3） */
  private inspectorSyncSeq = 0

  /**
   * 判定当前是否处于沙箱反向定位的平滑滚动锁定窗口中（FSM-2 缺陷修复：杜绝沿途 selectionchange 震荡回弹）
   */
  public isLocatingLocked(blockId?: string): boolean {
    if (Date.now() < this.locatingLockUntil) {
      if (blockId && blockId === this.lockedTargetBlockId) {
        return false // 目标块本身允许同步
      }
      return true // 沿途其他过渡块屏蔽同步
    }
    return false
  }

  /**
   * 解析块属性：即时覆盖层 → 编译模型 IAL → 带 TTL 的内核查询
   */
  private async resolveBlockAttrs(
    id: string,
    latestCompiledDoc: ISlidesDocument | null,
  ): Promise<Record<string, string>> {
    if (!id) return {}
    const override = globalDocumentCompiler.getBlockAttrOverride(id)
    const compiled = this.getCompiledIal(latestCompiledDoc, id)

    if (override || compiled) {
      return { ...(compiled || {}), ...(override || {}) }
    }

    const cached = this.attrCache.get(id)
    if (cached) {
      return cached
    }

    const attrs = (await getBlockAttrs(id).catch(() => ({}))) || {}
    this.attrCache.set(id, attrs)
    return attrs
  }

  /** 从编译模型取块 IAL（同一文档对象只构建一次索引） */
  private getCompiledIal(
    doc: ISlidesDocument | null,
    id: string,
  ): Record<string, string> | undefined {
    if (!doc) return undefined
    if (this.compiledIalIndex.doc !== doc) {
      this.compiledIalIndex = { doc, map: buildCompiledIalIndex(doc) }
    }
    return this.compiledIalIndex.map.get(id)
  }

  /** 清空属性缓存（编译完成或卸载时调用） */
  public invalidateAttrCache(id?: string): void {
    this.attrCache.invalidate(id)
  }

  /**
   * 自动探测当前工作空间活跃主编辑区的文档 ID
   */
  public getActiveDocumentId(): string {
    if (typeof document === "undefined") return ""
    const activeTitle = (
      document.querySelector(".layout__wnd--active .protyle-title[data-node-id]") ||
      document.querySelector(".item--focus .protyle-title[data-node-id]") ||
      document.querySelector(".protyle-title[data-node-id]")
    ) as HTMLElement | null
    const titleDocId = activeTitle?.getAttribute("data-node-id")
    if (titleDocId) return titleDocId

    const protyleTitle = document.querySelector(".protyle .protyle-title[data-node-id]") as HTMLElement | null
    const innerDocId = protyleTitle?.getAttribute("data-node-id")
    if (innerDocId) return innerDocId

    const docEl = document.querySelector("[data-doc-id]") as HTMLElement | null
    const docId = docEl?.getAttribute("data-doc-id")
    if (docId) return docId

    return ""
  }

  /**
   * 从 DOM 元素解析所属文档的 rootId
   */
  public resolveDocIdFromElement(el: HTMLElement, currentDocId = ""): string {
    const titleEl = el.closest(".protyle-title") as HTMLElement | null
    const titleDocId = titleEl?.getAttribute("data-node-id")
    if (titleDocId) return titleDocId

    const protyle = el.closest(".protyle") as HTMLElement | null
    const innerTitle = protyle?.querySelector(".protyle-title") as HTMLElement | null
    const innerTitleId = innerTitle?.getAttribute("data-node-id")
    if (innerTitleId) return innerTitleId

    const docEl = el.closest("[data-doc-id]") as HTMLElement | null
    const anyDocId = docEl?.getAttribute("data-doc-id")
    if (anyDocId) return anyDocId

    const activeDocId = this.getActiveDocumentId()
    if (activeDocId) return activeDocId

    return currentDocId
  }

  /**
   * 切换右侧配置面板为全局文档演示配置模式
   */
  public async switchToDocGlobalInspector(docId: string, titleText?: string): Promise<void> {
    if (!docId) return

    let content = titleText || ""
    if (!content && typeof document !== "undefined") {
      const titleInput = (
        document.querySelector(`.protyle-title[data-node-id="${docId}"] .protyle-title__input`) ||
        document.querySelector(`.protyle[data-doc-id="${docId}"] .protyle-title__input`) ||
        document.querySelector(".protyle-title__input")
      ) as HTMLElement | null
      content = titleInput?.innerText?.trim() || ""
    }

    const attrs = await this.resolveBlockAttrs(docId, null)
    updateInspectorCurrentBlock({
      id: docId,
      rootId: docId,
      type: "doc",
      content,
      attrs,
      isDivider: false,
      isCode: false,
    })

    navigateDockToBlock(docId)
  }

  /**
   * 幻灯片点击回传，反向平滑定位到思源块并同步配置面板
   */
  public handleBlockClickedFromSlide(
    blockId: string,
    app: any,
    currentDocId: string,
    latestCompiledDoc: ISlidesDocument | null,
    page?: number,
  ): boolean {
    if (!blockId) {
      clearBlockSelectionHighlight()
      const targetPageIndex = typeof page === "number" && page > 0 ? page : 1
      const currentSlide = latestCompiledDoc?.slides?.[targetPageIndex - 1] || latestCompiledDoc?.slides?.[0]
      if (currentSlide) {
        const divId = currentSlide.startBlockId || ""
        const pageLayout = currentSlide.frontmatter?.layout || ""
        const initialAttrs: Record<string, string> = {
          "custom-slides-layout": pageLayout,
          ...(currentSlide.frontmatter as any),
        }
        updateInspectorCurrentBlock({
          id: divId,
          rootId: currentDocId,
          type: "NodeThematicBreak",
          attrs: initialAttrs,
          isDivider: true,
          isCode: false,
          isImage: false,
          pageDividerId: divId,
          pageDividerLayout: pageLayout,
        })
        void this.resolveBlockAttrs(divId, latestCompiledDoc).then(attrs => {
          if (attrs && Object.keys(attrs).length > 0) {
            updateInspectorCurrentBlock({
              id: divId,
              rootId: currentDocId,
              type: "NodeThematicBreak",
              attrs: { ...initialAttrs, ...attrs },
              isDivider: true,
              isCode: false,
              isImage: false,
              pageDividerId: divId,
              pageDividerLayout: pageLayout,
            })
          }
        })
        return true
      } else {
        void this.switchToDocGlobalInspector(currentDocId)
        return true
      }
    }

    // 1. 反向平滑定位并高亮目标思源块（FSM-2：500ms 锁定窗口防震荡回弹）
    this.lockedTargetBlockId = blockId
    this.locatingLockUntil = Date.now() + 500
    const located = mirrorBlockSelection(blockId, app)

    // 2. 尝试从 DOM 或通过 API 获取块信息，同步右侧演示配置面板
    const blockEl = typeof document !== "undefined"
      ? ((document.querySelector(`.protyle-wysiwyg [data-node-id="${blockId}"]`) ||
          document.querySelector(`[data-node-id="${blockId}"]`)) as HTMLElement | null)
      : null

    const blockType = blockEl?.getAttribute("data-type") || ""
    if (blockEl) {
      this.syncInspectorBlock(blockEl, blockId, blockType, currentDocId, latestCompiledDoc)
    } else {
      const matched = findSlideContainingIds(latestCompiledDoc?.slides, [blockId])
      const pageDividerId = matched?.startBlockId || ""
      let pageDividerLayout = matched?.frontmatter?.layout || ""

      this.resolveBlockAttrs(blockId, latestCompiledDoc).then(async attrs => {
        if (pageDividerId && !pageDividerLayout) {
          const cachedOverride = globalDocumentCompiler.getBlockAttrOverride(pageDividerId)
          if (cachedOverride?.[ATTR_PAGE_LAYOUT] || cachedOverride?.["custom-slides-layout"]) {
            pageDividerLayout = cachedOverride[ATTR_PAGE_LAYOUT] || cachedOverride["custom-slides-layout"] || ""
          } else {
            const dividerAttrs = await this.resolveBlockAttrs(pageDividerId, latestCompiledDoc)
            pageDividerLayout = dividerAttrs[ATTR_PAGE_LAYOUT] || dividerAttrs["custom-slides-layout"] || ""
            if (dividerAttrs && Object.keys(dividerAttrs).length > 0) {
              globalDocumentCompiler.setBlockAttrOverride(pageDividerId, dividerAttrs)
            }
          }
        }
        updateInspectorCurrentBlock({
          id: blockId,
          rootId: currentDocId,
          type: blockType || "NodeParagraph",
          attrs: attrs || {},
          pageDividerId,
          pageDividerLayout,
        })
      }).catch(() => {})
    }

    return located
  }

  /** 若选中元素位于讲稿备注 Callout 内部，向上提升至外层 NodeCallout 容器 */
  private async resolveCalloutTarget(
    blockEl: HTMLElement,
    blockId: string,
    blockType: string,
    latestCompiledDoc: ISlidesDocument | null,
  ): Promise<{ effectiveEl: HTMLElement; effectiveId: string; effectiveType: string }> {
    const calloutEl = typeof blockEl?.closest === "function"
      ? (blockEl.closest('[data-type="NodeCallout"]') as HTMLElement | null)
      : null
    if (calloutEl && calloutEl !== blockEl) {
      const calloutId = calloutEl.getAttribute("data-node-id")
      if (calloutId) {
        const calloutAttrs = await this.resolveBlockAttrs(calloutId, latestCompiledDoc)
        const override = globalDocumentCompiler.getBlockAttrOverride(calloutId) || {}
        if (calloutAttrs[ATTR_ELEM_NOTE] || override[ATTR_ELEM_NOTE]) {
          return { effectiveEl: calloutEl, effectiveId: calloutId, effectiveType: "NodeCallout" }
        }
      }
    }
    return { effectiveEl: blockEl, effectiveId: blockId, effectiveType: blockType }
  }

  /** 解析当前块前置分页符 ID 与页面版式（DOM → 编译模型 → 最近已知分页符守卫 → 持久化回溯） */
  private async resolvePageDividerContext(params: {
    effectiveEl: HTMLElement
    topBlockEl: HTMLElement
    effectiveId: string
    topBlockId: string
    isDivider: boolean
    finalAttrs: Record<string, string>
    currentDocId: string
    latestCompiledDoc: ISlidesDocument | null
  }): Promise<{ pageDividerId: string; pageDividerLayout: string }> {
    const {
      effectiveEl,
      topBlockEl,
      effectiveId,
      topBlockId,
      isDivider,
      finalAttrs,
      currentDocId,
      latestCompiledDoc,
    } = params

    let pageDividerId = ""
    let pageDividerLayout = ""

    if (isDivider) {
      pageDividerId = effectiveId
      pageDividerLayout = finalAttrs[ATTR_PAGE_LAYOUT] || finalAttrs["custom-slides-layout"] || ""
    } else {
      pageDividerId = findPrecedingDividerInDom(topBlockEl)
    }

    if (latestCompiledDoc?.slides) {
      const candidateIds = collectAncestorBlockIds(effectiveEl, [effectiveId, topBlockId])
      const matchedSlide = findSlideContainingIds(latestCompiledDoc.slides, candidateIds)
      if (matchedSlide) {
        if (!pageDividerId && matchedSlide.startBlockId) {
          pageDividerId = matchedSlide.startBlockId
        }
        if (!pageDividerLayout && matchedSlide.frontmatter?.layout) {
          pageDividerLayout = matchedSlide.frontmatter.layout
        }
      }
    }

    if (pageDividerId) {
      this.lastKnownDocId = currentDocId
      this.lastKnownPageDividerId = pageDividerId
    } else if (currentDocId && this.lastKnownDocId === currentDocId && this.lastKnownPageDividerId) {
      const isTopElementAtOrigin = !topBlockEl.previousElementSibling && (topBlockEl.parentElement?.scrollTop || 0) === 0
      if (!isTopElementAtOrigin) {
        pageDividerId = this.lastKnownPageDividerId
      }
    }

    if (pageDividerId) {
      const cachedOverride = globalDocumentCompiler.getBlockAttrOverride(pageDividerId)
      if (cachedOverride && (ATTR_PAGE_LAYOUT in cachedOverride || "custom-slides-layout" in cachedOverride)) {
        pageDividerLayout = cachedOverride[ATTR_PAGE_LAYOUT] || cachedOverride["custom-slides-layout"] || ""
      }
      if (!pageDividerLayout && latestCompiledDoc?.slides) {
        const matched = latestCompiledDoc.slides.find(s => s.startBlockId === pageDividerId)
        if (matched?.frontmatter?.layout) {
          pageDividerLayout = matched.frontmatter.layout
        }
      }
      if (!pageDividerLayout) {
        const dividerAttrs = await this.resolveBlockAttrs(pageDividerId, latestCompiledDoc)
        pageDividerLayout = dividerAttrs[ATTR_PAGE_LAYOUT] || dividerAttrs["custom-slides-layout"] || ""
        if (dividerAttrs && Object.keys(dividerAttrs).length > 0) {
          globalDocumentCompiler.setBlockAttrOverride(pageDividerId, dividerAttrs)
        }
      }
      syncDomBlockAttrs(pageDividerId, { [ATTR_PAGE_LAYOUT]: pageDividerLayout || "" })
    } else if (currentDocId) {
      const docOverride = globalDocumentCompiler.getBlockAttrOverride(currentDocId)
      if (docOverride && (ATTR_PAGE_LAYOUT in docOverride || "custom-slides-layout" in docOverride)) {
        pageDividerLayout = docOverride[ATTR_PAGE_LAYOUT] || docOverride["custom-slides-layout"] || ""
      } else if (!pageDividerLayout && latestCompiledDoc?.slides?.[0]?.frontmatter?.layout) {
        pageDividerLayout = latestCompiledDoc.slides[0].frontmatter.layout
      }
    }

    return { pageDividerId, pageDividerLayout }
  }

  /** 解析并自愈外层 NodeListItem 容器的插槽、步进与 DOM 幽灵属性 */
  private async resolveParentListItemContext(
    effectiveEl: HTMLElement,
    latestCompiledDoc: ISlidesDocument | null,
  ): Promise<{ parentContainerId: string; parentContainerSlot: string; parentContainerClicks: string }> {
    const parentLiEl = effectiveEl.closest('[data-type="NodeListItem"]') as HTMLElement | null
    if (!parentLiEl || parentLiEl === effectiveEl) {
      return { parentContainerId: "", parentContainerSlot: "", parentContainerClicks: "" }
    }
    const parentLiId = parentLiEl.getAttribute("data-node-id")
    if (!parentLiId) {
      return { parentContainerId: "", parentContainerSlot: "", parentContainerClicks: "" }
    }
    const parentAttrs = await this.resolveBlockAttrs(parentLiId, latestCompiledDoc)
    const parentOverride = globalDocumentCompiler.getBlockAttrOverride(parentLiId) || {}
    const parentFinalAttrs = { ...parentAttrs, ...parentOverride }

    healDomSlidesAttrsIfStale(parentLiEl, parentLiId, parentFinalAttrs)

    return {
      parentContainerId: parentLiId,
      parentContainerSlot: parentFinalAttrs[ATTR_ELEM_SLOT] || "",
      parentContainerClicks: parentFinalAttrs[ATTR_ELEM_CLICK] || "",
    }
  }

  /**
   * 同步当前激活块元信息至右侧演示配置面板
   */
  public async syncInspectorBlock(
    blockEl: HTMLElement,
    blockId: string,
    blockType: string,
    currentDocId: string,
    latestCompiledDoc: ISlidesDocument | null,
  ): Promise<void> {
    if (this.isLocatingLocked(blockId)) {
      return
    }

    const mySeq = ++this.inspectorSyncSeq
    const { effectiveEl, effectiveId, effectiveType } = await this.resolveCalloutTarget(
      blockEl,
      blockId,
      blockType,
      latestCompiledDoc,
    )

    const topBlockEl = (effectiveEl.closest(".protyle-wysiwyg > [data-node-id]") || effectiveEl) as HTMLElement
    const topBlockId = topBlockEl?.getAttribute("data-node-id") || effectiveId

    const isDivider =
      effectiveType === "NodeThematicBreak" ||
      effectiveType === "tb" ||
      effectiveType === "thematic-break" ||
      topBlockEl?.getAttribute("data-type") === "NodeThematicBreak" ||
      topBlockEl?.getAttribute("data-type") === "tb" ||
      Boolean(topBlockEl?.classList?.contains("hr"))
    const isCode = effectiveType === "NodeCodeBlock"
    const contentText = effectiveEl.innerText?.trim() || ""

    const attrs = await this.resolveBlockAttrs(effectiveId, latestCompiledDoc)
    const override = globalDocumentCompiler.getBlockAttrOverride(effectiveId) || {}
    const finalAttrs = { ...attrs, ...override }

    const { pageDividerId, pageDividerLayout } = await this.resolvePageDividerContext({
      effectiveEl,
      topBlockEl,
      effectiveId,
      topBlockId,
      isDivider,
      finalAttrs,
      currentDocId,
      latestCompiledDoc,
    })

    healDomSlidesAttrsIfStale(effectiveEl, effectiveId, finalAttrs)

    const { parentContainerId, parentContainerSlot, parentContainerClicks } =
      await this.resolveParentListItemContext(effectiveEl, latestCompiledDoc)

    const hasImgTag = Boolean(effectiveEl.querySelector("img, span[data-type='img']"))
    const textWithoutImg = (effectiveEl.innerText || "").replace(/[\r\n\t\s]+/g, " ").trim()
    const isImage = hasImgTag && textWithoutImg.length <= 50

    if (mySeq !== this.inspectorSyncSeq) {
      return
    }

    updateInspectorCurrentBlock({
      id: effectiveId,
      rootId: currentDocId,
      type: effectiveType,
      content: contentText,
      attrs: finalAttrs,
      isDivider,
      isCode,
      isImage,
      topBlockId,
      pageDividerId,
      pageDividerLayout,
      parentContainerId,
      parentContainerSlot,
      parentContainerClicks,
    })
  }

  /**
   * 针对思源前端忽略 NodeThematicBreak updateAttrs 的底层缺陷进行防御性补丁同步
   */
  public patchThematicBreakTransactions(data: any): void {
    if (data?.cmd !== "transactions") {
      return
    }
    if (Array.isArray(data.data)) {
      for (const tx of data.data) {
        if (Array.isArray(tx?.doOperations)) {
          for (const op of tx.doOperations) {
            if (op?.action === "delete" && op.id) {
              globalDocumentCompiler.clearBlockAttrOverride(op.id)
              continue
            }
            if (op?.action === "updateAttrs" && op.id && op.data) {
              const oldAttrs = op.data.old || {}
              const newAttrs = op.data.new || {}
              const diff: Record<string, string> = {}
              for (const k of Object.keys(oldAttrs)) {
                if (!(k in newAttrs) && k.startsWith("custom-")) {
                  diff[k] = ""
                }
              }
              for (const [k, v] of Object.entries(newAttrs)) {
                if (k.startsWith("custom-")) {
                  diff[k] = String(v ?? "")
                }
              }
              if ("style" in newAttrs || "style" in oldAttrs) {
                const nextStyle = "style" in newAttrs ? String(newAttrs.style ?? "") : ""
                const prevStyle = "style" in oldAttrs ? String(oldAttrs.style ?? "") : ""
                if (nextStyle !== prevStyle) {
                  globalDocumentCompiler.setBlockStyleOverride(op.id, nextStyle)
                }
              }
              if (Object.keys(diff).length === 0) {
                continue
              }
              syncDomBlockAttrs(op.id, diff)
              globalDocumentCompiler.setBlockAttrOverride(op.id, diff)
            }
          }
        }
      }
    }
  }

  /**
   * 收集编译模型与内存覆盖层中的所有合法版式与角色，巡检并清理 Protyle 编辑区中残留的幽灵 DOM 属性与角标
   */
  public purgeStaleDomSlidesAttrs(doc: ISlidesDocument): void {
    if (typeof document === "undefined" || !doc) return

    const validAttrsMap = new Map<string, Record<string, string>>()

    if (Array.isArray(doc.slides)) {
      for (const slide of doc.slides) {
        if (slide.startBlockId) {
          const m: Record<string, string> = validAttrsMap.get(slide.startBlockId) || {}
          if (slide.frontmatter?.layout) {
            m[ATTR_PAGE_LAYOUT] = slide.frontmatter.layout
          }
          validAttrsMap.set(slide.startBlockId, m)
        }
        if (Array.isArray(slide.blocks)) {
          for (const b of slide.blocks) {
            if (b.id) {
              const bm: Record<string, string> = validAttrsMap.get(b.id) || {}
              if (b.ial?.[ATTR_PAGE_LAYOUT]) {
                bm[ATTR_PAGE_LAYOUT] = b.ial[ATTR_PAGE_LAYOUT]
              }
              if (b.ial?.[ATTR_ELEM_ROLE]) {
                bm[ATTR_ELEM_ROLE] = b.ial[ATTR_ELEM_ROLE]
              }
              if (Object.keys(bm).length > 0) {
                validAttrsMap.set(b.id, bm)
              }
            }
          }
        }
      }
    }

    const allOverrides = globalDocumentCompiler.getAllAttrOverrides()
    for (const [id, override] of allOverrides.entries()) {
      const existing = validAttrsMap.get(id) || {}
      if (override[ATTR_PAGE_LAYOUT] !== undefined) {
        existing[ATTR_PAGE_LAYOUT] = override[ATTR_PAGE_LAYOUT]
      }
      if (override[ATTR_ELEM_ROLE] !== undefined) {
        existing[ATTR_ELEM_ROLE] = override[ATTR_ELEM_ROLE]
      }
      validAttrsMap.set(id, existing)
    }

    purgeStaleDomAttrs(validAttrsMap)
  }
}

export const globalInspectorSyncCoordinator = new InspectorSyncCoordinator()
