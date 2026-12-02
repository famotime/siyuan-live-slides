import { describe, expect, it } from "vitest"
import fs from "fs"
import path from "path"
import { parseElementAttrs } from "../src/compiler/scope-mapper"
import { getStandaloneClientRuntimeScript } from "../src/export/standalone-client-runtime"
import { getStandaloneExtraStyles } from "../src/export/styles/standalone-extra-styles"
import { ENTRANCE_EFFECT_KEYS, FEATURE_FLAGS, isFeatureEnabled } from "../src/feature-flags/feature-flags"
import {
  ATTR_ELEM_MOTION,
  ATTR_ELEM_MOTION_PATH,
  MOTION_PATH_PRESETS,
  validateMotionPath,
} from "../src/types/slides-protocol"

/**
 * P2-3 CSS Motion Path 元素沿路径运动测试
 * 覆盖：路径字符串校验容错回退（M/m 起始/字符白名单/长度上限）、motionPath flag 门控、
 * motion JSON path 字段透传、双端运行时 offset-path 写入与挂类、组合动画规则
 * （入场预设 × 路径位移逗号叠加）、v-click/reduced-motion 降级、UI 路径输入与预设接线
 */

const SANDBOX_PATH = path.resolve(__dirname, "../public/slides-client/index.html")

describe("路径字符串校验与预设", () => {
  it("validateMotionPath：合法 SVG path 透传", () => {
    expect(validateMotionPath("M0,0 L240,120")).toBe("M0,0 L240,120")
    expect(validateMotionPath(" M0,0 C100,0 100,100 200,100 ")).toBe("M0,0 C100,0 100,100 200,100")
    expect(validateMotionPath("m10,10 q40,-40 80,0 t80,0")).toBe("m10,10 q40,-40 80,0 t80,0")
    expect(validateMotionPath("M0,0 A40,40 0 0,1 80,80 Z")).toBe("M0,0 A40,40 0 0,1 80,80 Z")
  })

  it("validateMotionPath：非法输入容错返回 null（回退常规位置）", () => {
    expect(validateMotionPath(undefined)).toBeNull()
    expect(validateMotionPath(null)).toBeNull()
    expect(validateMotionPath("")).toBeNull()
    expect(validateMotionPath("   ")).toBeNull()
    expect(validateMotionPath("L0,0")).toBeNull()
    expect(validateMotionPath("M0,0 <img src=x onerror=1>")).toBeNull()
    expect(validateMotionPath("M0,0;alert(1)")).toBeNull()
    expect(validateMotionPath("M" + "0".repeat(2100))).toBeNull()
    expect(validateMotionPath(123 as any)).toBeNull()
  })

  it("常用路径预设：直线/弧线/S 曲线均通过校验", () => {
    expect(MOTION_PATH_PRESETS.map(p => p.label)).toEqual(["直线", "弧线", "S 曲线"])
    for (const preset of MOTION_PATH_PRESETS) {
      expect(validateMotionPath(preset.path)).toBe(preset.path)
    }
  })
})

describe("scope-mapper 解析与 motionPath flag 门控", () => {
  it("元素级 motion-path 属性解析进 motionPath 字段", () => {
    const { motionPath } = parseElementAttrs({ [ATTR_ELEM_MOTION_PATH]: "M0,0 L100,100" })
    expect(motionPath).toBe("M0,0 L100,100")
  })

  it("flag 关闭时独立属性不进模型（motion JSON path 字段随 entrance 门控走）", () => {
    const original = FEATURE_FLAGS.motionPath
    try {
      FEATURE_FLAGS.motionPath = false
      const { motionPath } = parseElementAttrs({ [ATTR_ELEM_MOTION_PATH]: "M0,0 L100,100" })
      expect(motionPath).toBeUndefined()
    } finally {
      FEATURE_FLAGS.motionPath = original
    }
    expect(isFeatureEnabled("motionPath")).toBe(true)
  })

  it("motion JSON 内 path 字段经容错透传进 motion 配置（等价来源）", () => {
    const { motion } = parseElementAttrs({
      [ATTR_ELEM_MOTION]: JSON.stringify({ preset: "fade-in", path: "M0,0 Q50,-50 100,100" }),
    })
    expect(motion?.preset).toBe("fade-in")
    expect(motion?.path).toBe("M0,0 Q50,-50 100,100")
  })
})

