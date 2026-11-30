/**
 * 索引新鲜度判定与索引建树纯函数（自 document-compiler 抽离，RF-033）
 *
 * 职责：
 * 1. analyzeIndexContent——索引内容可用性判定（叶子就地修正 vs 容器子树重建）；
 * 2. buildBlockTreeFromIndex——由整篇文档的 SQL 索引行一次性构建块树（取代逐容器 getChildBlocks 的 N+1 内核往返）；
 * 3. 配套容器/标题类型谓词。
 *
 * 本模块保持纯函数：不依赖 SiYuan API（../api），可独立单测。
 */

import { isSuperBlock } from "./superblock-scanner"
import type { ISiYuanBlockNode } from "../types/slides-protocol"

/** 索引行是否为容器块（其 content/markdown 为整棵子树的序列化） */
function isContainerRow(row: any): boolean {
  const t = String(row?.type || "").toLowerCase()
  return (
    t === "s" || t === "sb" || t === "nodesuperblock" ||
    t === "l" || t === "nodelist" ||
    t === "i" || t === "nodelistitem" ||
    t === "b" || t === "nodeblockquote"
  )
}

/**
 * 索引内容可用性判定（不涉及顺序：同层顺序一律由实时文档序决定）
 *
 * 背景：内核 SQL 索引异步落库（kernel/sql/queue.go 的 time.AfterFunc(50ms) + 索引队列），
 * 会短暂滞后于实时块树；且容器块的 content/markdown 是整棵子树的序列化，容器行滞后即意味着
 * 该子树的内容不可信。
 *
 * 处置原则：只重建"确实滞后"的子树，而不是整体放弃索引——
 * - 叶子顶层块滞后 → 用实时值就地修正（其下无子树）
 * - 容器顶层块滞后 → 仅对该子树递归走实时 getChildBlocks 重建（代价 = 该子树的容器数）
 * - 实时顶层块不在索引中 → 由调用方按实时数据补齐（新增块）
 * 这样单次编译的内核往返仍为常数级 + 变更子树的容器数，而非全文档容器数。
 */
export interface IIndexContentDecision {
  /** false 表示索引完全不可用（如无行），调用方应回退全量实时路径 */
  usable: boolean
  reason: string
  /** 叶子顶层块的实时内容修正 */
  leafPatch: Map<string, { content: string; markdown: string }>
  /** 内容滞后、需按子树实时重建的顶层容器块 id */
  rebuildRoots: string[]
}

export function analyzeIndexContent(
  liveTopBlocks: any[],
  indexRows: any[],
): IIndexContentDecision {
  const leafPatch = new Map<string, { content: string; markdown: string }>()
  const rebuildRoots: string[] = []
  if (!Array.isArray(indexRows) || indexRows.length === 0) {
    return { usable: false, reason: "索引无行", leafPatch, rebuildRoots }
  }

  const rowById = new Map<string, any>()
  for (const row of indexRows) {
    if (row?.id) {
      rowById.set(row.id, row)
    }
  }

  for (const live of liveTopBlocks || []) {
    if (!live?.id) continue
    const row = rowById.get(live.id)
    if (!row) {
      // 索引中缺失（新增块）：由调用方按实时数据补齐，不属于陈旧
      continue
    }
    const liveContent = live.content ?? ""
    const liveMarkdown = live.markdown ?? ""
    if ((row.content ?? "") === liveContent && (row.markdown ?? "") === liveMarkdown) {
      continue
    }
    if (isContainerRow(row)) {
      rebuildRoots.push(live.id)
    } else {
      leafPatch.set(live.id, { content: liveContent, markdown: liveMarkdown })
    }
  }

  return { usable: true, reason: "", leafPatch, rebuildRoots }
}

/** 标题块类型判定（内核索引 parent_id 覆写规则的依据） */
function isHeadingRow(row: any): boolean {
  const t = String(row?.type || "").toLowerCase()
  return t === "h" || t === "nodeheading"
}

/**
 * 容器块判定：与既有逐容器 getChildBlocks 递归保持完全一致的判定集合
 * 表格（t）、标题（h）等不在其中，故其子块不会被挂载，避免改变既有渲染结构
 */
