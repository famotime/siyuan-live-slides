import { describe, expect, it } from "vitest"
import fs from "fs"
import path from "path"
import { parsePageAttrs } from "../src/compiler/scope-mapper"
import { getStandaloneClientRuntimeScript } from "../src/export/standalone-client-runtime"
import { getStandaloneExtraStyles } from "../src/export/styles/standalone-extra-styles"
import { FEATURE_FLAGS, isFeatureEnabled } from "../src/feature-flags/feature-flags"
import {
  ATTR_PAGE_PARALLAX,
  resolveParallaxIntensity,
} from "../src/types/slides-protocol"

/**
 * P2-1 页面 3D 鼠标视差测试
 * 覆盖：强度取值解析与容错（on/1~10/off）、parallax flag 门控（关闭时属性不进模型 +
 * 分节不拼装）、透传排除、standalone 视差运行时与挂类、双端 CSS（perspective/preserve-3d/
 * reduced-motion/截图静态化）、翻页归零复位、UI 入口接线
 */

const SANDBOX_PATH = path.resolve(__dirname, "../public/slides-client/index.html")

describe("视差强度取值解析", () => {
  it("resolveParallaxIntensity：on/true/空串返回默认强度 1", () => {
    expect(resolveParallaxIntensity("on")).toBe(1)
    expect(resolveParallaxIntensity("ON")).toBe(1)
    expect(resolveParallaxIntensity("true")).toBe(1)
    expect(resolveParallaxIntensity(true)).toBe(1)
    expect(resolveParallaxIntensity("")).toBe(1)
  })

  it("resolveParallaxIntensity：1~10 数字返回档位，越界钳制", () => {
    expect(resolveParallaxIntensity("3")).toBe(3)
    expect(resolveParallaxIntensity(6)).toBe(6)
    expect(resolveParallaxIntensity("10")).toBe(10)
    expect(resolveParallaxIntensity("0.5")).toBe(1)
    expect(resolveParallaxIntensity("99")).toBe(10)
    expect(resolveParallaxIntensity("0")).toBeNull()
    expect(resolveParallaxIntensity("-2")).toBeNull()
  })

  it("resolveParallaxIntensity：off/none/false/非法值返回 null（禁用）", () => {
    expect(resolveParallaxIntensity("off")).toBeNull()
    expect(resolveParallaxIntensity("none")).toBeNull()
    expect(resolveParallaxIntensity("false")).toBeNull()
    expect(resolveParallaxIntensity(false)).toBeNull()
    expect(resolveParallaxIntensity(undefined)).toBeNull()
    expect(resolveParallaxIntensity(null)).toBeNull()
    expect(resolveParallaxIntensity("abc")).toBeNull()
  })
})

describe("scope-mapper 解析与 parallax flag 门控", () => {
  it("页面级 parallax 解析进 frontmatter", () => {
    const { frontmatter } = parsePageAttrs({ [ATTR_PAGE_PARALLAX]: "on" })
    expect(frontmatter.parallax).toBe("on")
    const num = parsePageAttrs({ [ATTR_PAGE_PARALLAX]: "6" })
    expect(num.frontmatter.parallax).toBe("6")
  })

  it("flag 关闭时页面级属性不进模型（解析层裁剪）", () => {
    const original = FEATURE_FLAGS.parallax
    try {
      FEATURE_FLAGS.parallax = false
      const { frontmatter } = parsePageAttrs({ [ATTR_PAGE_PARALLAX]: "on" })
      expect(frontmatter.parallax).toBeUndefined()
    } finally {
      FEATURE_FLAGS.parallax = original
    }
    expect(isFeatureEnabled("parallax")).toBe(true)
  })

  it("透传排除表拦截 parallax 冗余键：显式解析值不被 JSON.parse 二次改写（kebab 与 camel 同键）", () => {
    const { frontmatter } = parsePageAttrs({ [ATTR_PAGE_PARALLAX]: "3" })
    // 透传排除已拦截 custom-slides-parallax 的二次透传，frontmatter.parallax 保持显式解析的字符串值
    expect((frontmatter as Record<string, any>)["parallax"]).toBe("3")
    expect(typeof (frontmatter as Record<string, any>)["parallax"]).toBe("string")
  })
})

