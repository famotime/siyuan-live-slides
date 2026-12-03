import { describe, expect, it } from "vitest"
import fs from "fs"
import path from "path"
import { parsePageAttrs, parseDocumentConfig } from "../src/compiler/scope-mapper"
import { getStandaloneClientRuntimeScript } from "../src/export/standalone-client-runtime"
import { getStandaloneExtraStyles } from "../src/export/styles/standalone-extra-styles"
import {
  FEATURE_FLAGS,
  isFeatureEnabled,
} from "../src/feature-flags/feature-flags"
import {
  ATTR_DOC_BG_MOTION,
  ATTR_PAGE_BG_KENBURNS,
  ATTR_PAGE_BG_MOTION,
  BG_MOTION_PRESETS,
  resolveBgKenburns,
  resolveBgMotion,
} from "../src/types/slides-protocol"

/**
 * P1-2 动态背景预设（aurora/grain/snow/grid-flow）+ Ken Burns 背景推拉测试
 * 覆盖：取值解析与容错、bgMotion flag 门控（关闭时属性不进模型）、透传排除、
 * 双端挂类运行时、4 套动效 keyframes 与 Ken Burns CSS、reduced-motion/截图静态化
 */

const SANDBOX_PATH = path.resolve(__dirname, "../public/slides-client/index.html")

describe("动态背景取值解析", () => {
  it("resolveBgMotion 词表四预设有效，none/未知/空值返回 null", () => {
    for (const preset of BG_MOTION_PRESETS) {
      expect(resolveBgMotion(preset)).toBe(preset)
    }
    expect(resolveBgMotion("none")).toBeNull()
    expect(resolveBgMotion("off")).toBeNull()
    expect(resolveBgMotion("false")).toBeNull()
    expect(resolveBgMotion("")).toBeNull()
    expect(resolveBgMotion("matrix")).toBeNull()
    expect(resolveBgMotion(undefined)).toBeNull()
    expect(resolveBgMotion(" Aurora ")).toBe("aurora")
  })

  it("resolveBgKenburns 仅 in/out 有效", () => {
    expect(resolveBgKenburns("in")).toBe("in")
    expect(resolveBgKenburns("out")).toBe("out")
    expect(resolveBgKenburns("IN")).toBe("in")
    expect(resolveBgKenburns("zoom")).toBeNull()
    expect(resolveBgKenburns("")).toBeNull()
  })
})

describe("scope-mapper 解析与 bgMotion flag 门控", () => {
  it("页面级 bg-motion / bg-kenburns 解析进 frontmatter", () => {
    const { frontmatter } = parsePageAttrs({
      [ATTR_PAGE_BG_MOTION]: "aurora",
      [ATTR_PAGE_BG_KENBURNS]: "in",
    })
    expect(frontmatter.bgMotion).toBe("aurora")
    expect(frontmatter.bgKenburns).toBe("in")
  })

  it("flag 关闭时页面级属性不进模型（UI 与解析双重裁剪）", () => {
    const original = FEATURE_FLAGS.bgMotion
    try {
      FEATURE_FLAGS.bgMotion = false
      const { frontmatter } = parsePageAttrs({
        [ATTR_PAGE_BG_MOTION]: "snow",
        [ATTR_PAGE_BG_KENBURNS]: "out",
      })
      expect(frontmatter.bgMotion).toBeUndefined()
      expect(frontmatter.bgKenburns).toBeUndefined()
    } finally {
      FEATURE_FLAGS.bgMotion = original
    }
    expect(isFeatureEnabled("bgMotion")).toBe(true)
  })

  it("显式解析后经透传排除表不再产出 bg-motion/bg-kenburns 冗余键", () => {
    const { frontmatter } = parsePageAttrs({
      [ATTR_PAGE_BG_MOTION]: "grain",
      [ATTR_PAGE_BG_KENBURNS]: "out",
    })
    expect((frontmatter as Record<string, any>)["bg-motion"]).toBeUndefined()
    expect((frontmatter as Record<string, any>)["bg-kenburns"]).toBeUndefined()
  })

  it("文档级默认 bg-motion 解析进 config.bgMotion 且受 flag 门控", () => {
    const withDoc = parseDocumentConfig({ [ATTR_DOC_BG_MOTION]: "grid-flow" })
    expect(withDoc.bgMotion).toBe("grid-flow")

    const original = FEATURE_FLAGS.bgMotion
    try {
      FEATURE_FLAGS.bgMotion = false
      const gated = parseDocumentConfig({ [ATTR_DOC_BG_MOTION]: "grid-flow" })
      expect(gated.bgMotion).toBe("")
    } finally {
      FEATURE_FLAGS.bgMotion = original
    }
  })

  it("未设置时文档级 bgMotion 为空串", () => {
    expect(parseDocumentConfig({}).bgMotion).toBe("")
  })
})

