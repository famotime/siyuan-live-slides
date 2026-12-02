import { describe, expect, it } from "vitest"
import fs from "fs"
import path from "path"
import { ENTRANCE_EFFECT_KEYS, EMPHASIS_EFFECT_KEYS } from "../src/feature-flags/feature-flags"
import { getStandaloneExtraStyles } from "../src/export/styles/standalone-extra-styles"

const SANDBOX_HTML_PATH = path.resolve(__dirname, "../public/slides-client/index.html")
const TRANSITION_SELECTOR_PATH = path.resolve(__dirname, "../src/ui/components/TransitionSelector.vue")
const INDEX_SCSS_PATH = path.resolve(__dirname, "../src/index.scss")

const TRANSITION_NAMES = [
  "fade",
  "slide-left",
  "slide-up",
  "slide-right",
  "zoom",
  "dip",
  "flash",
  "dissolve",
  "inkwash",
  "wipe",
] as const

/** 提取所有 @media (prefers-reduced-motion: reduce) { ... } 块内文本 */
function extractReducedMotionBlocks(css: string): string {
  const blocks: string[] = []
  const marker = "@media (prefers-reduced-motion: reduce)"
  let idx = css.indexOf(marker)
  while (idx !== -1) {
    const openBrace = css.indexOf("{", idx)
    if (openBrace === -1) break
    let depth = 1
    let pos = openBrace + 1
    while (pos < css.length && depth > 0) {
      if (css[pos] === "{") depth++
      else if (css[pos] === "}") depth--
      pos++
    }
    blocks.push(css.slice(openBrace + 1, pos - 1))
    idx = css.indexOf(marker, pos)
  }
  return blocks.join("\n")
}

describe("prefers-reduced-motion 全量无障碍降级覆盖 (P0-1)", () => {
  const standaloneCss = getStandaloneExtraStyles()
  const standaloneReduced = extractReducedMotionBlocks(standaloneCss)
  const sandboxHtml = fs.readFileSync(SANDBOX_HTML_PATH, "utf8")
  const sandboxReduced = extractReducedMotionBlocks(sandboxHtml)

  it("standalone 与沙箱端均覆盖全部 13 种入场预设的 reduced-motion 降级", () => {
    for (const key of ENTRANCE_EFFECT_KEYS) {
      const cls = `.slides-motion-${key}`
      expect(standaloneReduced, `standalone 缺少 ${cls}`).toContain(cls)
      expect(sandboxReduced, `沙箱缺少 ${cls}`).toContain(cls)
    }
  })

  it("standalone 与沙箱端均覆盖全部强调与文本动效的 reduced-motion 降级", () => {
    for (const key of EMPHASIS_EFFECT_KEYS) {
      const cls = key === "marquee" ? ".slides-marquee-track" : `.slides-anim-${key}`
      expect(standaloneReduced, `standalone 缺少 ${cls}`).toContain(cls)
      expect(sandboxReduced, `沙箱缺少 ${cls}`).toContain(cls)
    }
    expect(standaloneReduced).toContain(".slides-typewriter-cursor::after")
    expect(sandboxReduced).toContain(".slides-typewriter-cursor::after")
    expect(standaloneReduced).toContain(".slides-odo-strip")
    expect(sandboxReduced).toContain(".slides-odo-strip")
  })

  it("沙箱端覆盖全部 10 种页面转场的 reduced-motion 降级", () => {
    for (const name of TRANSITION_NAMES) {
      const cls = `.transition-${name}-enter-active`
      expect(sandboxReduced, `沙箱转场缺少 ${cls}`).toContain(cls)
    }
    expect(standaloneReduced).toContain(".slides-transition-ghost")
  })

  it("TransitionSelector.vue 与 index.scss 面板微缩动画均包含 reduced-motion 降级", () => {
    const transVue = fs.readFileSync(TRANSITION_SELECTOR_PATH, "utf8")
    const transReduced = extractReducedMotionBlocks(transVue)
    expect(transReduced).toContain(".spm-anim-cube")

    const scss = fs.readFileSync(INDEX_SCSS_PATH, "utf8")
    const scssReduced = extractReducedMotionBlocks(scss)
    expect(scssReduced).toContain("mini-anim-")
    expect(scssReduced).toContain("mini-odo-digits")
  })
})