describe("standalone 视差运行时与样式", () => {
  const script = getStandaloneClientRuntimeScript()
  const extraStyles = getStandaloneExtraStyles()

  it("standalone 运行时包含视差分节：强度解析、挂类与归零复位", () => {
    expect(script).toContain("setupStandaloneParallax")
    expect(script).toContain("Math.max(1, Math.min(10, Math.round(n)))")
    expect(script).toContain('container.classList.add("slides-parallax")')
    expect(script).toContain('viewport.classList.add("slides-parallax-stage")')
    expect(script).toContain('container.classList.remove("slides-parallax")')
    // 翻页归零复位：每页渲染后重置目标与当前角度
    expect(script).toContain("parallaxRafReset()")
    expect(script).toContain("parallaxTargetRx = 0")
  })

  it("视差 transform 合成包含 zoom 前缀与 rotateX/rotateY 微旋转", () => {
    expect(script).toContain('parallaxZoomPrefix = (zoomScale && zoomScale !== 1) ? "scale(" + zoomScale + ") " : ""')
    expect(script).toMatch(/rotateX\(" \+ parallaxCurRx\.toFixed\(3\) \+ "deg\) rotateY\(" \+ parallaxCurRy\.toFixed\(3\)/)
    expect(script).toContain("parallaxCurRx += (parallaxTargetRx - parallaxCurRx) * 0.12")
  })

  it("视差在 reduced-motion 与触屏设备下自动禁用，转场期间暂停", () => {
    expect(script).toContain('window.matchMedia("(pointer: coarse)").matches')
    expect(script).toMatch(/if \(intensity === null \|\| prefersReducedMotion\(\) \|\| isCoarsePointerDevice\(\)\)/)
    expect(script).toMatch(/if \(!parallaxEnabled \|\| isTransitioning \|\| prefersReducedMotion\(\)\) return;/)
  })

  it("renderSlide 钩子为 typeof 守卫调用，zoom 转场降级按 scale( 判定不误杀视差旋转", () => {
    expect(script).toContain('typeof setupStandaloneParallax === "function"')
    expect(script).toContain('const hasZoomTransform = /scale\\(/.test(container.style.transform || "")')
  })

  it("standalone 样式包含 perspective 景深与 preserve-3d 层叠", () => {
    expect(extraStyles).toContain(".slides-parallax-stage {\n      perspective: 1200px;\n    }")
    expect(extraStyles).toContain(".slides-parallax {\n      transform-style: preserve-3d;\n      will-change: transform;\n    }")
  })

  it("reduced-motion 下视差样式降级且不覆盖 zoom 内联缩放", () => {
    expect(extraStyles).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.slides-parallax \{[\s\S]*?will-change: auto !important;/)
    expect(extraStyles).toContain("transform-style: flat !important;")
    // 不做 transform:none 强制覆盖（避免误杀同页 zoom 缩放）
    const reduceBlock = extraStyles.slice(extraStyles.indexOf("reduced-motion：运行时 JS 已跳过挂类与监听"))
    expect(reduceBlock).not.toContain("transform: none")
  })
})

describe("沙箱视差运行时与样式", () => {
  const sandboxHtml = fs.readFileSync(SANDBOX_PATH, "utf-8")

  it("沙箱具备 parallaxIntensity 计算属性与挂类绑定", () => {
    expect(sandboxHtml).toContain("function resolveParallaxIntensityLocal(raw)")
    expect(sandboxHtml).toContain("const parallaxIntensity = computed(() => {")
    expect(sandboxHtml).toContain('const parallaxClass = computed(() => parallaxIntensity.value !== null ? "slides-parallax" : "")')
    expect(sandboxHtml).toContain("bgMotionClass, parallaxClass, cardStyleClass]")
    expect(sandboxHtml).toContain("'slides-parallax-stage': parallaxIntensity !== null")
  })

  it("沙箱 transform 合成走 contentWrapperStyle 视差分支（zoom 前缀 + 微旋转）", () => {
    expect(sandboxHtml).toContain("parallaxTransform.value || `${parallaxZoomPrefix.value}rotateX(0deg) rotateY(0deg)`")
    expect(sandboxHtml).toContain("transformOrigin: z !== 1 ? \"top left\" : \"center\"")
    expect(sandboxHtml).toContain("rotateX(${parallaxRotateX.value.toFixed(3)}deg) rotateY(${parallaxRotateY.value.toFixed(3)}deg)")
  })

  it("沙箱视差监听仅精确指针设备注册，翻页归零复位", () => {
    expect(sandboxHtml).toContain("if (!isCoarsePointerDevice()) {\n            window.addEventListener(\"mousemove\", onParallaxMouseMove, { passive: true })")
    expect(sandboxHtml).toContain("resetParallaxAngles()")
    expect(sandboxHtml).toContain("parallaxRotateX.value += (parallaxTargetRx - parallaxRotateX.value) * 0.12")
  })

  it("沙箱视差在 reduced-motion / 触屏 / 截图导出下禁用", () => {
    expect(sandboxHtml).toMatch(/if \(isCapturingImages\.value\) return null/)
    expect(sandboxHtml).toMatch(/\(prefers-reduced-motion: reduce\)"\)\.matches\) return null/)
    expect(sandboxHtml).toMatch(/\(pointer: coarse\)"\)\.matches\) return null/)
    // 截图静态化 CSS 兜底
    expect(sandboxHtml).toContain(".is-capturing .slide-content-wrapper.slides-parallax")
  })

  it("沙箱具备同款 perspective 与 preserve-3d 内联 CSS，并包含分层 translateZ 景深", () => {
    expect(sandboxHtml).toContain(".slide-viewport.slides-parallax-stage {\n      perspective: 1200px;\n    }")
    expect(sandboxHtml).toContain(".slide-content-wrapper.slides-parallax {\n      transform-style: preserve-3d;")
    expect(sandboxHtml).toContain("transform: translateZ(-18px);")
    expect(sandboxHtml).toContain("transform: translateZ(18px);")
  })
})

describe("分层 3D 视差景深 (standalone & reduced-motion)", () => {
  const extraStyles = getStandaloneExtraStyles()
  it("standalone 具备前景/背景 translateZ 分层且 reduced-motion 复位归零", () => {
    expect(extraStyles).toContain(".slides-parallax .fact-hero-glow")
    expect(extraStyles).toContain("transform: translateZ(-18px);")
    expect(extraStyles).toContain(".slides-parallax .fact-stat-card")
    expect(extraStyles).toContain("transform: translateZ(18px);")
    expect(extraStyles).toContain("transform: translateZ(0) !important;")
  })
})

describe("UI 入口接线", () => {
  // RF-039：四张页面动效卡拆分至 PageMotionCards.vue，断言目标随实现迁移
  const motionCardsSrc = fs.readFileSync(path.resolve(__dirname, "../src/ui/components/PageMotionCards.vue"), "utf-8")
  const dockViewSrc = fs.readFileSync(path.resolve(__dirname, "../src/ui/dock/SlidesInspectorDockView.vue"), "utf-8")

  it("页面检查器提供视差强度 5 档选择，受 parallax flag 控制", () => {
    expect(motionCardsSrc).toContain("v-if=\"isParallaxEnabled\"")
    expect(motionCardsSrc).toContain("const isParallaxEnabled = computed(() => isFeatureEnabled('parallax'))")
    for (const val of ["'on'", "'3'", "'6'", "'10'"]) {
      expect(motionCardsSrc).toContain(`@click="$emit('update:pageParallax', ${val})"`)
    }
  })

  it("Dock 视图接线页面属性读写与事件回传", () => {
    const dockStateSrc = fs.readFileSync(path.resolve(__dirname, "../src/ui/dock/useDockInspectorState.ts"), "utf-8")
    expect(dockViewSrc).toContain(":page-parallax=\"pageParallax\"")
    expect(dockViewSrc).toContain("@update:page-parallax=\"onParallaxChange\"")
    expect(dockViewSrc).toContain("savePageAttr(ATTR_PAGE_PARALLAX, val)")
    expect(dockStateSrc).toContain("const pageParallax = computed(() => activeBlockAttrs.value[ATTR_PAGE_PARALLAX] || '')")
  })
})
