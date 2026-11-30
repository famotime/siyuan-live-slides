import type { ISiYuanBlockNode } from "../types/slides-protocol"
import {
  ATTR_ELEM_SLOT,
  ATTR_PAGE_LAYOUT,
  isColsHeaderLayout,
  isHeadingBlock,
} from "../types/slides-protocol"
import { isPageBreak } from "./scope-mapper"
import {
  detectSuperBlockImageLayout,
  isImageBlock,
  isSuperBlock,
} from "./superblock-detection"
import {
  collectAllLeafListItems,
  detectListSuperBlock,
  extractFourComponentSuperBlock,
  extractListColumns,
  extractListSuperBlockItems,
  extractListUnits,
  findFourComponentSuperBlockInPage,
  isInvalidListSuperBlock,
  isPlainHorizontalSuperBlock,
} from "./list-column-detection"
import type {
  IExtractedListColumns,
  IFourComponentSuperBlockMatch,
  IListSuperBlockColumn,
  IListSuperBlockDetection,
  ITrackedListSuperBlock,
} from "./list-column-detection"

export {
  collectAllLeafListItems,
  detectListSuperBlock,
  extractFourComponentSuperBlock,
  extractListColumns,
  extractListSuperBlockItems,
  extractListUnits,
  findFourComponentSuperBlockInPage,
  isInvalidListSuperBlock,
  isPlainHorizontalSuperBlock,
}
export type {
  IExtractedListColumns,
  IFourComponentSuperBlockMatch,
  IListSuperBlockColumn,
  IListSuperBlockDetection,
  ITrackedListSuperBlock,
}

export interface IListSuperBlockTagChange {
  blockId: string
  attrs: Record<string, string>
  previousAttrs?: Record<string, string>
}

export interface IScanListSuperBlocksResult {
  changes: IListSuperBlockTagChange[]
  newTracked: ITrackedListSuperBlock[]
}

/**
 * 遍历扫描文档块树，为包含 2~3 项列表的超级块自动配置表头双栏/三栏版式及插槽，并支持拖拽重排与边界自愈
 */
