import { describe, expect, it } from "vitest"
import fs from "fs"
import path from "path"
import { getStandaloneClientRuntimeScript } from "../src/export/standalone-client-runtime"
import { getStandaloneExtraStyles } from "../src/export/styles/standalone-extra-styles"
import { convertBlockToHtml } from "../src/export/markdown-renderer"
import { MOTION_PRESETS } from "../src/ui/components/motion-presets"
import {
  ENTRANCE_EFFECT_KEYS,
  FEATURE_FLAGS,
  isAnimationEnabled,
} from "../src/feature-flags/feature-flags"
import type { ISlidesBlockItem } from "../src/types/slides-protocol"

/**
 * P1-6 SVG draw 描线入场测试
 * 覆盖：EntranceEffectKey 词表、预设 UI、双端 CSS（描线 dashoffset 动画 + v-click 抑制 + reduced-motion）、
 * 双端运行时 getTotalLength 准备与无描边回退 fade-in
 */

const SANDBOX_PATH = path.resolve(__dirname, "../public/slides-client/index.html")

describe("draw 入场预设词表与 flag 门控", () => {
  it("EntranceEffectKey 词表包含 draw 且默认开启", () => {
    expect(ENTRANCE_EFFECT_KEYS).toContain("draw")
    expect(FEATURE_FLAGS.elementAnimations.entrance.effects["draw"]).toBe(true)
    expect(isAnimationEnabled("draw")).toBe(true)
  })

  it("flag 单独关闭 draw 后 isAnimationEnabled 返回 false（UI 预设隐藏）", () => {
    const original = FEATURE_FLAGS.elementAnimations.entrance.effects["draw"]
    try {
      FEATURE_FLAGS.elementAnimations.entrance.effects["draw"] = false
      expect(isAnimationEnabled("draw")).toBe(false)
      expect(isAnimationEnabled("slide-up")).toBe(true)
    } finally {
      FEATURE_FLAGS.elementAnimations.entrance.effects["draw"] = original
    }
  })

  it("MOTION_PRESETS 包含描线预设（中文 label/desc）", () => {
    const draw = MOTION_PRESETS.find(p => p.name === "draw")
    expect(draw).toBeDefined()
    expect(draw?.label).toBe("描线")
    expect(draw?.desc).toContain("SVG")
  })

  it("motion preset=draw 的块经 convertBlockToHtml 输出 slides-motion-draw 类", () => {
    const block: ISlidesBlockItem = {
      id: "svg-block",
      type: "html",
      content: "<svg><path d='M0 0 L100 100'/></svg>",
      rawMarkdown: "<svg><path d='M0 0 L100 100'/></svg>",
      motion: { preset: "draw" },
    }
    const html = convertBlockToHtml(block)
    expect(html).toContain("slides-motion-draw")
  })
})

describe("draw 双端样式与运行时准备", () => {
  const script = getStandaloneClientRuntimeScript()
  const extraStyles = getStandaloneExtraStyles()
  const sandboxHtml = fs.readFileSync(SANDBOX_PATH, "utf-8")

  it("standalone 样式包含描线 dashoffset 动画与 v-click 隐藏态抑制", () => {
    expect(extraStyles).toContain("@keyframes slidesMotionDraw")
    expect(extraStyles).toContain("stroke-dasharray: var(--len, 1200) var(--len, 1200);")
    expect(extraStyles).toContain("stroke-dashoffset: var(--len, 1200);")
    expect(extraStyles).toContain(".slides-motion-draw svg :is(path, circle, line, polyline, rect, ellipse, polygon)")
    expect(extraStyles).toMatch(/\.v-click-hidden\.slides-motion-draw svg :is\([^)]*\),\s*\.v-click-hidden \.slides-motion-draw/)
  })

  it("standalone 运行时包含 getTotalLength 准备与无描边回退 fade-in", () => {
    expect(script).toContain('const drawNodes = container.querySelectorAll(".slides-motion-draw")')
    expect(script).toContain("shape.getTotalLength()")
    expect(script).toContain('shape.style.setProperty("--len", String(Math.ceil(len)))')
    expect(script).toContain("if (!isFinite(len) || len <= 0) len = 1200;")
    expect(script).toContain('node.classList.remove("slides-motion-draw")')
    expect(script).toContain('node.classList.add("slides-motion-fade-in")')
  })

  it("沙箱内联 CSS 与 triggerSlideAnimations 具备同款描线编排", () => {
    expect(sandboxHtml).toContain("@keyframes slidesMotionDraw")
    expect(sandboxHtml).toContain("function prepareDrawMotion(rootEl)")
    expect(sandboxHtml).toContain("prepareDrawMotion(container)")
    expect(sandboxHtml).toContain('node.querySelectorAll("svg path, svg circle, svg line, svg polyline, svg rect, svg ellipse, svg polygon")')
    expect(sandboxHtml).toContain('node.classList.add("slides-motion-fade-in")')
  })

  it("双端 reduced-motion 下描线呈现完整终态", () => {
    const reducedRule = /\.slides-motion-draw svg :is\(path, circle, line, polyline, rect, ellipse, polygon\) \{\s*animation: none !important;\s*stroke-dasharray: none !important;\s*stroke-dashoffset: 0 !important;/
    expect(extraStyles).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.slides-motion-draw/)
    expect(extraStyles).toMatch(reducedRule)
    expect(sandboxHtml).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.slides-motion-draw/)
    expect(sandboxHtml).toMatch(reducedRule)
  })
})
