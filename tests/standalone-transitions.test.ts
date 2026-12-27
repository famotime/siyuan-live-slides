import { describe, expect, it } from "vitest"
import { getStandaloneClientRuntimeScript } from "../src/export/standalone-client-runtime"
import { getSlideRenderingSection } from "../src/export/standalone-runtime-sections/slide-rendering"
import { getStandaloneExtraStyles } from "../src/export/styles/standalone-extra-styles"

/**
 * P1-1 standalone 页面转场机制（幽灵节点方案）测试
 * 词表与沙箱 .transition-* 一致：slide-left/right/up、fade、zoom、dip、flash、dissolve、inkwash、wipe
 */

const TEN_TRANSITIONS = [
  "slide-left",
  "slide-right",
  "slide-up",
  "fade",
  "zoom",
  "dip",
  "flash",
  "dissolve",
  "inkwash",
  "wipe",
]

describe("standalone 转场运行时编排（P1-1 幽灵节点方案）", () => {
  const script = getStandaloneClientRuntimeScript()

  it("运行时包含幽灵节点克隆与离场/入场类挂载编排", () => {
    expect(script).toContain("container.cloneNode(true)")
    expect(script).toContain('ghost.className = container.className + " slides-transition-ghost tr-" + trName + " leaving"')
    expect(script).toContain('" tr-" + trName + " entering"')
    expect(script).toContain('viewport.appendChild(ghost)')
    expect(script).toContain('removeAttribute("id")')
  })

  it("转场期间启用节流：缓存最后一次目标页，动画结束后直达", () => {
    expect(script).toContain("if (isTransitioning) {")
    expect(script).toContain("pendingSlideIdx = idx;")
    expect(script).toContain("pendingSlideDir = direction;")
    expect(script).toContain("renderSlide(nextIdx, nextDir || undefined);")
    expect(script).toContain("transitionCleanupTimer = setTimeout(finishSlideTransition, getSlideTransitionMs(container) + 80);")
  })

  it("暴露转场词表与 700ms 兜底时常", () => {
    expect(script).toContain('const SLIDES_TRANSITION_NAMES = ["slide-left", "slide-right", "slide-up", "fade", "zoom", "dip", "flash", "dissolve", "inkwash", "wipe"]')
    expect(script).toContain("const SLIDES_TRANSITION_FALLBACK_MS = 700;")
    expect(script).toContain('getPropertyValue("--slides-transition-ms")')
  })

  it("向后翻页传递方向镜像类 tr-backward", () => {
    expect(script).toContain('const isBackward = direction === "backward";')
    expect(script).toContain('(isBackward ? " tr-backward" : "")')
  })

  it("reduced-motion 下解析结果为 null（直切），幽灵节点不会被创建", () => {
    expect(script).toContain('window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches')
    expect(script).toContain("if (prefersReducedMotion()) return null;")
  })

  it("带 zoom 缩放的页面 transform 类转场降级为 fade", () => {
    expect(script).toContain('const SLIDES_TRANSFORM_TRANSITIONS = ["slide-left", "slide-right", "slide-up", "zoom"]')
    expect(script).toContain('if (z !== 1 && SLIDES_TRANSFORM_TRANSITIONS.indexOf(raw) !== -1) return "fade";')
    expect(script).toContain('if (trName && hasZoomTransform && SLIDES_TRANSFORM_TRANSITIONS.indexOf(trName) !== -1) trName = "fade";')
  })

  it("幽灵节点离场动画结束后提前移除（仅响应自身转场动画，过滤子元素循环动画冒泡）", () => {
    expect(script).toContain('if (ev.target === ghost && /^slidesTr/.test(ev.animationName || "") && ghost.parentElement)')
  })

  describe("resolveTransitionName 解析逻辑（factory 提取执行）", () => {
    function buildResolver(dataArg: { config?: Record<string, any> }, options?: { reduced?: boolean }) {
      const factory = new Function(
        "document",
        "window",
        "data",
        `
        ${getSlideRenderingSection()}
        return { resolveTransitionName, SLIDES_TRANSITION_NAMES, SLIDES_TRANSITION_FALLBACK_MS };
        `,
      )
      const documentMock = { getElementById: () => null }
      const windowMock = {
        matchMedia: (query: string) => ({ matches: !!options?.reduced && String(query).includes("prefers-reduced-motion") }),
      }
      return factory(documentMock, windowMock, dataArg)
    }

    it("页面级 transition 优先于文档默认转场", () => {
      const { resolveTransitionName } = buildResolver({ config: { defaultTransition: "slide-left" } })
      expect(resolveTransitionName({ frontmatter: { transition: "inkwash" } }, undefined)).toBe("inkwash")
    })

    it("无页面级配置时回退文档默认转场，再回退 slide-left", () => {
      const withDoc = buildResolver({ config: { defaultTransition: "zoom" } })
      expect(withDoc.resolveTransitionName({ frontmatter: {} }, undefined)).toBe("zoom")

      const withoutDoc = buildResolver({})
      expect(withoutDoc.resolveTransitionName({ frontmatter: {} }, undefined)).toBe("slide-left")
      expect(withoutDoc.SLIDES_TRANSITION_FALLBACK_MS).toBe(700)
      expect(withoutDoc.SLIDES_TRANSITION_NAMES).toHaveLength(10)
    })

    it("显式 none 与未知取值均直切（返回 null）", () => {
      const { resolveTransitionName } = buildResolver({ config: { defaultTransition: "slide-left" } })
      expect(resolveTransitionName({ frontmatter: { transition: "none" } }, undefined)).toBeNull()
      expect(resolveTransitionName({ frontmatter: { transition: "custom-fx" } }, undefined)).toBeNull()
    })

    it("prefers-reduced-motion 下任何配置均直切", () => {
      const { resolveTransitionName } = buildResolver({ config: { defaultTransition: "zoom" } }, { reduced: true })
      expect(resolveTransitionName({ frontmatter: { transition: "inkwash" } }, undefined)).toBeNull()
    })

    it("带 zoom 的页面：transform 类转场降级 fade，非 transform 类转场保持原值", () => {
      const { resolveTransitionName } = buildResolver({ config: {} })
      expect(resolveTransitionName({ frontmatter: { transition: "slide-left", zoom: 1.2 } }, undefined)).toBe("fade")
      expect(resolveTransitionName({ frontmatter: { transition: "zoom", zoom: 2 } }, undefined)).toBe("fade")
      expect(resolveTransitionName({ frontmatter: { transition: "slide-left", zoom: 1 } }, undefined)).toBe("slide-left")
      expect(resolveTransitionName({ frontmatter: { transition: "dip", zoom: 1.5 } }, undefined)).toBe("dip")
    })

    it("backward 方向参数透传不影响转场名解析", () => {
      const { resolveTransitionName } = buildResolver({ config: {} })
      expect(resolveTransitionName({ frontmatter: { transition: "slide-left" } }, "backward")).toBe("slide-left")
    })
  })
})

