import { describe, expect, it } from "vitest"
import fs from "fs"
import path from "path"
import { getStandaloneClientRuntimeScript } from "../src/export/standalone-client-runtime"
import { getCoreStateSection } from "../src/export/standalone-runtime-sections/core-state"
import { getOverviewDomSection } from "../src/export/standalone-runtime-sections/overview-dom"
import { getNavigationHelpersSection } from "../src/export/standalone-runtime-sections/navigation-helpers"
import { getBlockRenderingSection } from "../src/export/standalone-runtime-sections/block-rendering"
import { getSlideAnimationsSection } from "../src/export/standalone-runtime-sections/slide-animations"
import { getSlideRenderingSection } from "../src/export/standalone-runtime-sections/slide-rendering"
import { getAnnotationSection } from "../src/export/standalone-runtime-sections/annotation"
import { getParallaxSection } from "../src/export/standalone-runtime-sections/parallax"
import { getRemoteSection } from "../src/export/standalone-runtime-sections/remote"
import { getLightboxSection } from "../src/export/standalone-runtime-sections/lightbox"
import { getJumpBadgeSection } from "../src/export/standalone-runtime-sections/jump-badge"
import { getOverviewLayerSection } from "../src/export/standalone-runtime-sections/overview-layer"
import { getKeyboardScrollInitSection } from "../src/export/standalone-runtime-sections/keyboard-scroll-init"
import { FEATURE_FLAGS, isFeatureEnabled } from "../src/feature-flags/feature-flags"

/**
 * RF-018 快照基线测试：分节拆分后的运行时输出必须与拆分前完全一致（字节级）。
 * 基线文件由拆分前的 getStandaloneClientRuntimeScript() 输出固化生成。
 * P1-4 起：放映批注分节受 annotation 构建期开关条件拼装（默认开启）。
 * P2-1 起：3D 视差分节受 parallax 构建期开关条件拼装（默认开启）。
 * P2-5 起：手机遥控客户端分节受 remote 构建期开关条件拼装（默认开启）。
 */

const BASELINE_PATH = path.join(__dirname, "__fixtures__", "standalone-runtime-baseline.txt")

function readBaseline(): string {
  return fs.readFileSync(BASELINE_PATH, "utf8")
}

/** 与 getStandaloneClientRuntimeScript 相同的分节清单（默认 flag 状态下含批注/视差/遥控分节） */
function getSectionList(): string[] {
  return [
    getCoreStateSection(),
    getOverviewDomSection(),
    getNavigationHelpersSection(),
    getBlockRenderingSection(),
    getSlideAnimationsSection(),
    getSlideRenderingSection(),
    ...(FEATURE_FLAGS.annotation ? [getAnnotationSection()] : []),
    ...(FEATURE_FLAGS.parallax ? [getParallaxSection()] : []),
    ...(FEATURE_FLAGS.remote ? [getRemoteSection()] : []),
    getLightboxSection(),
    getJumpBadgeSection(),
    getOverviewLayerSection(),
    getKeyboardScrollInitSection(),
  ]
}

