import { describe, expect, it, vi, beforeEach } from "vitest"
import {
  resolvePageScopeAnchorId,
  collectPageScopeElements,
  findFirstSuperBlockInScope,
  findParentListItemId,
} from "../src/ui/dock/actions/layout-dom-scope"

/**
 * RF-036 领域级单测：版式操作的页面作用域 DOM 搜索助手
 * （自 layout-actions 的 resetSuperBlockWidth / applyCloverLayout / 父列表项级联抽离）。
 */

/** 构造最小假 DOM 元素（覆盖本模块用到的getAttribute/classList/兄弟链/子树查询） */
function fakeEl(id: string, opts: {
  type?: string
  hrClass?: boolean
  children?: any[]
  superblock?: any
  next?: any
} = {}): any {
  const el: any = {
    attrs: { "data-node-id": id, ...(opts.type ? { "data-type": opts.type } : {}) },
    classList: { contains: (c: string) => Boolean(opts.hrClass && c === "protyle-wysiwyg__block--hr") },
    nextElementSibling: opts.next || null,
    getAttribute(name: string) {
      return el.attrs[name] ?? null
    },
    querySelector(sel: string) {
      if (sel === '[data-type="NodeSuperBlock"]') return el.superblock || null
      return null
    },
    querySelectorAll(sel: string) {
      if (sel === '[data-type="NodeListItem"]') return el.listItems || []
      return []
    },
  }
  return el
}

describe("resolvePageScopeAnchorId (页面作用域锚点推导)", () => {
  const baseCtx = { currentPageDividerId: { value: "" }, activeBlockType: { value: "" }, activeBlockId: { value: "" } }

  it("优先取当前页分页线 id", () => {
    expect(resolvePageScopeAnchorId({ ...baseCtx, currentPageDividerId: { value: "div-1" } } as any)).toBe("div-1")
  })

  it("无分页线时活动块本身是分页线（hr / NodeThematicBreak）则取活动块 id", () => {
    expect(resolvePageScopeAnchorId({ ...baseCtx, activeBlockType: { value: "hr" }, activeBlockId: { value: "b-1" } } as any)).toBe("b-1")
    expect(resolvePageScopeAnchorId({ ...baseCtx, activeBlockType: { value: "NodeThematicBreak" }, activeBlockId: { value: "b-2" } } as any)).toBe("b-2")
    expect(resolvePageScopeAnchorId({ ...baseCtx, activeBlockType: { value: "NodeParagraph" }, activeBlockId: { value: "b-3" } } as any)).toBe("")
  })
})

describe("collectPageScopeElements (页面作用域元素收集)", () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  it("分页线分支：收集分页线之后直到下一条分页线之前的兄弟元素", () => {
    const divider2 = fakeEl("div-2", { type: "NodeThematicBreak" })
    const p1 = fakeEl("p-1", { type: "NodeParagraph" })
    const sb = fakeEl("sb-1", { type: "NodeSuperBlock" })
    p1.nextElementSibling = sb
    sb.nextElementSibling = divider2
    const tail = fakeEl("tail-1", { type: "NodeParagraph" })
    divider2.nextElementSibling = tail
    const divEl = fakeEl("div-1", { type: "NodeThematicBreak" })
    divEl.nextElementSibling = p1
    vi.stubGlobal("document", { querySelector: vi.fn(() => divEl), querySelectorAll: vi.fn(() => []) })

    const els = collectPageScopeElements("div-1")
    expect(els.map(e => e.getAttribute("data-node-id"))).toEqual(["p-1", "sb-1"])
  })

  it("首页分支：收集 wysiwyg 直接子元素中位于首个分页线之前的部分", () => {
    const firstDivider = fakeEl("fd", { type: "NodeThematicBreak" })
    const c1 = fakeEl("c-1", { type: "NodeParagraph" })
    const c2 = fakeEl("c-2", { type: "NodeParagraph" })
    const c3 = fakeEl("c-3", { type: "NodeParagraph" })
    // compareDocumentPosition：被比较节点在参数之后 = FOLLOWING(4)
    c1.compareDocumentPosition = () => 4
    c2.compareDocumentPosition = () => 4
    c3.compareDocumentPosition = () => 2 // PRECEDING：位于分页线之后
    vi.stubGlobal("document", {
      querySelector: vi.fn(() => firstDivider),
      querySelectorAll: vi.fn(() => [c1, c2, c3]),
    })

    const els = collectPageScopeElements("")
    expect(els.map(e => e.getAttribute("data-node-id"))).toEqual(["c-1", "c-2"])
  })

  it("非 DOM 环境返回空数组", () => {
    vi.stubGlobal("document", undefined)
    expect(collectPageScopeElements("div-1")).toEqual([])
  })
})

describe("findFirstSuperBlockInScope (作用域内超级块查找)", () => {
  it("元素自身是超级块时直接返回", () => {
    const sb = fakeEl("sb-1", { type: "NodeSuperBlock" })
    expect(findFirstSuperBlockInScope([fakeEl("p"), sb])).toBe(sb)
  })

  it("嵌套子树中的超级块按文档序返回首个", () => {
    const inner = fakeEl("sb-inner", { type: "NodeSuperBlock" })
    const c1 = fakeEl("c-1")
    c1.superblock = null
    const c2 = fakeEl("c-2")
    c2.superblock = inner
    expect(findFirstSuperBlockInScope([c1, c2])).toBe(inner)
  })

  it("作用域内无超级块返回 null", () => {
    expect(findFirstSuperBlockInScope([fakeEl("p-1"), fakeEl("p-2")])).toBeNull()
  })
})

describe("findParentListItemId (父列表项级联查找)", () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  it("块位于列表项内时返回父列表项 id", () => {
    vi.stubGlobal("document", {
      querySelector: vi.fn(() => ({
        closest: (sel: string) => (sel === '[data-type="NodeListItem"]' ? { getAttribute: () => "li-parent" } : null),
      })),
    })
    expect(findParentListItemId("child-1")).toBe("li-parent")
  })

  it("自身即列表项或无父列表项时返回 null（级联守卫）", () => {
    vi.stubGlobal("document", {
      querySelector: vi.fn(() => ({
        closest: () => ({ getAttribute: () => "child-1" }),
      })),
    })
    expect(findParentListItemId("child-1")).toBeNull()
  })

  it("非 DOM 环境返回 null", () => {
    vi.stubGlobal("document", undefined)
    expect(findParentListItemId("child-1")).toBeNull()
  })
})
