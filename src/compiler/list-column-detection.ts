/**
 * 多栏列表超级块纯检测半区（自 list-column-scanner 抽离，RF-041）
 *
 * 职责：纯结构解析与匹配（提取列表分栏/叶子单元、2~6 栏/单栏超限识别、四组件检索），
 * 仅单向依赖 block-type-predicates 与 superblock-detection，无副作用、无状态写入。
 */

import type { ISiYuanBlockNode } from "../types/slides-protocol"
import { isHeadingBlock } from "../types/slides-protocol"
import { isListItemNode } from "../utils/markdown-utils"
import { isListContainerType } from "./block-type-predicates"
import {
  detectSuperBlockImageLayout,
  extractSuperBlockWidthRatios,
  getContentChildren,
  isHorizontalSuperBlock,
  isSuperBlock,
} from "./superblock-detection"

export interface IListSuperBlockColumn {
  /** 该栏位的容器节点（NodeList 或单个 NodeListItem） */
  containerNode: ISiYuanBlockNode
  /** 该栏位包含的所有顶层列表项节点 */
  items: ISiYuanBlockNode[]
}

export interface IListSuperBlockDetection {
  superBlockNode: ISiYuanBlockNode
  nestedSuperBlocks?: ISiYuanBlockNode[]
  /** 逻辑栏数（严格按横向超级块的列数计算，单个 NodeList 内含多个列表项归属同一栏） */
  count: number
  layout: "cols-header" | "two-cols-header" | "three-cols-header"
  /** 按栏位顺序展平的所有顶层列表项节点（与 slots 一一对应） */
  items: ISiYuanBlockNode[]
  /** 与 items 一一对应的插槽名（同栏内多个列表项共享同一个 col-N） */
  slots: string[]
  /** 按栏位分组的结构化列表信息 */
  columns?: IListSuperBlockColumn[]
  ratio?: string
}

export interface IExtractedListColumns {
  items: ISiYuanBlockNode[]
  columns: IListSuperBlockColumn[]
  nestedSuperBlocks: ISiYuanBlockNode[]
}

export interface ITrackedListSuperBlock {
  superBlockId: string
  nestedSuperBlockIds?: string[]
  pageTargetId: string
  headerId?: string
  itemIds: string[]
  layout: "cols-header" | "two-cols-header" | "three-cols-header" | "clover"
}

export interface IFourComponentSuperBlockMatch {
  superBlockNode: ISiYuanBlockNode
  items: ISiYuanBlockNode[]
  headerNode?: ISiYuanBlockNode
}

/**
 * 统一守卫谓词：判定节点是否为非图文型的横向超级块（消除各检测入口的三连 if 序言重复）
 */
export function isPlainHorizontalSuperBlock(node?: ISiYuanBlockNode | null): boolean {
  if (!node || !isSuperBlock(node)) return false
  if (!isHorizontalSuperBlock(node)) return false
  if (detectSuperBlockImageLayout(node)) return false
  return true
}

/**
 * 递归提取单个横向分栏子块对应的逻辑栏位单元：
 * 1. 若为横向超级块（且非图文超级块），递归展开其直接子块对应的各栏位（兼容两两嵌套的横向多栏超级块）
 * 2. 若为列表容器 NodeList ('l')，整体严格作为 1 个栏位，其内部所有顶层列表项归属同一栏，绝不拆分成多栏
 * 3. 若为单个列表项 NodeListItem ('i')，作为 1 个栏位返回
 */
export function extractListColumns(node: ISiYuanBlockNode): IListSuperBlockColumn[] {
  if (!node) return []

  // 1. 横向超级块递归展开（仅展平嵌套横向超级块，不拆分纵向列表容器）
  if (isPlainHorizontalSuperBlock(node)) {
    const ch = getContentChildren(node)
    const columns: IListSuperBlockColumn[] = []
    for (const c of ch) {
      columns.push(...extractListColumns(c))
    }
    return columns
  }

  // 2. 列表容器 NodeList ('l') 整体代表 1 个栏位
  if (isListContainerType(node.type)) {
    if (node.children && node.children.length > 0) {
      const listChildren = node.children.filter(isListItemNode)
      if (listChildren.length > 0) {
        return [{ containerNode: node, items: listChildren }]
      }
    }
    return [{ containerNode: node, items: [node] }]
  }

  // 3. 单个列表项节点代表 1 个栏位
  if (isListItemNode(node)) {
    return [{ containerNode: node, items: [node] }]
  }

  return []
}

/**
 * 递归展开提取单个分栏容器中的独立列表项单元
 * 1. 若为横向超级块，递归提取其各栏单元
 * 2. 若为 NodeList (l) 且包含多个子列表项（AST 子节点或多行 Markdown 列表项），拆分提取各子列表项
 * 3. 否则若自身为单个列表项，作为单项返回
 */