describe("standalone client runtime 分节拼装 (RF-018)", () => {
  it("完整输出应与拆分前基线字节级一致", () => {
    if (process.env.UPDATE_BASELINE) {
      fs.writeFileSync(BASELINE_PATH, getStandaloneClientRuntimeScript(), "utf8")
    }
    expect(getStandaloneClientRuntimeScript()).toBe(readBaseline())
  })

  it("导出的完整运行时脚本必须语法完全合法且可通过 new Function 解析", () => {
    const script = getStandaloneClientRuntimeScript()
    const ts = require("typescript")
    const sf = ts.createSourceFile("test.js", script, ts.ScriptTarget.ES2020, true)
    if (sf.parseDiagnostics.length > 0) {
      const lines = script.split("\n")
      for (const d of sf.parseDiagnostics) {
        const { line, character } = sf.getLineAndCharacterOfPosition(d.start)
        console.log(`Line ${line + 1}:${character + 1} - ${d.messageText}`)
        console.log("  Content:", lines[line])
      }
    }
    expect(sf.parseDiagnostics.length).toBe(0)
    // eslint-disable-next-line no-new-func -- 运行时脚本语法可解析性守卫
    expect(() => new Function(script)).not.toThrow()
  })

  it("各功能分节均应为非空字符串", () => {
    const sections = getSectionList()
    expect(sections.length).toBe(13)
    for (const section of sections) {
      expect(typeof section).toBe("string")
      expect(section.length).toBeGreaterThan(0)
    }
  })

  it("分节按序拼接应还原完整输出", () => {
    const joined = getSectionList().join("")
    expect(joined).toBe(getStandaloneClientRuntimeScript())
  })

  it("annotation 开关关闭时批注分节不拼装（键位与 canvas 不注册）", () => {
    const original = FEATURE_FLAGS.annotation
    try {
      FEATURE_FLAGS.annotation = false
      const script = getStandaloneClientRuntimeScript()
      expect(script).not.toContain(getAnnotationSection())
      expect(script).not.toContain("slides-laser")
      expect(script).not.toContain("SLIDES_PEN_COLORS")
      // 其余分节不受影响：翻页钩子为 typeof 守卫调用
      expect(script).toContain("typeof onStandalonePageRendered === \"function\"")
      expect(script).toContain("typeof clearScreenShield === \"function\"")
    } finally {
      FEATURE_FLAGS.annotation = original
    }
  })

  it("parallax 开关关闭时视差分节不拼装（renderSlide 钩子 typeof 守卫安全降级）", () => {
    const original = FEATURE_FLAGS.parallax
    try {
      FEATURE_FLAGS.parallax = false
      const script = getStandaloneClientRuntimeScript()
      expect(script).not.toContain(getParallaxSection())
      expect(script).not.toContain("parallaxTargetRx")
      expect(script).not.toContain("isCoarsePointerDevice")
      // renderSlide 钩子仍为 typeof 守卫调用
      expect(script).toContain("typeof setupStandaloneParallax === \"function\"")
    } finally {
      FEATURE_FLAGS.parallax = original
    }
    expect(isFeatureEnabled("parallax")).toBe(true)
  })

  it("remote 开关关闭时遥控分节不拼装（M 键配对与 SSE 客户端不注册）", () => {
    const original = FEATURE_FLAGS.remote
    try {
      FEATURE_FLAGS.remote = false
      const script = getStandaloneClientRuntimeScript()
      expect(script).not.toContain(getRemoteSection())
      expect(script).not.toContain("remoteEventSource")
      // renderSlide 状态上报钩子仍为 typeof 守卫调用
      expect(script).toContain("typeof onRemotePageChanged === \"function\"")
    } finally {
      FEATURE_FLAGS.remote = original
    }
    expect(isFeatureEnabled("remote")).toBe(true)
  })

  it("block-rendering 分节的 cleanInlineKramdownStandalone 与 formatInlineStandalone 应正确处理带 IAL 的图片", () => {
    const code = getBlockRenderingSection()
    const factory = new Function(`
      ${code}
      return { cleanInlineKramdownStandalone, formatInlineStandalone, BLOCK_MD_IMG_RE, extractCleanImageUrlStandalone }
    `)
    const { cleanInlineKramdownStandalone, formatInlineStandalone, BLOCK_MD_IMG_RE, extractCleanImageUrlStandalone } = factory()

    const resized = '![image](assets/shot(1).png){: style="width: 344px;"}'
    expect(cleanInlineKramdownStandalone(resized)).toBe("![image](assets/shot(1).png)")
    const html = formatInlineStandalone(resized)
    expect(html).toContain('<img alt="image" src="assets/shot(1).png" class="slide-inline-img" />')
    expect(html).not.toContain("!<a")
    expect(BLOCK_MD_IMG_RE.test(resized)).toBe(true)
    expect(extractCleanImageUrlStandalone('assets/a.png "title"')).toBe("assets/a.png")
  })
})
