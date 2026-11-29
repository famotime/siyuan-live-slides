import { describe, expect, it } from "vitest"
import { parsePageAttrs, parseDocumentConfig, DEFAULT_SLIDES_CONFIG } from "../src/compiler/scope-mapper"
import { resolveStaggerStep, ATTR_PAGE_MOTION_STAGGER, ATTR_DOC_MOTION_STAGGER, ATTR_PAGE_CHAPTER_NO } from "../src/types/slides-protocol"
import { renderSlideBlocksToHtml } from "../src/export/slide-layout-renderer"
import { getStandaloneClientRuntimeScript } from "../src/export/standalone-client-runtime"
import { getStandaloneExtraStyles } from "../src/export/styles/standalone-extra-styles"
import { buildSlidesDocument } from "../src/compiler/slides-ast-builder"
import {
  FEATURE_FLAGS,
  ENTRANCE_EFFECT_KEYS,
  isAnimationEnabled,
  isFeatureEnabled,
} from "../src/feature-flags/feature-flags"
import type { ISlidesVirtualPage } from "../src/types/slides-protocol"

/**
 * P0 批次新增效果测试：页面级交错入场（stagger）、入场词表扩充、statement/chapter 版式
 */

function makePage(frontmatter: Record<string, any>, blocks: any[] = []): ISlidesVirtualPage {
  return {
    pageIndex: 1,
    frontmatter: frontmatter as any,
    blocks: blocks as any,
    rawMarkdown: "",
  }
}

describe("resolveStaggerStep (交错入场步长解析)", () => {
  it("auto / true / 空串回退默认步长 100ms", () => {
    expect(resolveStaggerStep("auto")).toBe(100)
    expect(resolveStaggerStep("true")).toBe(100)
    expect(resolveStaggerStep(true)).toBe(100)
    expect(resolveStaggerStep("")).toBe(100)
  })

  it("正数（数字或数字字符串）解析为自定义步长并封顶 2000ms", () => {
    expect(resolveStaggerStep(150)).toBe(150)
    expect(resolveStaggerStep("150")).toBe(150)
    expect(resolveStaggerStep("200ms")).toBe(200)
    expect(resolveStaggerStep(9999)).toBe(2000)
  })

  it("false / off / none / 0 / 非法值判定为关闭（null）", () => {
    expect(resolveStaggerStep(false)).toBeNull()
    expect(resolveStaggerStep("false")).toBeNull()
    expect(resolveStaggerStep("off")).toBeNull()
    expect(resolveStaggerStep("none")).toBeNull()
    expect(resolveStaggerStep(0)).toBeNull()
    expect(resolveStaggerStep("abc")).toBeNull()
    expect(resolveStaggerStep(undefined)).toBeNull()
    expect(resolveStaggerStep(null)).toBeNull()
  })
})

