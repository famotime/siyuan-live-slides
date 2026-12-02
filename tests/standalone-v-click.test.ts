import { describe, expect, it } from "vitest"
import { getNavigationHelpersSection } from "../src/export/standalone-runtime-sections/navigation-helpers"
import { getStandaloneClientRuntimeScript } from "../src/export/standalone-client-runtime"
import { getStandaloneExtraStyles } from "../src/export/styles/standalone-extra-styles"
import { buildStandaloneHtml } from "../src/export/single-html-exporter"

/** 构造轻量 mock DOM 元素用于校验 standalone v-click 类名与文本复位 */
function createMockElement() {
  const classes = new Set<string>()
  return {
    textContent: "",
    classList: {
      add: (...names: string[]) => names.forEach(n => classes.add(n)),
      remove: (...names: string[]) => names.forEach(n => classes.delete(n)),
      contains: (n: string) => classes.has(n),
    },
    getAttribute: () => null,
    hasAttribute: () => false,
    querySelectorAll: () => [],
  }
}

describe("standalone 离线端 v-click 逐步呈现 (P1-1)", () => {
  it("standalone 样式包含 .v-click-hidden / .v-click-visible 基础态、reduced-motion 及全部入场抑制规则", () => {
    const css = getStandaloneExtraStyles()
    expect(css).toContain(".v-click-hidden {")
    expect(css).toContain(".v-click-visible {")
    expect(css).toContain(".v-click-hidden.slides-motion-fade-in,")
    expect(css).toContain(".v-click-hidden.slides-motion-slide-up,")
    expect(css).toContain(".v-click-hidden.slides-motion-blur-in,")
    expect(css).toContain(".v-click-hidden.slides-motion-wipe-right")
  })

  it("standalone 运行时脚本与导出 HTML 包含 v-click 调度与总览排除标记", () => {
    const script = getStandaloneClientRuntimeScript()
    expect(script).toContain("function computeSlideClicksPlanStandalone(blocks)")
    expect(script).toContain("function getBlockClickStatusStandalone(block, step, plan)")
    expect(script).toContain("function applyStandaloneClickStep(step)")
    expect(script).toContain("isRenderingOverviewThumb = true")

    const html = buildStandaloneHtml({
      docId: "doc-vclick-test",
      config: { theme: "default", aspectRatio: "16/9", defaultTransition: "fade", colorSchema: "dark" },
      slides: [
        {
          pageIndex: 1,
          startBlockId: "s1",
          frontmatter: { layout: "default" },
          notes: "",
          blocks: [
            { id: "b1", type: "p", rawMarkdown: "First", clicks: "+1" },
            { id: "b2", type: "p", rawMarkdown: "Second", clicks: "+1" },
          ],
          rawMarkdown: "",
        },
      ],
    })
    expect(html).toContain("computeSlideClicksPlanStandalone")
    expect(html).toContain(".v-click-hidden")
  })

  it("computeSlideClicksPlanStandalone 支持 +1 / 指定步数 / [min,max] / hide / parentClicks", () => {
    const code = getNavigationHelpersSection()
    const factory = new Function(
      "window",
      "document",
      "viewport",
      "baseWidth",
      "baseHeight",
      "renderSlide",
      "currentIndex",
      `
      ${code}
      return { computeSlideClicksPlanStandalone, getBlockClickStatusStandalone }
    `,
    )
    const mockWin = { addEventListener: () => {}, innerWidth: 1280, innerHeight: 720 }
    const mockDoc = { addEventListener: () => {}, fullscreenElement: null, body: { classList: { add: () => {}, remove: () => {} } } }
    const { computeSlideClicksPlanStandalone, getBlockClickStatusStandalone } = factory(
      mockWin,
      mockDoc,
      null,
      960,
      540,
      () => {},
      0,
    )

    const bAlways = { id: "a", type: "p" }
    const bStep1 = { id: "s1", type: "p", clicks: "+1" }
    const bRange = { id: "r1", type: "p", clicks: "[2, 3]" }
    const bHide = { id: "h1", type: "p", clicks: "hide" }
    const bChild = { id: "c1", type: "p", parentContainerId: "col1", parentClicks: "2" }

    const plan = computeSlideClicksPlanStandalone([bAlways, bStep1, bRange, bHide, bChild])
    expect(plan.maxStep).toBe(4)

    // step 0：仅 always 与 hide 可见
    expect(getBlockClickStatusStandalone(bAlways, 0, plan)).toBe("v-click-visible")
    expect(getBlockClickStatusStandalone(bStep1, 0, plan)).toBe("v-click-hidden")
    expect(getBlockClickStatusStandalone(bRange, 0, plan)).toBe("v-click-hidden")
    expect(getBlockClickStatusStandalone(bHide, 0, plan)).toBe("v-click-visible")
    expect(getBlockClickStatusStandalone(bChild, 0, plan)).toBe("v-click-hidden")

    // step 2：bStep1 / bRange / bChild 均可见，bHide 尚未到 step 4 仍可见
    expect(getBlockClickStatusStandalone(bStep1, 2, plan)).toBe("v-click-visible")
    expect(getBlockClickStatusStandalone(bRange, 2, plan)).toBe("v-click-visible")
    expect(getBlockClickStatusStandalone(bChild, 2, plan)).toBe("v-click-visible")
    expect(getBlockClickStatusStandalone(bHide, 2, plan)).toBe("v-click-visible")

    // step 4：bRange(>3) 与 bHide(step=4) 隐藏
    expect(getBlockClickStatusStandalone(bRange, 4, plan)).toBe("v-click-hidden")
    expect(getBlockClickStatusStandalone(bHide, 4, plan)).toBe("v-click-hidden")
  })

  it("goNext / goPrev 优先推进 v-click 步进，完成后再翻页；backward 回退落到末步", () => {
    const code = getNavigationHelpersSection()
    const navCalls: Array<{ idx: number; dir?: string }> = []
    const revealedEls: unknown[] = []
    const factory = new Function(
      "window",
      "document",
      "viewport",
      "baseWidth",
      "baseHeight",
      "renderSlide",
      "currentIndex",
      "triggerStandaloneBlockReveal",
      `
      ${code}
      return {
        goNext,
        goPrev,
        computeSlideClicksPlanStandalone,
        getBlockClickStatusStandalone,
        setupTestSlide: function(blocks, backward) {
          currentClickBlocks = [];
          currentClicksPlan = computeSlideClicksPlanStandalone(blocks);
          currentMaxStep = currentClicksPlan.maxStep;
          currentClickStep = backward ? currentMaxStep : 0;
          blocks.forEach(function(b) {
            var el = b.__el;
            el.classList.add(getBlockClickStatusStandalone(b, currentClickStep, currentClicksPlan));
            currentClickBlocks.push({ el: el, block: b });
          });
        },
        getStep: function() { return currentClickStep; }
      }
    `,
    )
    const mockWin = { addEventListener: () => {}, innerWidth: 1280, innerHeight: 720 }
    const mockDoc = { addEventListener: () => {}, fullscreenElement: null, body: { classList: { add: () => {}, remove: () => {} } } }
    const api = factory(
      mockWin,
      mockDoc,
      null,
      960,
      540,
      (idx: number, dir?: string) => navCalls.push({ idx, dir }),
      1,
      (el: unknown) => revealedEls.push(el),
    )

    const el1 = createMockElement()
    const el2 = createMockElement()
    api.setupTestSlide([
      { id: "b1", clicks: "+1", __el: el1 },
      { id: "b2", clicks: "+1", __el: el2 },
    ], false)

    expect(api.getStep()).toBe(0)
    expect(el1.classList.contains("v-click-hidden")).toBe(true)
    expect(el2.classList.contains("v-click-hidden")).toBe(true)

    // 第 1 次 goNext：推进至 step 1，不翻页
    api.goNext()
    expect(api.getStep()).toBe(1)
    expect(navCalls).toHaveLength(0)
    expect(el1.classList.contains("v-click-visible")).toBe(true)
    expect(el2.classList.contains("v-click-hidden")).toBe(true)
    expect(revealedEls).toEqual([el1])

    // 第 2 次 goNext：推进至 step 2
    api.goNext()
    expect(api.getStep()).toBe(2)
    expect(el2.classList.contains("v-click-visible")).toBe(true)
    expect(revealedEls).toEqual([el1, el2])

    // 第 3 次 goNext：已达 maxStep，翻至下一页
    api.goNext()
    expect(navCalls).toEqual([{ idx: 2, dir: undefined }])

    // goPrev 回退步进至 step 1
    api.goPrev()
    expect(api.getStep()).toBe(1)
    expect(el2.classList.contains("v-click-hidden")).toBe(true)

    // goPrev 回退步进至 step 0，再按 goPrev 触发 backward 翻回上一页
    api.goPrev()
    expect(api.getStep()).toBe(0)
    api.goPrev()
    expect(navCalls[1]).toEqual({ idx: 0, dir: "backward" })
  })
})
