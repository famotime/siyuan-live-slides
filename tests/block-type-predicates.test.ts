import { describe, expect, it } from "vitest"
import fs from "node:fs"
import path from "node:path"
import {
  isBlockquoteType,
  isHeadingNodeType,
  isListContainerNode,
  isListContainerType,
  isListItemType,
  isSuperBlockType,
  normalizeBlockType,
} from "../src/compiler/block-type-predicates"

describe("block-type-predicates (AST 块类型谓词单一来源)", () => {
  it("normalizeBlockType 应安全处理 null/undefined/空白/混合大小写", () => {
    expect(normalizeBlockType(undefined)).toBe("")
    expect(normalizeBlockType(null)).toBe("")
    expect(normalizeBlockType("  NodeList  ")).toBe("nodelist")
    expect(normalizeBlockType("L")).toBe("l")
  })

  it("isListContainerType 与 isListContainerNode 应精确覆盖 {l, NodeList, list} 且不误判其他类型", () => {
    for (const t of ["l", "L", "NodeList", "nodelist", "NODELIST", "list", "List"]) {
      expect(isListContainerType(t)).toBe(true)
      expect(isListContainerNode({ type: t })).toBe(true)
    }
    for (const neg of ["i", "NodeListItem", "p", "s", "h", "", undefined, null]) {
      expect(isListContainerType(neg)).toBe(false)
    }
    expect(isListContainerNode(null)).toBe(false)
    expect(isListContainerNode(undefined)).toBe(false)
  })

  it("isListItemType 应覆盖 {i, NodeListItem}（含大小写），不误匹配容器或普通段落", () => {
    expect(isListItemType("i")).toBe(true)
    expect(isListItemType("I")).toBe(true)
    expect(isListItemType("NodeListItem")).toBe(true)
    expect(isListItemType("nodelistitem")).toBe(true)
    expect(isListItemType("l")).toBe(false)
    expect(isListItemType("NodeList")).toBe(false)
    expect(isListItemType("p")).toBe(false)
  })

  it("isSuperBlockType / isHeadingNodeType / isBlockquoteType 应覆盖各自别名并拒绝负例", () => {
    expect(isSuperBlockType("s")).toBe(true)
    expect(isSuperBlockType("sb")).toBe(true)
    expect(isSuperBlockType("NodeSuperBlock")).toBe(true)
    expect(isSuperBlockType("p")).toBe(false)

    expect(isHeadingNodeType("h")).toBe(true)
    expect(isHeadingNodeType("NodeHeading")).toBe(true)
    expect(isHeadingNodeType("h1")).toBe(false)

    expect(isBlockquoteType("b")).toBe(true)
    expect(isBlockquoteType("NodeBlockquote")).toBe(true)
    expect(isBlockquoteType("blockquote")).toBe(false)
  })

  it("AST 域目标模块应已收口至 block-type-predicates，不再残留三连列表类型硬编码", () => {
    const targets = [
      "../src/compiler/slides-ast-builder.ts",
      "../src/compiler/index-tree.ts",
      "../src/compiler/list-column-detection.ts",
      "../src/sync/superblock-transform.ts",
    ]
    const tripleListPattern = /\.type\s*===\s*["']l["']\s*\|\|[^;\n]*NodeList/
    for (const rel of targets) {
      const src = fs.readFileSync(path.resolve(__dirname, rel), "utf-8")
      expect(src).toContain("block-type-predicates")
      expect(src).not.toMatch(tripleListPattern)
    }
  })
})
