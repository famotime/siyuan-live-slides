import { describe, expect, it } from "vitest"
import { renderSlideBlocksToHtml } from "../src/export/slide-layout-renderer"
import { parsePageAttrs } from "../src/compiler/scope-mapper"
import { getStandaloneClientRuntimeScript } from "../src/export/standalone-client-runtime"
import { getStandaloneExtraStyles } from "../src/export/styles/standalone-extra-styles"
import { getSharedLayoutStyles } from "../src/export/styles/shared-layout-styles"
import { generatePdfExportStyles } from "../src/export/pdf-template-styles"
import { isLayoutEnabled } from "../src/feature-flags/feature-flags"
import {
  ATTR_ELEM_FACT_BAR,
  ATTR_PAGE_LAYOUT,
  ATTR_PAGE_VERSUS_LABEL,
  resolveFactBarPercent,
  splitVersusBlocks,
} from "../src/types/slides-protocol"

/**
 * P1-5 versus 对比版式 + fact 数据条测试
 * 覆盖：分栏规则（显式 slot / 自动二分 / 奇偶块数）、VS 文案自定义、
 * 数据条数值边界与越界钳制、三端渲染输出、stagger 交错参与
 */

describe("splitVersusBlocks 分栏规则", () => {
  it("显式 slot=left/right 优先，未标记块归左栏（与 two-cols 约定一致）", () => {
    const { left, right } = splitVersusBlocks([
      { id: "a", slot: "left" },
      { id: "b", slot: "right" },
      { id: "c" },
    ])
    expect(left.map(b => b.id)).toEqual(["a", "c"])
    expect(right.map(b => b.id)).toEqual(["b"])
  })

  it("全部无显式 slot 时偶数块自动二分", () => {
    const { left, right } = splitVersusBlocks([
      { id: "a" }, { id: "b" }, { id: "c" }, { id: "d" },
    ])
    expect(left.map(b => b.id)).toEqual(["a", "b"])
    expect(right.map(b => b.id)).toEqual(["c", "d"])
  })

  it("奇数块数自动二分：左栏多得一块（left=ceil(n/2)）", () => {
    const { left, right } = splitVersusBlocks([
      { id: "a" }, { id: "b" }, { id: "c" },
    ])
    expect(left.map(b => b.id)).toEqual(["a", "b"])
    expect(right.map(b => b.id)).toEqual(["c"])
  })

  it("空块列表与 slot 大小写容错", () => {
    expect(splitVersusBlocks(null)).toEqual({ left: [], right: [] })
    expect(splitVersusBlocks(undefined)).toEqual({ left: [], right: [] })
    const { left, right } = splitVersusBlocks([{ id: "a", slot: "RIGHT" }])
    expect(right.map(b => b.id)).toEqual(["a"])
    expect(left).toHaveLength(0)
  })
})

describe("resolveFactBarPercent 数值解析与边界钳制", () => {
  it("0 与 100 为合法边界值", () => {
    expect(resolveFactBarPercent({ attributes: { [ATTR_ELEM_FACT_BAR]: "0" } })).toBe(0)
    expect(resolveFactBarPercent({ attributes: { [ATTR_ELEM_FACT_BAR]: "100" } })).toBe(100)
  })

  it("越界数值钳制到 [0, 100]", () => {
    expect(resolveFactBarPercent({ attributes: { [ATTR_ELEM_FACT_BAR]: "-10" } })).toBe(0)
    expect(resolveFactBarPercent({ attributes: { [ATTR_ELEM_FACT_BAR]: "150" } })).toBe(100)
  })

  it("非数字、空串、未设置均返回 null（不渲染数据条）", () => {
    expect(resolveFactBarPercent({ attributes: { [ATTR_ELEM_FACT_BAR]: "abc" } })).toBeNull()
    expect(resolveFactBarPercent({ attributes: { [ATTR_ELEM_FACT_BAR]: "" } })).toBeNull()
    expect(resolveFactBarPercent({ attributes: {} })).toBeNull()
    expect(resolveFactBarPercent({})).toBeNull()
    expect(resolveFactBarPercent(null)).toBeNull()
    expect(resolveFactBarPercent(undefined)).toBeNull()
  })

  it("小数百分比保留且属性来源链 attributes/attrs/ial 均可解析", () => {
    expect(resolveFactBarPercent({ attributes: { [ATTR_ELEM_FACT_BAR]: "37.5" } })).toBe(37.5)
    expect(resolveFactBarPercent({ attrs: { [ATTR_ELEM_FACT_BAR]: "60" } })).toBe(60)
    expect(resolveFactBarPercent({ ial: { [ATTR_ELEM_FACT_BAR]: "80" } })).toBe(80)
  })
})