describe("scope-mapper stagger 与 chapterNo 属性解析", () => {
  it("parsePageAttrs 应将 custom-slides-motion-stagger 映射到 frontmatter.stagger", () => {
    const { frontmatter } = parsePageAttrs({ [ATTR_PAGE_MOTION_STAGGER]: "auto" })
    expect(frontmatter.stagger).toBe("auto")

    const numeric = parsePageAttrs({ [ATTR_PAGE_MOTION_STAGGER]: "150" })
    expect(numeric.frontmatter.stagger).toBe("150")
  })

  it("motionStagger 开关关闭时 stagger 属性不进入模型", () => {
    const original = FEATURE_FLAGS.motionStagger
    try {
      FEATURE_FLAGS.motionStagger = false
      const { frontmatter } = parsePageAttrs({ [ATTR_PAGE_MOTION_STAGGER]: "auto" })
      expect(frontmatter.stagger).toBeUndefined()
    } finally {
      FEATURE_FLAGS.motionStagger = original
    }
  })

  it("parsePageAttrs 应解析 custom-slides-chapter-no 且过滤非法值", () => {
    expect(parsePageAttrs({ [ATTR_PAGE_CHAPTER_NO]: "3" }).frontmatter.chapterNo).toBe(3)
    expect(parsePageAttrs({ [ATTR_PAGE_CHAPTER_NO]: "-2" }).frontmatter.chapterNo).toBeUndefined()
    expect(parsePageAttrs({ [ATTR_PAGE_CHAPTER_NO]: "abc" }).frontmatter.chapterNo).toBeUndefined()
  })

  it("parseDocumentConfig 应解析文档级默认 stagger（motionStagger 开关门控）", () => {
    expect(parseDocumentConfig({ [ATTR_DOC_MOTION_STAGGER]: "auto" }).stagger).toBe("auto")
    expect(DEFAULT_SLIDES_CONFIG.stagger).toBe("")

    const original = FEATURE_FLAGS.motionStagger
    try {
      FEATURE_FLAGS.motionStagger = false
      expect(parseDocumentConfig({ [ATTR_DOC_MOTION_STAGGER]: "auto" }).stagger).toBe("")
    } finally {
      FEATURE_FLAGS.motionStagger = original
    }
  })

  it("stagger 属性不再经透传通道重复进入 frontmatter", () => {
    const { frontmatter } = parsePageAttrs({ [ATTR_PAGE_MOTION_STAGGER]: "auto" })
    expect((frontmatter as any)["motion-stagger"]).toBeUndefined()
  })
})

describe("slide-layout-renderer statement 与 chapter 版式渲染", () => {
  it("statement 版式输出反色容器类并按默认流渲染块", () => {
    const page = makePage({ layout: "statement" }, [
      { id: "h", type: "h", rawMarkdown: "# 唯一重要的是内容" },
      { id: "p", rawMarkdown: "其余皆是陪衬" },
    ])
    const html = renderSlideBlocksToHtml(page)
    expect(html).toContain("layout-statement-container")
    expect(html).toContain("唯一重要的是内容")
    expect(html).toContain("其余皆是陪衬")
    expect(html).toContain("slides-page-first-heading-block")
  })

  it("chapter 版式输出两位补零超大序号、饰线与标题", () => {
    const page = makePage({ layout: "chapter", chapterNo: 2 }, [
      { id: "h", type: "h", rawMarkdown: "# 设计系统" },
      { id: "p", rawMarkdown: "从令牌到组件" },
    ])
    const html = renderSlideBlocksToHtml(page)
    expect(html).toContain("layout-chapter-container")
    expect(html).toContain("slides-chapter-no")
    expect(html).toContain(">02<")
    expect(html).toContain("slides-chapter-rule")
    expect(html).toContain("设计系统")
  })

  it("chapter 版式缺少 chapterNo 时不渲染序号元素", () => {
    const page = makePage({ layout: "chapter" }, [
      { id: "h", type: "h", rawMarkdown: "# 附加章节" },
    ])
    const html = renderSlideBlocksToHtml(page)
    expect(html).toContain("layout-chapter-container")
    expect(html).not.toContain("slides-chapter-no")
    expect(html).toContain("附加章节")
  })
})