export function scanAndTagListSuperBlocks(
  docId: string,
  blocks: ISiYuanBlockNode[],
  options?: {
    tracked?: ITrackedListSuperBlock[]
    onTagChange?: (change: IListSuperBlockTagChange) => void
    /** 文档根合并属性（内核 attrs + 即时覆盖层）：pageTargetId 为文档根时用于读取真实当前版式（P0-8） */
    docAttrs?: Record<string, string>
  },
): IScanListSuperBlocksResult {
  const changes: IListSuperBlockTagChange[] = []
  const newTracked: ITrackedListSuperBlock[] = []
  const prevTrackedList = options?.tracked || []

  // 1. 将 blocks 按幻灯片页面（isPageBreak 分隔）划分作用域
  interface ISlideGroup {
    pageTargetId: string
    blocks: ISiYuanBlockNode[]
  }

  const slideGroups: ISlideGroup[] = []
  let currentGroup: ISlideGroup = {
    pageTargetId: docId,
    blocks: [],
  }
  slideGroups.push(currentGroup)

  for (let i = 0; i < blocks.length; i++) {
    const node = blocks[i]
    if (isPageBreak(node)) {
      if (slideGroups.length === 1 && currentGroup.blocks.length === 0) {
        currentGroup.pageTargetId = node.id
        currentGroup.blocks.push(node)
        continue
      }
      currentGroup = {
        pageTargetId: node.id,
        blocks: [node],
      }
      slideGroups.push(currentGroup)
    } else {
      currentGroup.blocks.push(node)
    }
  }

  function findSuperBlocks(nodes: ISiYuanBlockNode[]): ISiYuanBlockNode[] {
    const list: ISiYuanBlockNode[] = []
    for (const n of nodes) {
      if (isSuperBlock(n)) {
        list.push(n)
      }
      if (n.children && n.children.length > 0) {
        list.push(...findSuperBlocks(n.children))
      }
    }
    return list
  }

  function recordChange(blockId: string, attrs: Record<string, string>, prevAttrs?: Record<string, string>) {
    const rec: IListSuperBlockTagChange = {
      blockId,
      attrs,
      previousAttrs: prevAttrs,
    }
    changes.push(rec)
    if (options?.onTagChange) {
      options.onTagChange(rec)
    }
  }

  // 2. 遍历每个幻灯片页面
  for (const group of slideGroups) {
    const pageTargetId = group.pageTargetId
    const pageTargetNode = blocks.find(b => b.id === pageTargetId)
    const prevTracked = prevTrackedList.find(t => t.pageTargetId === pageTargetId)

    // 检查当前页面是否属于顶层图文分栏版式 (image-left / image-right)
    const hasTopLevelImageLayout = group.blocks.some((b) => {
      if (detectSuperBlockImageLayout(b)) return true
      if (
        isImageBlock(b) &&
        (b.ial?.[ATTR_PAGE_LAYOUT] === "image-left" || b.ial?.[ATTR_PAGE_LAYOUT] === "image-right")
      ) {
        return true
      }
      return false
    })

    if (hasTopLevelImageLayout) {
      if (prevTracked) {
        const hId = prevTracked.headerId
        if (hId) {
          recordChange(hId, { [ATTR_ELEM_SLOT]: "" })
          const hNode = blocks.find(b => b.id === hId)
          if (hNode?.ial) hNode.ial[ATTR_ELEM_SLOT] = ""
        }
        for (const itId of prevTracked.itemIds) {
          recordChange(itId, { [ATTR_ELEM_SLOT]: "" })
          const itNode = blocks.find(b => b.id === itId)
          if (itNode?.ial) itNode.ial[ATTR_ELEM_SLOT] = ""
        }
      }
      continue
    }

    let matchedDetection: IListSuperBlockDetection | null = null
    let matchedSbIndex = -1

    for (let i = 0; i < group.blocks.length; i++) {
      const b = group.blocks[i]
      const candidates = isSuperBlock(b)
        ? [b, ...findSuperBlocks(b.children || [])]
        : (b.children ? findSuperBlocks(b.children) : [])
      for (const cand of candidates) {
        const det = detectListSuperBlock(cand)
        if (det) {
          matchedDetection = det
          matchedSbIndex = i
          break
        }
      }
      if (matchedDetection) break
    }

    if (matchedDetection) {
      const { superBlockNode, layout, items, slots } = matchedDetection

      // 寻找表头：超级块之前的第一条标题
      const preBlocks = group.blocks.slice(0, matchedSbIndex)
      const headerNode = preBlocks.find(b => isHeadingBlock(b))
      const headerId = headerNode?.id

      // 2.1 检查并配置页面版式 custom-slides-layout
      // P0-8 修复：pageTargetId 为文档根时 blocks 中永远找不到根节点（blocks 只含顶层子块），
      // 此前 currentLayout 恒为空串导致每次编译都对内核 setBlockAttrs 重复写根属性；
      // 改为回退读取文档根合并属性（内核 + 覆盖层）
      const currentLayout = pageTargetNode?.ial?.[ATTR_PAGE_LAYOUT]
        || (pageTargetId === docId ? options?.docAttrs?.[ATTR_PAGE_LAYOUT] || "" : "")
      const isCurrentClover = currentLayout === "clover"
      const targetLayout = isCurrentClover ? "clover" : layout
      if (currentLayout !== targetLayout) {
        recordChange(pageTargetId, { [ATTR_PAGE_LAYOUT]: targetLayout }, { [ATTR_PAGE_LAYOUT]: currentLayout })
        if (pageTargetNode) {
          if (!pageTargetNode.ial) pageTargetNode.ial = {}
          pageTargetNode.ial[ATTR_PAGE_LAYOUT] = targetLayout
        }
      }

      // 2.1.5 不再自动同步超级块宽度设置到 custom-slides-layout-ratio，改为由用户在面板显式点击「读取」按钮应用

      // 2.2 检查并配置表头 custom-slides-slot="header"
      if (headerNode) {
        const currentSlot = headerNode.ial?.[ATTR_ELEM_SLOT] || ""
        if (currentSlot !== "header") {
          recordChange(headerNode.id, { [ATTR_ELEM_SLOT]: "header" }, { [ATTR_ELEM_SLOT]: currentSlot })
          if (!headerNode.ial) {
            headerNode.ial = {}
          }
          headerNode.ial[ATTR_ELEM_SLOT] = "header"
        }
      }

      // 若之前追踪过其他表头但现在变了，清空原表头的 slot
      if (prevTracked?.headerId && prevTracked.headerId !== headerId) {
        recordChange(prevTracked.headerId, { [ATTR_ELEM_SLOT]: "" })
        const oldH = blocks.find(b => b.id === prevTracked.headerId)
        if (oldH) {
          if (!oldH.ial) oldH.ial = {}
          oldH.ial[ATTR_ELEM_SLOT] = ""
        }
      }

      // 2.3 检查并按当前栏位顺序配置各列表容器与列表项的 slot
      const currentItemIds: string[] = []
      const columns = matchedDetection.columns || items.map((it, idx) => ({
        containerNode: it,
        items: [it],
        slot: slots[idx],
      }))
      for (let colIdx = 0; colIdx < columns.length; colIdx++) {
        const col = columns[colIdx]
        const expectedSlot = `col-${colIdx + 1}`

        // 若栏位根块是独立的 NodeList 容器（非列表项本身），同步其内存 slot 并在历史持久化值冲突时自愈修正
        if (col.containerNode && !col.items.includes(col.containerNode)) {
          const containerSlot = col.containerNode.ial?.[ATTR_ELEM_SLOT] || ""
          if (containerSlot && containerSlot !== expectedSlot) {
            recordChange(
              col.containerNode.id,
              { [ATTR_ELEM_SLOT]: expectedSlot },
              { [ATTR_ELEM_SLOT]: containerSlot },
            )
          }
          if (!col.containerNode.ial) {
            col.containerNode.ial = {}
          }
          col.containerNode.ial[ATTR_ELEM_SLOT] = expectedSlot
        }

        for (const it of col.items) {
          currentItemIds.push(it.id)
          const currentSlot = it.ial?.[ATTR_ELEM_SLOT] || ""
          if (currentSlot !== expectedSlot) {
            recordChange(it.id, { [ATTR_ELEM_SLOT]: expectedSlot }, { [ATTR_ELEM_SLOT]: currentSlot })
            if (!it.ial) {
              it.ial = {}
            }
            it.ial[ATTR_ELEM_SLOT] = expectedSlot
          }
          if (it.children && it.children.length > 0) {
            for (const c of it.children) {
              if (!c.ial) c.ial = {}
              if (c.ial[ATTR_ELEM_SLOT] !== expectedSlot) {
                c.ial[ATTR_ELEM_SLOT] = expectedSlot
              }
            }
          }
        }
      }

      // 2.4 清理被拖出该超级块的旧列表项
      if (prevTracked?.itemIds) {
        for (const oldId of prevTracked.itemIds) {
          if (!currentItemIds.includes(oldId)) {
            recordChange(oldId, { [ATTR_ELEM_SLOT]: "" })
            const oldNode = blocks.find(b => b.id === oldId)
            if (oldNode) {
              if (!oldNode.ial) oldNode.ial = {}
              oldNode.ial[ATTR_ELEM_SLOT] = ""
            }
          }
        }
      }

      newTracked.push({
        superBlockId: superBlockNode.id,
        nestedSuperBlockIds: matchedDetection.nestedSuperBlocks?.map(n => n.id),
        pageTargetId,
        headerId,
        itemIds: currentItemIds,
        layout: isCurrentClover ? "clover" : layout,
      })
    } else {
      // 当前页未匹配到 2~3 项列表超级块
      let hasInvalidListSb = false
      const invalidItemsToClear: string[] = []
      for (const b of group.blocks) {
        const sbs = isSuperBlock(b)
          ? [b, ...findSuperBlocks(b.children || [])]
          : (b.children ? findSuperBlocks(b.children) : [])
        for (const cand of sbs) {
          const inv = isInvalidListSuperBlock(cand)
          if (inv) {
            hasInvalidListSb = true
            for (const it of inv.items) {
              invalidItemsToClear.push(it.id)
            }
          }
        }
      }

      // P0-8 修复：文档根页面同样回退读取合并属性判定当前版式；
      // 根版式已清空时不再重复下发清空写入
      const currentLayout = pageTargetNode?.ial?.[ATTR_PAGE_LAYOUT]
        || (pageTargetId === docId ? options?.docAttrs?.[ATTR_PAGE_LAYOUT] || "" : "")
      const isMultiColLayout = isColsHeaderLayout(currentLayout)

      if (prevTracked || (hasInvalidListSb && isMultiColLayout)) {
        // P0-8 修复：仅当调用方提供 docAttrs 且确认根版式已清空时才跳过重复下发；
        // 未提供 docAttrs 的旧调用方保持原有清空语义（向下兼容）
        const needClearRootLayout = pageTargetId !== docId
          || currentLayout !== ""
          || !options?.docAttrs
        if (needClearRootLayout) {
          recordChange(pageTargetId, { [ATTR_PAGE_LAYOUT]: "" }, { [ATTR_PAGE_LAYOUT]: currentLayout })
          if (pageTargetNode) {
            if (!pageTargetNode.ial) pageTargetNode.ial = {}
            pageTargetNode.ial[ATTR_PAGE_LAYOUT] = ""
          }
        }

        const hId = prevTracked?.headerId
        if (hId) {
          recordChange(hId, { [ATTR_ELEM_SLOT]: "" })
          const hNode = blocks.find(b => b.id === hId)
          if (hNode) {
            if (!hNode.ial) hNode.ial = {}
            hNode.ial[ATTR_ELEM_SLOT] = ""
          }
        }

        const itemsToClean = new Set<string>([
          ...(prevTracked?.itemIds || []),
          ...invalidItemsToClear,
        ])
        for (const itId of itemsToClean) {
          recordChange(itId, { [ATTR_ELEM_SLOT]: "" })
          const itNode = blocks.find(b => b.id === itId)
          if (itNode) {
            if (!itNode.ial) itNode.ial = {}
            itNode.ial[ATTR_ELEM_SLOT] = ""
          }
        }
      }
    }
  }

  return { changes, newTracked }
}