describe("scope-mapper versus 文案解析与透传排除", () => {
  it("custom-slides-versus-label 解析进 frontmatter.versusLabel", () => {
    const { frontmatter } = parsePageAttrs({
      [ATTR_PAGE_LAYOUT]: "versus",
      [ATTR_PAGE_VERSUS_LABEL]: " PK ",
    })
    expect(frontmatter.layout).toBe("versus")
    expect(frontmatter.versusLabel).toBe("PK")
  })

  it("显式解析后不再经透传通道重复产出 versus-label 键", () => {
    const { frontmatter } = parsePageAttrs({
      [ATTR_PAGE_VERSUS_LABEL]: "对比",
    })
    expect(frontmatter.versusLabel).toBe("对比")
    expect((frontmatter as Record<string, any>)["versus-label"]).toBeUndefined()
  })

  it("未设置时 versusLabel 不进模型", () => {
    const { frontmatter } = parsePageAttrs({ [ATTR_PAGE_LAYOUT]: "versus" })
    expect(frontmatter.versusLabel).toBeUndefined()
  })
})

describe("静态渲染端 versus 版式与 fact 数据条输出", () => {
  it("versus 页输出双栏容器、中缝徽标与默认 VS 文案", () => {
    const html = renderSlideBlocksToHtml({
      pageIndex: 1,
      frontmatter: { layout: "versus" },
      blocks: [
        { id: "a", type: "p", rawMarkdown: "方案甲优势", content: "方案甲优势" },
        { id: "b", type: "p", rawMarkdown: "方案乙优势", content: "方案乙优势" },
      ],
      rawMarkdown: "",
    })
    expect(html).toContain("layout-versus-container")
    expect(html).toContain("layout-versus-pane layout-versus-left")
    expect(html).toContain("layout-versus-pane layout-versus-right")
    expect(html).toContain("layout-versus-gutter")
    expect(html).toContain("layout-versus-badge")
    expect(html).toContain(">VS</div>")
    expect(html).toContain("方案甲优势")
    expect(html).toContain("方案乙优势")
  })

  it("奇数块数二分与自定义徽标文案（含 HTML 转义）", () => {
    const html = renderSlideBlocksToHtml({
      pageIndex: 1,
      frontmatter: { layout: "versus", versusLabel: "<b>PK</b>" },
      blocks: [
        { id: "a", type: "p", rawMarkdown: "一", content: "一" },
        { id: "b", type: "p", rawMarkdown: "二", content: "二" },
        { id: "c", type: "p", rawMarkdown: "三", content: "三" },
      ],
      rawMarkdown: "",
    })
    // 奇数块：左栏 2 块、右栏 1 块（内容顺序保持）
    const leftIdx = html.indexOf("layout-versus-left")
    const rightIdx = html.indexOf("layout-versus-right")
    expect(leftIdx).toBeGreaterThan(-1)
    expect(rightIdx).toBeGreaterThan(leftIdx)
    expect(html).toContain("&lt;b&gt;PK&lt;/b&gt;")
    expect(html).not.toContain("<b>PK</b></div>")
  })

  it("fact 卡片源块带 custom-slides-fact-bar 时输出数据条并写入 --v 变量", () => {
    const html = renderSlideBlocksToHtml({
      pageIndex: 1,
      frontmatter: { layout: "fact" },
      blocks: [
        { id: "v1", type: "p", rawMarkdown: "73%", content: "73%", attributes: { [ATTR_ELEM_FACT_BAR]: "73" } },
        { id: "l1", type: "p", rawMarkdown: "增长率", content: "增长率" },
        { id: "v2", type: "p", rawMarkdown: "45%", content: "45%" },
        { id: "l2", type: "p", rawMarkdown: "渗透率", content: "渗透率" },
      ],
      rawMarkdown: "",
    })
    expect(html).toContain("fact-stat-bar")
    expect(html).toContain('--v:73%')
    // 无属性的第二张卡片不输出数据条
    expect(html.match(/fact-stat-bar/g)).toHaveLength(1)
  })

  it("fact 数据条越界值钳制后输出", () => {
    const html = renderSlideBlocksToHtml({
      pageIndex: 1,
      frontmatter: { layout: "fact" },
      blocks: [
        { id: "v1", type: "p", rawMarkdown: "峰值", content: "峰值", attributes: { [ATTR_ELEM_FACT_BAR]: "150" } },
        { id: "l1", type: "p", rawMarkdown: "上限", content: "上限" },
      ],
      rawMarkdown: "",
    })
    expect(html).toContain("--v:100%")
  })
})

