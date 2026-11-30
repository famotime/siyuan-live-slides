/**
 * 思源 AST 块类型谓词单一来源（RF-041 / RF-042）
 *
 * 职责：统一规范化思源内核简写（l/i/s/h/b）与 AST 完整类型名（NodeList/NodeListItem/NodeSuperBlock/NodeHeading/NodeBlockquote 等），
 * 仅依据 `node.type` 字段做纯类型判定，与带 Markdown 启发式的 `slides-protocol.isHeadingBlock` 及 `markdown-utils.isListItemNode` 保持正交。
 */

/** 规范化块类型字符串 */
export function normalizeBlockType(type?: string | null): string {
  return String(type || "").trim().toLowerCase()
}

/** 是否为列表容器类型（l / NodeList / list） */
export function isListContainerType(type?: string | null): boolean {
  const t = normalizeBlockType(type)
  return t === "l" || t === "nodelist" || t === "list"
}

/** 是否为列表容器节点（兼容 { type } 鸭子类型） */
export function isListContainerNode(node?: { type?: string } | null): boolean {
  return Boolean(node && isListContainerType(node.type))
}

/** 是否为列表项类型（i / NodeListItem） */
export function isListItemType(type?: string | null): boolean {
  const t = normalizeBlockType(type)
  return t === "i" || t === "nodelistitem"
}

/** 是否为超级块类型（s / sb / NodeSuperBlock） */
export function isSuperBlockType(type?: string | null): boolean {
  const t = normalizeBlockType(type)
  return t === "s" || t === "sb" || t === "nodesuperblock"
}

/** 是否为标题块类型（h / NodeHeading） */
export function isHeadingNodeType(type?: string | null): boolean {
  const t = normalizeBlockType(type)
  return t === "h" || t === "nodeheading"
}

/** 是否为引述/提示块类型（b / NodeBlockquote） */
export function isBlockquoteType(type?: string | null): boolean {
  const t = normalizeBlockType(type)
  return t === "b" || t === "nodeblockquote"
}