export function extractListUnits(node: ISiYuanBlockNode): ISiYuanBlockNode[] {
  if (!node) return []

  // 1. 横向超级块递归展开
  if (isPlainHorizontalSuperBlock(node)) {
    const ch = getContentChildren(node)
    const units: ISiYuanBlockNode[] = []
    for (const c of ch) {
      units.push(...extractListUnits(c))
    }
    return units
  }

  // 2. 检查是否为包含多个列表项的列表容器 (NodeList 'l')
  if (isListContainerType(node.type)) {
    if (node.children && node.children.length > 0) {
      const listChildren = node.children.filter(isListItemNode)
      if (listChildren.length > 0) {
        return listChildren
      }
    }

    // 容错：若 AST children 未填充，检查 Markdown 是否包含多个列表顶格项
    const md = (node.markdown || node.content || "").trim()
    const lines = md.split(/\r?\n/)
    const itemStartIndices: number[] = []
    for (let i = 0; i < lines.length; i++) {
      if (/^(?:[-*+]|\d+\.)\s+/.test(lines[i])) {
        itemStartIndices.push(i)
      }
    }
    if (itemStartIndices.length >= 2) {
      const splitItems: ISiYuanBlockNode[] = []
      for (let k = 0; k < itemStartIndices.length; k++) {
        const start = itemStartIndices[k]
        const end = k + 1 < itemStartIndices.length ? itemStartIndices[k + 1] : lines.length
        const chunkMd = lines.slice(start, end).join("\n")
        splitItems.push({
          id: `${node.id}-item-${k + 1}`,
          type: "i",
          markdown: chunkMd,
          content: chunkMd,
          ial: { ...(node.ial || {}) },
        })
      }
      return splitItems
    }
  }

  // 3. 单个列表项或单列表
  if (isListItemNode(node)) {
    return [node]
  }

  return []
}

/**
 * 递归展开并提取超级块内的逻辑列表分栏
 * 支持以下形态：
 * 1. 扁平 2~6 栏：[List1, List2, ...]（每个列表块严格作为 1 栏，内部包含多个列表项仍归属同一栏）
 * 2. 嵌套形态 A (col1-2 + col3)：外层 [内层横向超级块(List1, List2), List3]
 * 3. 嵌套形态 B (col1 + col2-3)：外层 [List1, 内层横向超级块(List2, List3)]
 * 4. 单子块冗余横向超级块包装解包
 */
export function extractListSuperBlockItems(node: ISiYuanBlockNode): IExtractedListColumns | null {
  if (!isPlainHorizontalSuperBlock(node)) return null

  const contentChildren = getContentChildren(node)
  if (contentChildren.length === 0) return null

  // 单子块冗余包装解包
  if (contentChildren.length === 1 && isSuperBlock(contentChildren[0]) && isHorizontalSuperBlock(contentChildren[0])) {
    const innerRes = extractListSuperBlockItems(contentChildren[0])
    if (innerRes) {
      return {
        items: innerRes.items,
        columns: innerRes.columns,
        nestedSuperBlocks: [contentChildren[0], ...innerRes.nestedSuperBlocks],
      }
    }
    return null
  }

  // 递归收集内层嵌套的所有横向超级块节点用于追踪
  const nestedSbs: ISiYuanBlockNode[] = []
  const collectNestedSbs = (nodes: ISiYuanBlockNode[]) => {
    for (const c of nodes) {
      if (isSuperBlock(c) && isHorizontalSuperBlock(c)) {
        nestedSbs.push(c)
        if (c.children && c.children.length > 0) {
          collectNestedSbs(c.children)
        }
      }
    }
  }
  collectNestedSbs(contentChildren)

  // 按横向栏位提取，自适应 2~6 栏及嵌套横向超级块形态；
  // 单个列表容器内含多个列表项时保持在同一栏位，绝不拆成多栏
  const colsPerChild: IListSuperBlockColumn[][] = contentChildren.map(extractListColumns)
  if (colsPerChild.length >= 2 && colsPerChild.every(cols => cols.length > 0)) {
    const allColumns = colsPerChild.flat()
    if (allColumns.length >= 2 && allColumns.length <= 6) {
      return {
        items: allColumns.flatMap(col => col.items),
        columns: allColumns,
        nestedSuperBlocks: nestedSbs,
      }
    }
  }

  return null
}

/**
 * 检测超级块是否为包含 2~6 栏列表的横向分栏超级块（支持自适应 2~6 栏）
 */
export function detectListSuperBlock(node: ISiYuanBlockNode): IListSuperBlockDetection | null {
  if (!isPlainHorizontalSuperBlock(node)) return null

  const extracted = extractListSuperBlockItems(node)
  if (!extracted) return null

  const { columns, items, nestedSuperBlocks } = extracted
  if (columns.length < 2 || columns.length > 6) {
    return null
  }

  const detectedRatio = extractSuperBlockWidthRatios(node) || undefined
  const count = columns.length
  const slots: string[] = []
  for (let colIdx = 0; colIdx < columns.length; colIdx++) {
    const colSlot = `col-${colIdx + 1}`
    for (let k = 0; k < columns[colIdx].items.length; k++) {
      slots.push(colSlot)
    }
  }

  return {
    superBlockNode: node,
    nestedSuperBlocks,
    count,
    layout: "cols-header",
    items,
    slots,
    columns,
    ratio: detectedRatio,
  }
}