describe("standalone 运行时与样式三端同步", () => {
  const script = getStandaloneClientRuntimeScript()
  const extraStyles = getStandaloneExtraStyles()
  const sharedStyles = getSharedLayoutStyles()
  const pdfStyles = generatePdfExportStyles()

  it("standalone 运行时包含 versus 分支与数据条编排", () => {
    expect(script).toContain('slide.frontmatter?.layout === "versus"')
    expect(script).toContain("splitVersusBlocksStandalone(versusBlocks)")
    expect(script).toContain('badge.textContent = String(slide.frontmatter?.versusLabel || "VS")')
    expect(script).toContain('resolveFactBarPercentStandalone(rawLineSources[lineIdx])')
    expect(script).toContain('barEl.style.setProperty("--v", c.bar + "%")')
  })

  it("standalone stagger 交错扫描包含 fact 数据条卡片", () => {
    expect(script).toContain("querySelectorAll('[class*=\"slides-motion-\"], .fact-stat-card')")
  })

  it("共享样式含 versus 容器与数据条静态几何（三端共用）", () => {
    expect(sharedStyles).toContain(".layout-versus-container {")
    expect(sharedStyles).toContain(".layout-versus-badge")
    expect(sharedStyles).toContain(".fact-stat-bar {")
    expect(sharedStyles).toContain("height: var(--v, 0%);")
    expect(sharedStyles).toContain("transform-origin: bottom;")
  })

  it("standalone 端数据条生长动画与 reduced-motion 降级", () => {
    expect(extraStyles).toContain("@keyframes slidesFactBarGrow")
    expect(extraStyles).toMatch(/\.fact-stat-bar \{\s*animation: slidesFactBarGrow 0\.8s cubic-bezier\(0\.16, 1, 0\.3, 1\) calc\(var\(--motion-delay, 0s\) \+ var\(--stagger-i, 0\) \* var\(--stagger-step, 0ms\)\) both;/)
    expect(extraStyles).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.fact-stat-bar \{\s*animation: none !important;/)
  })

  it("PDF 打印端继承数据条/versus 静态几何，但无生长动画规则（终态静态化）", () => {
    expect(pdfStyles).toContain(".fact-stat-bar")
    expect(pdfStyles).toContain(".layout-versus-container")
    expect(pdfStyles).not.toContain("slidesFactBarGrow")
  })
})

describe("FeatureFlags versus 版式开关", () => {
  it("versus 默认开启且受版式开关体系控制", () => {
    expect(isLayoutEnabled("versus")).toBe(true)
    expect(isLayoutEnabled("default")).toBe(true)
  })
})
