import { describe, expect, it } from "vitest"
import { resolveHeadingScope, type IHeadingScope } from "../src/compiler/heading-scope"
import type { ISiYuanBlockNode } from "../src/types/slides-protocol"

describe("heading-scope (标题作用域栈解析纯函数)", () => {
  it("全局标题应按层级弹栈/压栈，并将 slot/clicks/motion/custom-slides-* 继承给后续正文块", () => {
    const stack: IHeadingScope[] = []
    const h1: ISiYuanBlockNode = {
      id: "h1",
      type: "h",
      subType: "h1",
      markdown: "# 章节一",
      ial: { "custom-slides-foo": "bar", "custom-slides-slide-ignore": "x" },
    }
    const h1Res = resolveHeadingScope(stack, h1, { slot: "left", clicks: "1", motion: { preset: "fade-in" } })
    expect(h1Res.slot).toBe("left")
    expect(h1Res.clicks).toBe("1")
    expect(stack).toHaveLength(1)

    const p1: ISiYuanBlockNode = { id: "p1", type: "p", markdown: "正文段落", ial: { style: "color:red" } }
    const p1Res = resolveHeadingScope(stack, p1, {})
    expect(p1Res.slot).toBe("left")
    expect(p1Res.clicks).toBe("1")
    expect(p1Res.motion).toEqual({ preset: "fade-in" })
    expect(p1Res.attrs["custom-slides-foo"]).toBe("bar")
    expect(p1Res.attrs["custom-slides-slide-ignore"]).toBeUndefined()
    expect(p1Res.attrs.style).toBe("color:red")

    // 遇到同级 h1 时旧栈弹出替换
    const nextH1: ISiYuanBlockNode = { id: "h1-2", type: "h", subType: "h1", markdown: "# 章节二" }
    const nextRes = resolveHeadingScope(stack, nextH1, { slot: "right" })
    expect(nextRes.slot).toBe("right")
    expect(stack).toHaveLength(1)
    expect(stack[0].slot).toBe("right")
  })

  it("header 插槽不向非标题普通块继承，且容器内局部标题不污染全局大纲栈", () => {
    const stack: IHeadingScope[] = []
    const hHeader: ISiYuanBlockNode = { id: "h-hdr", type: "h", subType: "h2", markdown: "## 通栏表头" }
    resolveHeadingScope(stack, hHeader, { slot: "header", clicks: "2" })
    expect(stack).toHaveLength(1)

    // 分栏容器内部子标题：不压入全局栈，不继承父级 clicks
    const innerH: ISiYuanBlockNode = { id: "h-inner", type: "h", subType: "h3", markdown: "### 子标题" }
    const innerRes = resolveHeadingScope(stack, innerH, {}, { parentContainerId: "sb-1" })
    expect(innerRes.slot).toBe("header")
    expect(innerRes.clicks).toBeUndefined()
    expect(stack).toHaveLength(1)

    // 普通非标题块不继承 slot === "header"
    const para: ISiYuanBlockNode = { id: "p1", type: "p", markdown: "普通正文" }
    const paraRes = resolveHeadingScope(stack, para, {})
    expect(paraRes.slot).toBeUndefined()
    expect(paraRes.clicks).toBe("2")
  })
})