describe("standalone 运行时与组合动画样式", () => {
  const script = getStandaloneClientRuntimeScript()
  const extraStyles = getStandaloneExtraStyles()

  it("renderBlock 校验并写入内联 offset-path，路径来源兼容 motion JSON 与独立属性", () => {
    expect(script).toContain("function isStandaloneMotionPathValid(raw)")
    expect(script).toContain('const motionPathVal = isStandaloneMotionPathValid((block && block.motion && block.motion.path) || (block && block.motionPath));')
    expect(script).toContain('div.classList.add("slides-motion-path");')
    expect(script).toContain('div.style.offsetPath = \'path("\' + motionPathVal + \'")\';')
  })

  it("校验口径与协议层一致：M/m 起始 + 字符白名单 + 2000 长度上限", () => {
    expect(script).toMatch(/if \(!\/\^\[Mm\]\/\.test\(s\)\) return null;/)
    expect(script).toMatch(/s\.length > 2000\) return null;/)
    expect(script).toMatch(/\^\[MmLlHhVvCcSsQqTtAaZz0-9eE\\s,\.\\-\+\]\+\$/)
  })

  it("为全部 13 个入场预设生成「入场 + 路径位移」逗号组合动画规则", () => {
    expect(extraStyles).toContain("@keyframes slidesMotionPathMove")
    for (const name of ENTRANCE_EFFECT_KEYS) {
      expect(extraStyles).toContain(`.slides-motion-path.slides-motion-${name} {`)
    }
    // fade-in 组合规则同时绑定两个动画（入场 + 路径位移）
    expect(extraStyles).toMatch(/\.slides-motion-path\.slides-motion-fade-in \{\s*animation:\s*slidesMotionFadeIn var\(--motion-duration, 0\.4s\)[\s\S]*?both,\s*slidesMotionPathMove var\(--motion-duration, 0\.45s\)[\s\S]*?both;/)
  })

  it("无入场预设兜底规则、v-click 抑制与 reduced-motion 静态化", () => {
    expect(extraStyles).toMatch(/\/\* 无入场预设兜底：仅路径位移动画 \*\/\s*\.slides-motion-path \{\s*animation: slidesMotionPathMove/)
    expect(extraStyles).toContain(".v-click-hidden.slides-motion-path {\n      animation: none !important;\n    }")
    expect(extraStyles).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.slides-motion-path \{\s*animation: none !important;\s*offset-path: none !important;/)
  })

  it("路径动画时长复用 --motion-duration 并接入 stagger 延迟公式", () => {
    expect(extraStyles).toMatch(/slidesMotionPathMove var\(--motion-duration, 0\.45s\) cubic-bezier\(0\.16, 1, 0\.3, 1\) calc\(var\(--motion-delay, 0s\) \+ var\(--stagger-i, 0\) \* var\(--stagger-step, 0ms\)\) both/)
  })
})

describe("沙箱运行时与样式", () => {
  const sandboxHtml = fs.readFileSync(SANDBOX_PATH, "utf-8")

  it("沙箱校验函数、挂类与 offset-path 内联样式与 standalone 同构", () => {
    expect(sandboxHtml).toContain("function resolveSandboxMotionPath(raw)")
    expect(sandboxHtml).toContain('(block.motion && block.motion.path) || block.motionPath')
    expect(sandboxHtml).toContain('classes.push("slides-motion-path")')
    expect(sandboxHtml).toContain('style["offset-path"] = `path("${motionPathVal}")`')
  })

  it("沙箱具备 13 条组合规则与兜底/抑制/降级 CSS", () => {
    expect(sandboxHtml).toContain("@keyframes slidesMotionPathMove")
    const combined = sandboxHtml.match(/\.slides-motion-path\.slides-motion-[a-z-]+ \{/g) || []
    expect(combined.length).toBe(13)
    expect(sandboxHtml).toContain("/* 无入场预设兜底：仅路径位移动画 */")
    expect(sandboxHtml).toContain(".v-click-hidden.slides-motion-path {")
    expect(sandboxHtml).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.slides-motion-path \{\s*animation: none !important;\s*offset-path: none !important;/)
  })

  it("沙箱路径挂类遵循 v-click 可见性判定", () => {
    expect(sandboxHtml).toMatch(/motionPathRaw && resolveSandboxMotionPath\(motionPathRaw\) && \(!block\.clicks \|\| getBlockClickClass\(block\) === "v-click-visible"\)/)
  })
})

describe("UI 路径输入与接线", () => {
  const blockInspectorSrc = fs.readFileSync(path.resolve(__dirname, "../src/ui/components/BlockInspectorSection.vue"), "utf-8")
  const dockViewSrc = fs.readFileSync(path.resolve(__dirname, "../src/ui/dock/SlidesInspectorDockView.vue"), "utf-8")
  const activeBlockStateSrc = fs.readFileSync(path.resolve(__dirname, "../src/ui/dock/useActiveBlockState.ts"), "utf-8")

  it("BlockInspectorSection 提供路径输入框与常用预设快捷 chips", () => {
    expect(blockInspectorSrc).toContain("v-if=\"isMotionPathEnabled\"")
    expect(blockInspectorSrc).toContain("路径运动 (Motion Path)")
    expect(blockInspectorSrc).toContain('@click="updateMotionPath(preset.path)"')
    expect(blockInspectorSrc).toContain('@click="updateMotionPath(\'\')"')
    expect(blockInspectorSrc).toContain('@change="updateMotionPath(($event.target as HTMLInputElement).value)"')
    expect(blockInspectorSrc).toContain('placeholder="SVG 路径，如 M0,0 C100,0 100,100 200,100"')
  })

  it("useBlockMotionSection 路径随 motion JSON 持久化且预设/时长变更不丢失路径", () => {
    const composableSrc = fs.readFileSync(path.resolve(__dirname, "../src/ui/components/useBlockMotionSection.ts"), "utf-8")
    expect(composableSrc).toContain("const isMotionPathEnabled = computed(() => isFeatureEnabled('motionPath'))")
    expect(composableSrc).toContain("const currentMotionPath = computed(() => parsedMotion.value?.path || '')")
    expect(composableSrc).toContain("if (trimmedPath) payload.path = trimmedPath")
    expect(composableSrc).toContain("function updateMotionPath(path: string)")
    // emitMotionChange 保留 path 参数位
    expect(composableSrc).toContain("function emitMotionChange(preset: string, duration: number, delay: number, path?: string)")
  })

  it("活动块状态派生独立 motion-path 属性读取并接入 Dock 传参", () => {
    expect(activeBlockStateSrc).toContain("ATTR_ELEM_MOTION_PATH")
    expect(activeBlockStateSrc).toContain("const elemMotionPath = computed(() => {")
    expect(dockViewSrc).toContain(":elem-motion-path=\"elemMotionPath\"")
    expect(dockViewSrc).toContain("elemMotionPath,")
  })
})

describe("静态端降级口径与 Timeline 路径联动", () => {
  it("静态/PDF 端不写入 offset-path（回退常规位置，开放问题决议）", () => {
    const staticRendererSrc = fs.readFileSync(path.resolve(__dirname, "../src/export/slide-layout-renderer.ts"), "utf-8")
    expect(staticRendererSrc).not.toContain("offset-path")
    expect(staticRendererSrc).not.toContain("slides-motion-path")
  })

  it("Timeline 版式联动 Motion Path：节点徽标顺延入轨且沙箱绑定 getBlockMotionStyle", async () => {
    const { getSharedLayoutStyles } = await import("../src/export/styles/shared-layout-styles")
    const layoutCss = getSharedLayoutStyles()
    const runtimeScript = getStandaloneClientRuntimeScript()
    const sandboxHtml = fs.readFileSync(SANDBOX_PATH, "utf-8")

    expect(layoutCss).toContain(".timeline-step-item--has-motion-path .timeline-node-badge")
    expect(layoutCss).toContain("slidesTimelineNodeTravel")
    expect(runtimeScript).toContain("timeline-step-item--has-motion-path")
    expect(sandboxHtml).toContain("timeline-step-item--has-motion-path")
    expect(sandboxHtml).toContain(':style="getBlockMotionStyle(block)"')
  })
})
