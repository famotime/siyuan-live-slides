import { describe, expect, it } from "vitest"
import fs from "fs"
import path from "path"
import { parseElementAttrs } from "../src/compiler/scope-mapper"
import { getStandaloneClientRuntimeScript } from "../src/export/standalone-client-runtime"
import { getStandaloneExtraStyles } from "../src/export/styles/standalone-extra-styles"
import { FEATURE_FLAGS, isAnimationEnabled } from "../src/feature-flags/feature-flags"
import { ATTR_ELEM_ANIM } from "../src/types/slides-protocol"

/**
 * P2-4 文本与强调动效小样测试（odo 翻牌滚轮 / marquee 跑马灯）
 * 覆盖：TextEffectKey/EmphasisEffectKey 词表扩充与 flag 门控、预设清单扩充、
 * 双端 CSS（marquee 无缝循环轨道 / odo strip 滚轮 / v-click 抑制 / reduced-motion 静态化）、
 * 双端运行时分支（odo DOM 结构化改造、marquee 轨道装配与多行回退 pulse）、UI 参数面板接线
 */

const SANDBOX_PATH = path.resolve(__dirname, "../public/slides-client/index.html")

describe("词表扩充与 flag 门控", () => {
  it("odo/marquee 纳入词表且默认启用，flag 关闭时解析层裁剪", () => {
    expect(isAnimationEnabled("odo")).toBe(true)
    expect(isAnimationEnabled("marquee")).toBe(true)

    const originalText = FEATURE_FLAGS.elementAnimations.text.effects.odo
    const originalEmphasis = FEATURE_FLAGS.elementAnimations.emphasis.effects.marquee
    try {
      FEATURE_FLAGS.elementAnimations.text.effects.odo = false
      FEATURE_FLAGS.elementAnimations.emphasis.effects.marquee = false
      expect(isAnimationEnabled("odo")).toBe(false)
      expect(isAnimationEnabled("marquee")).toBe(false)
      // flag 关闭时 custom-slides-anim 解析不进模型
      const { anim } = parseElementAttrs({ [ATTR_ELEM_ANIM]: "odo" })
      expect(anim).toBeUndefined()
    } finally {
      FEATURE_FLAGS.elementAnimations.text.effects.odo = originalText
      FEATURE_FLAGS.elementAnimations.emphasis.effects.marquee = originalEmphasis
    }
  })

  it("元素级 anim 属性解析 odo/marquee 进 anim 配置", () => {
    const odo = parseElementAttrs({ [ATTR_ELEM_ANIM]: "odo", "custom-slides-anim-props": JSON.stringify({ duration: 2000 }) })
    expect(odo.anim?.type).toBe("odo")
    expect(odo.anim?.duration).toBe(2000)
    const marquee = parseElementAttrs({ [ATTR_ELEM_ANIM]: "marquee" })
    expect(marquee.anim?.type).toBe("marquee")
  })
})