/**
 * 递归收集超级块及其子超级块中的所有列表项叶子节点
 * 若包含非列表项且非横向超级块的其它内容块（如普通段落、表格等），返回 null
 */
export function collectAllLeafListItems(node: ISiYuanBlockNode): ISiYuanBlockNode[] | null {
  if (!isPlainHorizontalSuperBlock(node)) return null

  const contentChildren = getContentChildren(node)
  if (contentChildren.length === 0) return null

  const leaves: ISiYuanBlockNode[] = []
  for (const child of contentChildren) {
    const units = extractListUnits(child)
    if (units.length === 0) {
      return null
    }
    leaves.push(...units)
  }
  return leaves
}

/**
 * 检测是否为非 2~6 栏的列表超级块（例如拖出后仅剩 1 栏，或超出 6 栏）
 */
export function isInvalidListSuperBlock(
  node: ISiYuanBlockNode,
): { superBlockNode: ISiYuanBlockNode; items: ISiYuanBlockNode[] } | null {
  if (!isPlainHorizontalSuperBlock(node)) return null

  const contentChildren = getContentChildren(node)
  if (contentChildren.length === 0) return null

  const allColumns: IListSuperBlockColumn[] = []
  for (const child of contentChildren) {
    const cols = extractListColumns(child)
    if (cols.length === 0) {
      return null
    }
    allColumns.push(...cols)
  }

  if (allColumns.length === 0) return null

  // 有效栏数为 2 到 6 栏时属于有效分栏超级块
  if (allColumns.length >= 2 && allColumns.length <= 6) {
    return null
  }

  return {
    superBlockNode: node,
    items: allColumns.flatMap(col => col.items),
  }
}

/**
 * 提取超级块中包含的 4 个组件（优先列表分栏，兼容直接子块）
 */
export function extractFourComponentSuperBlock(node: ISiYuanBlockNode): ISiYuanBlockNode[] | null {
  if (!isPlainHorizontalSuperBlock(node)) return null

  // 1. 优先检查按栏位提取的 4 栏列表超级块 (包括扁平 4 栏及嵌套 2x2 等横向展开形态)
  const listItemsRes = extractListSuperBlockItems(node)
  if (listItemsRes && listItemsRes.columns.length === 4) {
    return listItemsRes.columns.map(col => (col.items.length === 1 ? col.items[0] : col.containerNode))
  }

  // 2. 兼容直接包含 4 个有效内容子块的超级块（段落、卡片等）
  const contentChildren = getContentChildren(node)
  if (contentChildren.length === 4) {
    return contentChildren
  }

  return null
}

/**
 * 在给定的页面块列表（或当前幻灯片）中搜索符合条件的“包含 4 个组件的超级块”
 * 优先级：
 * 1. 优先匹配当前焦点所在的超级块 (preferredBlockId)
 * 2. 否则按文档顺序取页面内的第一个匹配项
 */
export function findFourComponentSuperBlockInPage(
  blocks: ISiYuanBlockNode[],
  preferredBlockId?: string,
): IFourComponentSuperBlockMatch | null {
  if (!blocks || blocks.length === 0) return null

  interface ICandidate {
    sbNode: ISiYuanBlockNode
    items: ISiYuanBlockNode[]
    topLevelIndex: number
  }

  const candidates: ICandidate[] = []

  function searchSuperBlocks(node: ISiYuanBlockNode, topIndex: number) {
    if (isSuperBlock(node)) {
      const items = extractFourComponentSuperBlock(node)
      if (items && items.length === 4) {
        candidates.push({ sbNode: node, items, topLevelIndex: topIndex })
      }
    }
    if (node.children && node.children.length > 0) {
      for (const child of node.children) {
        searchSuperBlocks(child, topIndex)
      }
    }
  }

  for (let i = 0; i < blocks.length; i++) {
    searchSuperBlocks(blocks[i], i)
  }

  if (candidates.length === 0) return null

  // 1. 若指定了 preferredBlockId，检查是否有候选超级块包含该 ID
  let selectedCandidate: ICandidate | null = null
  if (preferredBlockId) {
    selectedCandidate = candidates.find(c => {
      if (c.sbNode.id === preferredBlockId) return true
      if (c.items.some(it => it.id === preferredBlockId)) return true
      const checkDescendant = (n: ISiYuanBlockNode): boolean => {
        if (n.id === preferredBlockId) return true
        if (n.children) {
          return n.children.some(checkDescendant)
        }
        return false
      }
      return checkDescendant(c.sbNode)
    }) || null
  }

  // 2. 若无焦点匹配，取文档顺序第一个
  if (!selectedCandidate) {
    selectedCandidate = candidates[0]
  }

  // 寻找该超级块之前的第一条标题作为表头
  const preBlocks = blocks.slice(0, selectedCandidate.topLevelIndex)
  const headerNode = preBlocks.slice().reverse().find(b => isHeadingBlock(b))

  return {
    superBlockNode: selectedCandidate.sbNode,
    items: selectedCandidate.items,
    headerNode,
  }
}