describe("standalone 转场样式（幽灵节点与 10 种转场词表）", () => {
  const styles = getStandaloneExtraStyles()

  it("包含幽灵节点定位样式与蒙版/总览/灯箱之间的层叠位置", () => {
    expect(styles).toContain(".slides-transition-ghost {")
    expect(styles).toContain("pointer-events: none;")
    expect(styles).toMatch(/\.slides-transition-ghost \{[^}]*z-index: 60;/)
  })

  it("10 种转场均具备 entering 入场与 ghost.leaving 离场动画", () => {
    for (const name of TEN_TRANSITIONS) {
      expect(styles).toContain(`.entering.tr-${name} {`)
      expect(styles).toContain(`.slides-transition-ghost.tr-${name}.leaving {`)
    }
    expect(styles).toContain("@keyframes slidesTrFadeIn")
    expect(styles).toContain("@keyframes slidesTrSlideXIn")
    expect(styles).toContain("@keyframes slidesTrSlideYOut")
    expect(styles).toContain("@keyframes slidesTrZoomIn")
    expect(styles).toContain("@keyframes slidesTrDipOut")
    expect(styles).toContain("@keyframes slidesTrFlashIn")
    expect(styles).toContain("@keyframes slidesTrDissolveIn")
    expect(styles).toContain("@keyframes slidesTrInkwashIn")
    expect(styles).toContain("@keyframes slidesTrWipeOut")
  })

  it("每种转场声明 CSS 变量通道总时长供运行时读取", () => {
    expect(styles).toMatch(/\.tr-fade \{ --slides-transition-ms: 300ms; \}/)
    expect(styles).toMatch(/\.tr-inkwash \{ --slides-transition-ms: 1100ms; \}/)
    expect(styles).toMatch(/\.tr-wipe \{ --slides-transition-ms: 550ms; \}/)
  })

  it("slide 类转场提供 backward 方向镜像变量与参数通道", () => {
    expect(styles).toContain(".tr-backward.tr-slide-left { --tr-in-x: -24%; --tr-out-x: 24%; }")
    expect(styles).toContain(".tr-backward.tr-slide-right { --tr-in-x: 24%; --tr-out-x: -24%; }")
    expect(styles).toContain(".tr-backward.tr-slide-up { --tr-in-y: -40px; --tr-out-y: 40px; }")
    expect(styles).toContain("translateX(var(--tr-in-x, 24%))")
    expect(styles).toContain("translateY(var(--tr-out-y, -40px))")
  })

  it("reduced-motion 下转场静态直切（幽灵节点隐藏、动画禁用）", () => {
    expect(styles).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.slides-transition-ghost \{\s*display: none !important;/)
  })

  it("黑场过渡为两段式纯黑沉没停留，水墨晕染具备径向扩散、灰阶显影与 SVG 宣纸扰动滤镜", () => {
    // dip: 旧页压黑不重叠 + 纯黑背景兜底
    expect(styles).toMatch(/@keyframes slidesTrDipOut \{[\s\S]*?background-color: #000000/)
    expect(styles).toMatch(/@keyframes slidesTrDipIn \{[\s\S]*?0%, 49% \{ opacity: 0; filter: brightness\(0\); \}/)
    // dissolve: 强化光学失焦模糊幅度
    expect(styles).toContain("blur(16px)")
    // inkwash: 径向 clip-path 扩散 + 灰阶显影 + SVG feTurbulence 宣纸边缘扰动
    const rendering = getSlideRenderingSection()
    expect(styles).toContain("clip-path: circle(0% at 28% 62%)")
    expect(styles).toContain("url(#slides-ink-bleed)")
    expect(styles).toContain("grayscale(1)")
    expect(rendering).toContain("slides-ink-bleed")
    expect(rendering).toContain("feTurbulence")
    expect(rendering).toContain("feDisplacementMap")
    // 支持自定义动效时长 via --slides-transition-ms
    expect(rendering).toContain("resolveTransitionDurationMs")
    expect(styles).toContain("var(--slides-transition-ms, 300ms)")
  })
})