describe("双端 CSS", () => {
  const extraStyles = getStandaloneExtraStyles()
  const sandboxHtml = fs.readFileSync(SANDBOX_PATH, "utf-8")

  it("marquee 无缝循环轨道：双份拼接 + translateX(0→-50%) 线性循环", () => {
    expect(extraStyles).toContain("@keyframes slidesMarqueeScroll")
    expect(extraStyles).toMatch(/\.slides-marquee-track \{[\s\S]*?animation: slidesMarqueeScroll var\(--anim-duration, 8s\) linear infinite;/)
    expect(extraStyles).toMatch(/\.slides-marquee-track::after \{\s*content: attr\(data-marquee-text\);\s*padding-right: 3em;/)
    expect(extraStyles).toContain(".slides-anim-marquee {\n      overflow: hidden;\n    }")
  })

  it("odo strip 滚轮样式：字符列溢出隐藏 + strip 纵向步进过渡 + 非数字位淡入", () => {
    expect(extraStyles).toContain(".slides-odo-display")
    expect(extraStyles).toMatch(/\.slides-odo-char \{[\s\S]*?height: 1\.25em;[\s\S]*?overflow: hidden;/)
    expect(extraStyles).toMatch(/\.slides-odo-strip \{[\s\S]*?transition: transform var\(--odo-step-ms, 160ms\)/)
    expect(extraStyles).toContain(".slides-odo-char.slides-odo-fadein")
  })

  it("v-click 隐藏态抑制：marquee 并入强调抑制清单且轨道动画同步禁止", () => {
    expect(extraStyles).toMatch(/\.v-click-hidden\.slides-anim-pulse,[\s\S]*?\.v-click-hidden\.slides-anim-marquee \{\s*animation: none !important;\s*opacity: 0 !important;/)
    expect(extraStyles).toContain(".v-click-hidden.slides-anim-marquee .slides-marquee-track {\n      animation: none !important;\n    }")
  })

  it("reduced-motion 静态化降级：跑马灯静止原文、odo 直出终态", () => {
    expect(extraStyles).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.slides-marquee-track \{\s*animation: none !important;\s*transform: none !important;/)
    expect(extraStyles).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.slides-odo-strip \{\s*transition: none !important;/)
  })

  it("沙箱具备同款内联 CSS", () => {
    expect(sandboxHtml).toContain("@keyframes slidesMarqueeScroll")
    expect(sandboxHtml).toContain(".slides-marquee-track::after")
    expect(sandboxHtml).toContain(".slides-odo-strip")
    expect(sandboxHtml).toContain(".v-click-hidden.slides-anim-marquee")
  })
})

describe("双端运行时分支", () => {
  const script = getStandaloneClientRuntimeScript()
  const sandboxHtml = fs.readFileSync(SANDBOX_PATH, "utf-8")

  it("standalone odo 分支：DOM 结构化改造（strip 逐步滚动 + 非数字淡入 + data-anim-original 复位）", () => {
    expect(script).toContain("function runStandaloneOdo(el, text, duration)")
    expect(script).toMatch(/animType === "odo"\) \{[\s\S]*?runStandaloneOdo\(targetEl, odoText, odoDuration\);/)
    expect(script).toMatch(/slides-odo-display/)
    expect(script).toMatch(/translateY\(-" \+ \(cur \* 1\.25\)\.toFixed\(2\) \+ "em\)/)
    expect(script).toMatch(/col\.classList\.add\("slides-odo-fadein"\)/)
  })

  it("standalone marquee 轨道装配：data-marquee-text 写入与 track 类挂载", () => {
    expect(script).toMatch(/animType === "marquee"\) \{[\s\S]*?trackEl\.setAttribute\("data-marquee-text", trackText\);[\s\S]*?trackEl\.classList\.add\("slides-marquee-track"\);/)
  })

  it("standalone 多行块回退 pulse（跑马灯仅单行文本块语义正确）", () => {
    expect(script).toMatch(/if \(animType === "marquee"\) \{\s*const marqueeMd = block\.rawMarkdown \|\| block\.content \|\| "";\s*div\.classList\.add\(marqueeMd\.indexOf\("\\n"\) === -1 \? "slides-anim-marquee" : "slides-anim-pulse"\);/)
  })

  it("沙箱 odo/marquee 分支与 startOdo 取消函数", () => {
    expect(sandboxHtml).toContain("function startOdo(el, fullText, options = {})")
    expect(sandboxHtml).toMatch(/animType !== "countup" && animType !== "typewriter" && animType !== "odo"\) return/)
    expect(sandboxHtml).toMatch(/animType === "odo"\) \{[\s\S]*?const cancel = startOdo\(targetEl, odoText, \{ duration: odoDuration \}\)/)
    expect(sandboxHtml).toMatch(/animType === "marquee"\) \{[\s\S]*?trackEl\.classList\.add\("slides-marquee-track"\)/)
    expect(sandboxHtml).toMatch(/marqueeMd\.includes\("\\n"\) \? "slides-anim-pulse" : "slides-anim-marquee"/)
  })

  it("沙箱 odo 复用 countup 目标元素解析（getAnimTargetEl）", () => {
    expect(sandboxHtml).toContain('if (animType === "countup" || animType === "odo") {')
  })
})

describe("UI 参数面板接线", () => {
  const blockInspectorSrc = fs.readFileSync(path.resolve(__dirname, "../src/ui/components/BlockInspectorSection.vue"), "utf-8")
  const composableSrc = fs.readFileSync(path.resolve(__dirname, "../src/ui/components/useBlockMotionSection.ts"), "utf-8")
  const presetsSrc = fs.readFileSync(path.resolve(__dirname, "../src/ui/components/motion-presets.ts"), "utf-8")
  const protocolSrc = fs.readFileSync(path.resolve(__dirname, "../src/types/slides-protocol.ts"), "utf-8")
  const indexScss = fs.readFileSync(path.resolve(__dirname, "../src/index.scss"), "utf-8")

  it("预设清单扩充：TEXT_PRESETS + odo、EMPHASIS_PRESETS + marquee", () => {
    expect(presetsSrc).toContain("name: 'odo'")
    expect(presetsSrc).toContain("label: '翻牌滚轮'")
    expect(presetsSrc).toContain("name: 'marquee'")
    expect(presetsSrc).toContain("label: '跑马灯'")
  })

  it("Tab 路由与默认效果链覆盖 odo/marquee（词表收口自 feature-flags 单一来源）", () => {
    expect(composableSrc).toContain("const EMPHASIS_ANIMS: string[] = [...EMPHASIS_EFFECT_KEYS]")
    expect(composableSrc).toContain("const TEXT_ANIMS: string[] = [...TEXT_EFFECT_KEYS]")
    expect(composableSrc).toContain("EMPHASIS_ANIMS.includes(anim)")
    expect(composableSrc).toContain("TEXT_ANIMS.includes(anim)")
    expect(composableSrc).toContain("EMPHASIS_EFFECT_KEYS.find(isEffectEnabled) || 'marquee'")
    expect(composableSrc).toContain("TEXT_EFFECT_KEYS.find(isEffectEnabled) || 'odo'")
    // RF-040：舞台徽章文案随试播舞台拆分至 useMotionStage.ts
    const stageSrc = fs.readFileSync(path.resolve(__dirname, "../src/ui/components/useMotionStage.ts"), "utf-8")
    expect(stageSrc).toContain("return `翻牌滚轮 · 耗时${dur}`")
  })

  it("协议词表 TSlideAnimType 覆盖已上线的 odo/marquee（漂移修复）", () => {
    expect(protocolSrc).toContain('export type TSlideAnimType')
    expect(protocolSrc).toContain('"marquee"')
    expect(protocolSrc).toContain('"odo"')
  })

  it("BlockInspectorSection 提供 odo 滚动耗时档位与 marquee 循环周期特化（档位收口至 motion-presets）", () => {
    expect(presetsSrc).toContain("export const MARQUEE_DURATION_OPTIONS = [8000, 12000, 16000]")
    expect(presetsSrc).toContain("export const ODO_DURATION_OPTIONS = [1000, 1500, 2000, 3000]")
    expect(presetsSrc).toContain("export const COUNTUP_DURATION_OPTIONS = [1000, 1500, 2000]")
    expect(presetsSrc).toContain("export const TYPEWRITER_DURATION_OPTIONS = [1000, 1500, 2500]")
    expect(blockInspectorSrc).toContain('v-else-if="currentAnimType === \'odo\'" class="spm-odo-config"')
    expect(blockInspectorSrc).toContain("滚动总耗时")
    expect(blockInspectorSrc).toContain('v-for="d in ODO_DURATION_OPTIONS"')
    expect(blockInspectorSrc).toContain("currentAnimType === 'marquee' ? '循环周期' : '循环时长'")
    expect(blockInspectorSrc).toContain('v-else-if="item.name === \'odo\'" class="mini-text-odo-wrap"')
    expect(blockInspectorSrc).toContain('v-for="d in MARQUEE_DURATION_OPTIONS"')
  })

  it("微缩动画样式覆盖 marquee/odo 预览", () => {
    expect(indexScss).toContain("mini-anim-emphasis-marquee")
    expect(indexScss).toContain("@keyframes miniEmphasisMarquee")
    expect(indexScss).toContain("mini-text-odo-wrap")
    expect(indexScss).toContain("@keyframes miniOdoRoll")
  })
})