describe("双端运行时挂类与样式", () => {
  const script = getStandaloneClientRuntimeScript()
  const extraStyles = getStandaloneExtraStyles()
  const sandboxHtml = fs.readFileSync(SANDBOX_PATH, "utf-8")

  it("standalone 运行时按 frontmatter/config 挂背景动效类，Ken Burns 仅图片背景生效", () => {
    expect(script).toContain('const bgMotionRaw = String(slide.frontmatter?.bgMotion || (data.config && data.config.bgMotion) || "")')
    expect(script).toContain('["aurora", "grain", "snow", "grid-flow"].indexOf(bgMotionRaw) !== -1')
    expect(script).toContain('container.classList.add("slides-bg-motion-" + bgMotionVal)')
    expect(script).toContain('/^(http|\\/|data:|assets\\/)/.test(slideBg)')
    expect(script).toContain('container.classList.add("slides-bg-kenburns-" + bgKbVal)')
  })

  it("standalone 样式包含 4 套背景动效 keyframes 与伪元素动效层", () => {
    expect(extraStyles).toContain("@keyframes slidesBgAuroraDrift")
    expect(extraStyles).toContain("@keyframes slidesBgGrainJitter")
    expect(extraStyles).toContain("@keyframes slidesBgSnowFall")
    expect(extraStyles).toContain("@keyframes slidesBgGridFlow")
    expect(extraStyles).toContain(".slides-bg-motion-aurora::after")
    expect(extraStyles).toContain(".slides-bg-motion-grain::after")
    expect(extraStyles).toContain(".slides-bg-motion-snow::after")
    expect(extraStyles).toContain(".slides-bg-motion-grid-flow::after")
    // grain 颗粒使用 SVG feTurbulence 灰度高对比噪声 data-URL 平铺 + steps(1, end) 帧跳（无 canvas 常驻）
    expect(extraStyles).toContain("feTurbulence")
    expect(extraStyles).toContain("feColorMatrix")
    expect(extraStyles).toContain("steps(1, end)")
  })

  it("Ken Burns 经 ::before background:inherit 缩放背景图层，24s 缓速往返", () => {
    expect(extraStyles).toContain("@keyframes slidesBgKenburnsIn")
    expect(extraStyles).toContain("@keyframes slidesBgKenburnsOut")
    expect(extraStyles).toContain("background: inherit;")
    expect(extraStyles).toMatch(/\.slides-bg-kenburns-in::before,[\s\S]*?\.slides-bg-kenburns-out::before \{[\s\S]*?animation: slidesBgKenburns 24s cubic-bezier\(0\.3, 0\.1, 0\.3, 1\) infinite alternate;/)
  })

  it("reduced-motion 下动态背景与推拉全部静态化", () => {
    expect(extraStyles).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.slides-bg-motion-aurora::after,[\s\S]*?\.slides-bg-kenburns-out::before \{[\s\S]*?animation: none !important;/)
    expect(extraStyles).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.slides-bg-kenburns-out::before \{\s*transform: none !important;/)
  })

  it("沙箱具备同款内联 CSS、bgMotionClass 计算属性与截图静态化", () => {
    expect(sandboxHtml).toContain("const bgMotionClass = computed(() => {")
    expect(sandboxHtml).toContain('"slides-bg-motion-" + motion')
    expect(sandboxHtml).toContain('"slides-bg-kenburns-" + kbRaw')
    expect(sandboxHtml).toContain("@keyframes slidesBgAuroraDrift")
    expect(sandboxHtml).toContain("@keyframes slidesBgGrainJitter")
    expect(sandboxHtml).toContain("feColorMatrix")
    expect(sandboxHtml).toContain("steps(1, end)")
    expect(sandboxHtml).toContain("@keyframes slidesBgKenburnsOut")
    // 沙箱 Ken Burns 挂于 .slide-content-wrapper，需同步承载 backgroundImage 供 ::before background:inherit 继承
    expect(sandboxHtml).toMatch(/contentWrapperStyle[\s\S]*?isImageBackgroundUrl\(bgRaw\)[\s\S]*?base\.backgroundImage\s*=/)
    // 图片导出（isCapturingImages）静态化
    expect(sandboxHtml).toMatch(/\.is-capturing \.slides-bg-motion-aurora::after,[\s\S]*?\.is-capturing \.slides-bg-kenburns-out::before \{/)
  })

  it("snow 飘雪采用多组互质平铺尺寸与视差微摆关键帧，双端保持一致", () => {
    const extractSnowBlock = (css: string) => {
      const m = css.match(/\.slides-bg-motion-snow::after\s*\{[\s\S]*?@keyframes slidesBgSnowFall\s*\{[\s\S]*?\n\s*\}/)
      return m ? m[0].replace(/\r\n/g, "\n").trim() : ""
    }
    const standaloneSnow = extractSnowBlock(extraStyles)
    const sandboxSnow = extractSnowBlock(sandboxHtml)
    expect(standaloneSnow).toBeTruthy()
    expect(sandboxSnow).toBe(standaloneSnow)

    const sizeMatch = standaloneSnow.match(/background-size:\s*([^;]+);/)
    expect(sizeMatch).not.toBeNull()
    const tileSizes = sizeMatch![1].split(",").map((s) => s.trim())
    // 至少 12 层雪粒子且平铺尺寸各不相同（打破单一网格周期重复）
    expect(tileSizes.length).toBeGreaterThanOrEqual(12)
    expect(new Set(tileSizes).size).toBe(tileSizes.length)

    // 关键帧终态应包含不同纵横位移实现视差下落与微风摆动
    const endMatch = standaloneSnow.match(/100%\s*\{\s*background-position:\s*([^;]+);/)
    expect(endMatch).not.toBeNull()
    const endPositions = endMatch![1].split(",").map((s) => s.trim())
    expect(endPositions.length).toBe(tileSizes.length)
    expect(new Set(endPositions).size).toBe(tileSizes.length)
  })

  it("沙箱背景层负 z-index 叠加不干扰蒙版层（伪元素层分配 ::before 供推拉 / ::after 供动效）", () => {
    expect(sandboxHtml).toContain(".slides-bg-kenburns-in::before")
    expect(sandboxHtml).toContain(".slides-bg-motion-snow::after")
    expect(sandboxHtml).not.toContain(".slides-bg-motion-aurora::before")
  })

  it("双端支持页面不可见与编辑态失焦节能暂停（slides-bg-paused）", () => {
    expect(extraStyles).toContain(".slides-bg-paused .slides-bg-motion-aurora::after")
    expect(extraStyles).toContain("animation-play-state: paused !important;")
    expect(script).toContain("function syncStandaloneBgMotionPause()")
    expect(script).toContain('document.addEventListener("visibilitychange", syncStandaloneBgMotionPause)')
    expect(sandboxHtml).toContain(".slides-bg-paused .slides-bg-motion-aurora::after")
    expect(sandboxHtml).toContain("function syncBgMotionEnergySaving()")
    expect(sandboxHtml).toContain("config.value?.pauseBgMotionOnEdit")
  })
})

describe("UI 入口接线", () => {
  // RF-039：四张页面动效卡拆分至 PageMotionCards.vue，断言目标随实现迁移
  const motionCardsSrc = fs.readFileSync(path.resolve(__dirname, "../src/ui/components/PageMotionCards.vue"), "utf-8")
  const dockViewSrc = fs.readFileSync(path.resolve(__dirname, "../src/ui/dock/SlidesInspectorDockView.vue"), "utf-8")

  it("页面检查器提供动态背景 4 预设 + 关闭与推拉开关，受 bgMotion flag 控制", () => {
    expect(motionCardsSrc).toContain("v-if=\"isBgMotionEnabled\"")
    expect(motionCardsSrc).toContain("const isBgMotionEnabled = computed(() => isFeatureEnabled('bgMotion'))")
    for (const preset of ["aurora", "grain", "snow", "grid-flow"]) {
      expect(motionCardsSrc).toContain(`'${preset}'`)
    }
    expect(motionCardsSrc).toContain("@click=\"$emit('update:pageBgKenburns', 'in')\"")
    expect(motionCardsSrc).toContain("@click=\"$emit('update:pageBgKenburns', 'out')\"")
  })

  it("Dock 视图接线页面属性读写与事件回传", () => {
    expect(dockViewSrc).toContain(":page-bg-motion=\"pageBgMotion\"")
    expect(dockViewSrc).toContain(":page-bg-kenburns=\"pageBgKenburns\"")
    expect(dockViewSrc).toContain("@update:page-bg-motion=\"onBgMotionChange\"")
    expect(dockViewSrc).toContain("savePageAttr(ATTR_PAGE_BG_MOTION, val)")
    expect(dockViewSrc).toContain("savePageAttr(ATTR_PAGE_BG_KENBURNS, val)")
  })
})
