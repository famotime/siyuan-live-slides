import { describe, expect, it } from "vitest"
import fs from "node:fs"
import path from "node:path"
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
} from "../src/compiler/list-column-detection"
import type { ISiYuanBlockNode } from "../src/types/slides-protocol"

describe("list-column-detection (纯列表分栏检测与守卫谓词)", () => {
  it("isPlainHorizontalSuperBlock 应放行纯横向超级块并拦截非超级块/纵向超级块/图文超级块", () => {
    const plainCol: ISiYuanBlockNode = {
      id: "sb-plain",
      type: "s",
      subType: "col",
      children: [
        { id: "i1", type: "i", content: "列 1" },
        { id: "i2", type: "i", content: "列 2" },
      ],
    }
    const rowSb: ISiYuanBlockNode = {
      id: "sb-row",
      type: "s",
      subType: "row",
      children: [
        { id: "i1", type: "i", content: "行 1" },
        { id: "i2", type: "i", content: "行 2" },
      ],
    }
    const imageSb: ISiYuanBlockNode = {
      id: "sb-img",
      type: "s",
      subType: "col",
      children: [
        { id: "img", type: "p", markdown: "![pic](assets/demo.png)" },
        { id: "txt", type: "p", markdown: "右侧正文说明" },
      ],
    }
    const para: ISiYuanBlockNode = { id: "p1", type: "p", content: "普通段落" }

    expect(isPlainHorizontalSuperBlock(null)).toBe(false)
    expect(isPlainHorizontalSuperBlock(para)).toBe(false)
    expect(isPlainHorizontalSuperBlock(rowSb)).toBe(false)
    expect(isPlainHorizontalSuperBlock(imageSb)).toBe(false)
    expect(isPlainHorizontalSuperBlock(plainCol)).toBe(true)
  })

  it("extractListUnits 应正确拆分无 children 的多行 Markdown 列表容器", () => {
    const listNode: ISiYuanBlockNode = {
      id: "l-md",
      type: "NodeList",
      markdown: "- 第一条\n- 第二条\n- 第三条",
      ial: { "custom-slides-slot": "col-1" },
    }
    const units = extractListUnits(listNode)
    expect(units).toHaveLength(3)
    expect(units.map(u => u.id)).toEqual(["l-md-item-1", "l-md-item-2", "l-md-item-3"])
    expect(units[0].ial?.["custom-slides-slot"]).toBe("col-1")
  })

  it("extractListColumns 与 extractListSuperBlockItems 应支持单子块冗余嵌套解包", () => {
    const innerSb: ISiYuanBlockNode = {
      id: "sb-inner",
      type: "s",
      subType: "col",
      children: [
        { id: "i1", type: "i", content: "第一栏" },
        { id: "i2", type: "i", content: "第二栏" },
      ],
    }
    const outerSb: ISiYuanBlockNode = {
      id: "sb-outer",
      type: "s",
      subType: "col",
      children: [innerSb],
    }

    const extracted = extractListSuperBlockItems(outerSb)
    expect(extracted).not.toBeNull()
    expect(extracted?.columns).toHaveLength(2)
    expect(extracted?.nestedSuperBlocks.map(n => n.id)).toEqual(["sb-inner"])
    expect(extractListColumns(outerSb)).toHaveLength(2)
  })

  it("collectAllLeafListItems 遇到混入普通段落时应返回 null，纯列表则返回全部叶子项", () => {
    const pureSb: ISiYuanBlockNode = {
      id: "sb-pure",
      type: "s",
      subType: "col",
      children: [
        { id: "i1", type: "i", content: "A" },
        { id: "l2", type: "l", children: [{ id: "i2", type: "i", content: "B" }] },
      ],
    }
    const mixedSb: ISiYuanBlockNode = {
      id: "sb-mixed",
      type: "s",
      subType: "col",
      children: [
        { id: "i1", type: "i", content: "A" },
        { id: "p2", type: "p", content: "非列表段落" },
      ],
    }

    expect(collectAllLeafListItems(pureSb)?.map(n => n.id)).toEqual(["i1", "i2"])
    expect(collectAllLeafListItems(mixedSb)).toBeNull()
  })

  it("detectListSuperBlock 与 isInvalidListSuperBlock 应对 2~6 栏与单栏/7 栏边界互斥", () => {
    const sb2: ISiYuanBlockNode = {
      id: "sb-2",
      type: "s",
      subType: "col",
      children: [
        { id: "i1", type: "i", content: "左", ial: { style: "width: calc(30% - 10px);" } },
        { id: "i2", type: "i", content: "右", ial: { style: "width: calc(70% - 10px);" } },
      ],
    }
    const det = detectListSuperBlock(sb2)
    expect(det?.count).toBe(2)
    expect(det?.ratio).toBe("3:7")
    expect(det?.slots).toEqual(["col-1", "col-2"])
    expect(isInvalidListSuperBlock(sb2)).toBeNull()

    const sb1: ISiYuanBlockNode = {
      id: "sb-1",
      type: "s",
      subType: "col",
      children: [{ id: "i1", type: "i", content: "唯一项" }],
    }
    expect(detectListSuperBlock(sb1)).toBeNull()
    expect(isInvalidListSuperBlock(sb1)?.items.map(i => i.id)).toEqual(["i1"])
  })

  it("extractFourComponentSuperBlock 与 findFourComponentSuperBlockInPage 应优先匹配焦点所在超级块与前驱标题", () => {
    const sbA: ISiYuanBlockNode = {
      id: "sb-a",
      type: "s",
      subType: "col",
      children: [
        { id: "a1", type: "p", content: "A1" },
        { id: "a2", type: "p", content: "A2" },
        { id: "a3", type: "p", content: "A3" },
        { id: "a4", type: "p", content: "A4" },
      ],
    }
    const sbB: ISiYuanBlockNode = {
      id: "sb-b",
      type: "s",
      subType: "col",
      children: [
        { id: "b1", type: "i", content: "B1" },
        { id: "b2", type: "i", content: "B2" },
        { id: "b3", type: "i", content: "B3" },
        { id: "b4", type: "i", content: "B4" },
      ],
    }
    expect(extractFourComponentSuperBlock(sbA)?.map(n => n.id)).toEqual(["a1", "a2", "a3", "a4"])

    const pageBlocks: ISiYuanBlockNode[] = [
      { id: "h1", type: "h", content: "页面总标题" },
      sbA,
      { id: "h2", type: "h", content: "四象限标题" },
      sbB,
    ]
    const matched = findFourComponentSuperBlockInPage(pageBlocks, "b3")
    expect(matched?.superBlockNode.id).toBe("sb-b")
    expect(matched?.headerNode?.id).toBe("h2")
  })

  it("模块边界守护：list-column-detection 与 superblock-detection 均不得回指 scanner 模块", () => {
    const detectionSrc = fs.readFileSync(
      path.resolve(__dirname, "../src/compiler/list-column-detection.ts"),
      "utf-8",
    )
    const sbDetectionSrc = fs.readFileSync(
      path.resolve(__dirname, "../src/compiler/superblock-detection.ts"),
      "utf-8",
    )
    expect(detectionSrc).not.toMatch(/from\s+["']\.\/(?:list-column-scanner|superblock-scanner)["']/)
    expect(sbDetectionSrc).not.toMatch(/from\s+["']\.\/(?:list-column-scanner|superblock-scanner)["']/)
  })
})