describe("slides-ast-builder chapter 序号推导", () => {
  it("buildSlidesDocument 按可见顺序为 chapter 页推导序号，隐藏页不计数", () => {
    const blocks = [
      {
        id: "div-1", type: "tb", markdown: "---",
        ial: { "custom-slides-layout": "chapter" },
      },
      { id: "c1", type: "h", content: "第一章", markdown: "# 第一章" },
      {
        id: "div-2", type: "tb", markdown: "---",
        ial: { "custom-slides-layout": "chapter", "custom-slides-hide": "true" },
      },
      { id: "c2", type: "h", content: "隐藏章", markdown: "# 隐藏章" },
      {
        id: "div-3", type: "tb", markdown: "---",
        ial: { "custom-slides-layout": "chapter" },
      },
      { id: "c3", type: "h", content: "第二章", markdown: "# 第二章" },
    ]

    const doc = buildSlidesDocument("doc-chapter", null, blocks)

    const chapterPages = doc.slides.filter(s => s.frontmatter?.layout === "chapter")
    expect(chapterPages.length).toBe(3)
    const byContent = new Map(chapterPages.map(s => [s.blocks[0]?.content || s.rawMarkdown, s]))
    expect(byContent.get("第一章")?.frontmatter.chapterNo).toBe(1)
    // 隐藏页显式跳过计数：下一可见 chapter 页序号仍连续
    expect(byContent.get("第二章")?.frontmatter.chapterNo).toBe(2)
  })

  it("显式 custom-slides-chapter-no 优先于自动推导", () => {
    const blocks = [
      {
        id: "div-1", type: "tb", markdown: "---",
        ial: { "custom-slides-layout": "chapter", [ATTR_PAGE_CHAPTER_NO]: "7" },
      },
      { id: "c1", type: "h", content: "附录", markdown: "# 附录" },
    ]
    const doc = buildSlidesDocument("doc-chapter-no", null, blocks)
    const chapterPage = doc.slides.find(s => s.frontmatter?.layout === "chapter")
    expect(chapterPage?.frontmatter.chapterNo).toBe(7)
  })
})

describe("standalone 运行时 stagger 与新动效词表", () => {
  const script = getStandaloneClientRuntimeScript()
  const styles = getStandaloneExtraStyles()

  it("运行时包含 stagger 应用器并写入交错变量", () => {
    expect(script).toContain("function applySlideStagger(rootEl, slideData, globalConfig)")
    expect(script).toContain('setProperty("--stagger-i", String(idx))')
    expect(script).toContain('setProperty("--stagger-step", stepMs + "ms")')
    expect(script).toContain("applySlideStagger(container, slide, data.config);")
  })

  it("导出样式入场动画延迟统一为 calc 合成公式（显式 delay + 交错步长）", () => {
    expect(styles).toContain("calc(var(--motion-delay, 0s) + var(--stagger-i, 0) * var(--stagger-step, 0ms))")
  })

  it("导出样式包含新增入场预设类名与 v-click-hidden 抑制", () => {
    expect(styles).toContain(".slides-motion-blur-in")
    expect(styles).toContain("@keyframes slidesMotionWipeUp")
    expect(styles).toContain("@keyframes slidesMotionWipeDown")
    expect(styles).toContain("@keyframes slidesMotionWipeLeft")
    expect(styles).toContain("@keyframes slidesMotionWipeRight")
    expect(styles).toContain(".v-click-hidden.slides-motion-wipe-up")
  })

  it("导出样式包含 reduced-motion 无障碍降级规则", () => {
    expect(styles).toContain("prefers-reduced-motion")
  })
})

describe("FeatureFlags 新增动效与版式开关", () => {
  it("入场词表应包含 5 个新预设且受细粒度开关控制", () => {
    for (const key of ["blur-in", "wipe-up", "wipe-down", "wipe-left", "wipe-right"]) {
      expect(ENTRANCE_EFFECT_KEYS).toContain(key)
      expect(FEATURE_FLAGS.elementAnimations.entrance.effects[key as never]).toBe(true)
      expect(isAnimationEnabled(key)).toBe(true)
    }

    const original = FEATURE_FLAGS.elementAnimations.entrance.effects["blur-in"]
    try {
      FEATURE_FLAGS.elementAnimations.entrance.effects["blur-in"] = false
      expect(isAnimationEnabled("blur-in")).toBe(false)
      expect(isAnimationEnabled("wipe-up")).toBe(true)
    } finally {
      FEATURE_FLAGS.elementAnimations.entrance.effects["blur-in"] = original
    }
  })

  it("motionStagger 与 statement/chapter 版式开关默认开启", () => {
    expect(isFeatureEnabled("motionStagger")).toBe(true)
    expect(FEATURE_FLAGS.layouts["statement"]).toBe(true)
    expect(FEATURE_FLAGS.layouts["chapter"]).toBe(true)
  })
})