export function isContainerNode(node: ISiYuanBlockNode): boolean {
  return (
    isSuperBlock(node) ||
    node.type === "l" ||
    node.type === "NodeList" ||
    node.type === "i" ||
    node.type === "NodeListItem" ||
    node.type === "b" ||
    node.type === "NodeBlockquote"
  )
}

export interface IIndexTreeResult {
  topLevel: ISiYuanBlockNode[]
  byId: Map<string, ISiYuanBlockNode>
}

/**
 * 由整篇文档的 SQL 索引行一次性构建块树（取代逐容器 getChildBlocks 的 N+1 内核往返）
 *
 * 层级语义对齐说明：内核索引（kernel/sql/database.go 的 buildBlockFromNode）会把处于标题块下方的块
 * 的 parent_id 覆写为最近的标题祖先（treenode.HeadingParent），而 getChildBlocks 对非标题容器返回的是
 * AST 直接子节点。此处按"沿标题父级上提"还原，使标题章节内的块与其兄弟一样归属到标题的父级，
 * 与既有结构完全一致（标题不被当作容器）。
 */
export function buildBlockTreeFromIndex(
  docId: string,
  rows: any[],
  resolveIal: (id: string, rowIal?: string) => Record<string, string>,
  maxDepth = 8,
  orderIndex?: Map<string, number>,
): IIndexTreeResult {
  const rowById = new Map<string, any>()
  for (const row of rows) {
    if (row?.id) {
      rowById.set(row.id, row)
    }
  }

  const makeNode = (row: any): ISiYuanBlockNode => ({
    id: row.id,
    parent_id: row.parent_id,
    root_id: row.root_id || docId,
    type: row.type,
    // 内核 blocks 表列名为 subtype（kernel/sql/database.go），此处兼容 API 侧的 subType
    subType: row.subtype ?? row.subType ?? "",
    content: row.content || "",
    markdown: row.markdown || "",
    ial: resolveIal(row.id, row.ial),
    children: [],
  })

  const effectiveParentId = (row: any): string => {
    let parentId = row.parent_id
    let guard = 0
    while (parentId && parentId !== docId && guard++ < 16) {
      const parentRow = rowById.get(parentId)
      if (!parentRow || !isHeadingRow(parentRow)) {
        return parentId
      }
      parentId = parentRow.parent_id
    }
    return parentId || docId
  }

  const childrenByParent = new Map<string, any[]>()
  for (const row of rows) {
    if (!row?.id || row.id === docId) {
      continue
    }
    // 实时文档序可用时以其为成员权威：不在其中的行是索引残留（已删除块），必须剔除
    if (orderIndex && orderIndex.size > 0 && !orderIndex.has(row.id)) {
      continue
    }
    const parentId = effectiveParentId(row)
    const bucket = childrenByParent.get(parentId)
    if (bucket) {
      bucket.push(row)
    } else {
      childrenByParent.set(parentId, [row])
    }
  }

  // 同层兄弟顺序以实时文档序为准（SQL 的 sort 列是块类型权重、created 为秒级，均不可作位置）
  if (orderIndex && orderIndex.size > 0) {
    for (const bucket of childrenByParent.values()) {
      bucket.sort(
        (a, b) =>
          (orderIndex.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
          (orderIndex.get(b.id) ?? Number.MAX_SAFE_INTEGER),
      )
    }
  }

  const byId = new Map<string, ISiYuanBlockNode>()
  const attach = (row: any, depth: number): ISiYuanBlockNode => {
    const node = makeNode(row)
    byId.set(node.id, node)
    if (depth >= maxDepth || !isContainerNode(node)) {
      return node
    }
    const childRows = childrenByParent.get(node.id)
    if (childRows && childRows.length > 0) {
      node.children = childRows.map((child) => attach(child, depth + 1))
    }
    return node
  }

  const topRows = childrenByParent.get(docId) || []
  return { topLevel: topRows.map((row) => attach(row, 0)), byId }
}
