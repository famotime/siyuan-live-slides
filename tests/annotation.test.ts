import { describe, expect, it } from "vitest"
import fs from "fs"
import path from "path"
import { getStandaloneClientRuntimeScript, getStandaloneClientRuntimeSectionList } from "../src/export/standalone-client-runtime"
import { getAnnotationSection } from "../src/export/standalone-runtime-sections/annotation"
import { getStandaloneExtraStyles } from "../src/export/styles/standalone-extra-styles"
import { FEATURE_FLAGS, isFeatureEnabled } from "../src/feature-flags/feature-flags"
import { buildStandaloneHtml, exportStandaloneHtml } from "../src/export/single-html-exporter"

/**
 * P1-4 放映工具增量测试：激光笔 / 画笔批注 / idle 光标隐藏 / standalone B-W 黑白屏 / 触摸与滚轮翻页
 * 覆盖：annotation 构建期开关条件拼装、双端运行时编排、strokes 按页存储与撤销、
 * 导出/打印静态化（画布层不入导出）、滚轮累加器与触摸判定阈值
 */

const SANDBOX_PATH = path.resolve(__dirname, "../public/slides-client/index.html")
const sandboxHtml = fs.readFileSync(SANDBOX_PATH, "utf-8")

describe("annotation 构建期开关", () => {
  it("annotation 默认开启且纳入 FeatureFlagConfig", () => {
    expect(FEATURE_FLAGS.annotation).toBe(true)
    expect(isFeatureEnabled("annotation")).toBe(true)
  })

  it("flag 关闭时批注分节整节不拼装，翻页钩子以 typeof 守卫保留", () => {
    const original = FEATURE_FLAGS.annotation
    try {
      FEATURE_FLAGS.annotation = false
      const script = getStandaloneClientRuntimeScript()
      expect(script).not.toContain(getAnnotationSection())
      expect(script).not.toContain('id = "slides-laser"')
      expect(script).not.toContain("SLIDES_PEN_COLORS")
      expect(script).toContain('typeof onStandalonePageRendered === "function"')
      expect(script).toContain('typeof clearScreenShield === "function"')
      expect(script).toContain('typeof isAnnotationPointerMode === "function"')
    } finally {
      FEATURE_FLAGS.annotation = original
    }
  })
})

describe("standalone 批注运行时编排", () => {
  const script = getStandaloneClientRuntimeScript()

  it("双 canvas 初始化（激光笔独立 canvas + 批注笔 canvas）与 DPR 缩放", () => {
    expect(script).toContain('laserCanvas.id = "slides-laser"')
    expect(script).toContain('penCanvas.id = "slides-pen"')
    expect(script).toContain("slides-annot-canvas--laser")
    expect(script).toContain("slides-annot-canvas--pen")
    expect(script).toContain("window.devicePixelRatio || 1")
    expect(script).toContain("function resizeAnnotCanvases()")
  })

  it("激光笔拖尾：240ms 生命周期透明度衰减与 getCoalescedEvents 高频采样", () => {
    expect(script).toContain("const SLIDES_LASER_TTL_MS = 240;")
    expect(script).toContain("e.getCoalescedEvents && e.getCoalescedEvents()")
    expect(script).toContain("requestAnimationFrame(renderLaserFrame)")
    expect(script).toMatch(/const alpha = Math\.max\(0, 1 - \(now - b\.t\) \/ SLIDES_LASER_TTL_MS\);/)
  })

  it("画笔批注：6 色循环色板、strokes 按页 Map 存储、逐笔撤销与双击 C 清页", () => {
    expect(script).toContain('const SLIDES_PEN_COLORS = ["#ff5a5a", "#ffb84d", "#ffe066", "#5ad19b", "#5aa9ff", "#e05aff"]')
    expect(script).toContain("const penStrokesByPage = new Map();")
    expect(script).toContain("penStrokesByPage.set(currentIndex, list)")
    expect(script).toContain("function undoPenStroke()")
    expect(script).toContain("function clearPenPage()")
    expect(script).toContain("penColorIdx = (penColorIdx + 1) % SLIDES_PEN_COLORS.length")
    expect(script).toContain("if (now - lastColorKeyAt < 400)")
  })

  it("快捷键接线：L/D/C/Ctrl+Z/Esc，翻页钩子重放当前页批注", () => {
    expect(script).toContain('if (k === "l") {')
    expect(script).toContain('if (k === "d") {')
    expect(script).toContain('if (k === "c") {')
    expect(script).toContain('(e.ctrlKey || e.metaKey) && k === "z"')
    expect(script).toContain("function onStandalonePageRendered()")
    expect(script).toContain('if (typeof onStandalonePageRendered === "function") onStandalonePageRendered();')
  })

  it("批注指针模式下点击不触发翻页（跳转守卫）", () => {
    expect(script).toContain('if (typeof isAnnotationPointerMode === "function" && isAnnotationPointerMode()) return;')
  })
})

describe("standalone 触摸/滚轮/idle/B-W", () => {
  const script = getStandaloneClientRuntimeScript()

  it("触摸滑动翻页：>50px 且 >1.2× 纵向判定", () => {
    expect(script).toContain('if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2) {')
    expect(script).toContain("window.addEventListener(\"touchstart\"")
    expect(script).toContain("window.addEventListener(\"touchend\"")
  })

  it("滚轮累加器：阈值 40 + 350ms 窗口防连发（替换阈值/冷却常量）", () => {
    expect(script).toContain("const WHEEL_ACC_THRESHOLD = 40;")
    expect(script).toContain("const WHEEL_WINDOW_MS = 350;")
    expect(script).toContain("wheelAcc += e.deltaY;")
    expect(script).not.toContain("WHEEL_DELTA_THRESHOLD")
    expect(script).not.toContain("WHEEL_COOLDOWN_MS")
  })

  it("idle 光标隐藏：2.6s 无输入 body.slides-idle，批注模式永不 idle", () => {
    expect(script).toContain("const SLIDES_IDLE_HIDE_MS = 2600;")
    expect(script).toContain('document.body.classList.add("slides-idle")')
    expect(script).toContain("if (typeof isAnnotationPointerMode === \"function\" && isAnnotationPointerMode()) return;")
    expect(script).toContain('window.addEventListener("mousemove", armIdleHideTimer')
  })

  it("B/W 黑白屏：B 键黑屏 / W 键白屏，翻页自动退出", () => {
    expect(script).toContain('setScreenShield(screenShieldMode === "black" ? "" : "black")')
    expect(script).toContain('setScreenShield(screenShieldMode === "white" ? "" : "white")')
    expect(script).toContain("function clearScreenShield()")
    expect(script).toContain('if (typeof clearScreenShield === "function") clearScreenShield();')
    expect(script).toContain('screenShieldEl.className = "slides-screen-shield slides-screen-shield--" + mode')
  })
})

describe("批注样式与导出/打印静态化", () => {
  const extraStyles = getStandaloneExtraStyles()

  it("standalone 样式：画布层叠于总览/灯箱之下、批注光标、颜色角标、idle 与黑白屏", () => {
    expect(extraStyles).toMatch(/\.slides-annot-canvas \{[\s\S]*?z-index: 800;/)
    expect(extraStyles).toContain("body.slides-annot-laser,")
    expect(extraStyles).toContain(".slides-annot-color-badge")
    expect(extraStyles).toContain("body.slides-idle,")
    expect(extraStyles).toMatch(/\.slides-screen-shield \{[\s\S]*?z-index: 850;/)
    expect(extraStyles).toContain(".slides-screen-shield--black {")
    expect(extraStyles).toContain(".slides-screen-shield--white {")
  })

  it("打印排除：批注画布/角标/黑白屏不入打印", () => {
    expect(extraStyles).toMatch(/@media print \{[\s\S]*?\.slides-annot-canvas,[\s\S]*?display: none !important;/)
  })

  it("沙箱具备同款批注 CSS、B/W 黑白屏与打印排除", () => {
    expect(sandboxHtml).toContain(".slides-annot-canvas {")
    expect(sandboxHtml).toContain("body.slides-idle,")
    expect(sandboxHtml).toMatch(/\.slides-screen-shield \{[\s\S]*?z-index: 850;/)
    expect(sandboxHtml).toContain(".slides-screen-shield--black {")
    expect(sandboxHtml).toContain(".slides-screen-shield--white {")
    expect(sandboxHtml).toMatch(/@media print \{[\s\S]*?\.slides-annot-canvas,[\s\S]*?\.slides-screen-shield,[\s\S]*?display: none !important;/)
  })

  it("沙箱端 B/W 黑白屏控场：B 键黑屏 / W 键白屏 / Esc 或翻页自动退出 / 截图过滤", () => {
    expect(sandboxHtml).toContain('setScreenShield(screenShieldMode.value === "black" ? "" : "black")')
    expect(sandboxHtml).toContain('setScreenShield(screenShieldMode.value === "white" ? "" : "white")')
    expect(sandboxHtml).toContain("function clearScreenShield()")
    expect(sandboxHtml).toContain('if (e.key === "Escape" && screenShieldMode.value)')
    expect(sandboxHtml).toContain('node.classList.contains("slides-screen-shield")')
  })
})

describe("沙箱批注运行时与 UI 接线", () => {
  it("沙箱批注模块：画布懒初始化、strokes 按页（pageIndex 键）、快捷键分流", () => {
    expect(sandboxHtml).toContain("function ensureAnnotCanvases()")
    expect(sandboxHtml).toContain("penStrokesByPage.get(currentPageIndex.value)")
    expect(sandboxHtml).toContain("penStrokesByPage.set(currentPageIndex.value, list)")
    expect(sandboxHtml).toContain("function handleAnnotationKeys(e)")
    expect(sandboxHtml).toContain("if (handleAnnotationKeys(e)) return")
    expect(sandboxHtml).toContain("function syncAnnotationPage()")
  })

  it("批注开关经宿主注入 config.annotationEnabled 门控按钮与键位", () => {
    expect(sandboxHtml).toContain("const isAnnotationEnabled = computed(() => config.value?.annotationEnabled !== false)")
    expect(sandboxHtml).toContain('<template v-if="isAnnotationEnabled">')
    expect(sandboxHtml).toContain('@click="toggleLaser"')
    expect(sandboxHtml).toContain('@click="togglePen"')
    expect(sandboxHtml).toContain('@click="cyclePenColor"')
    // 沙箱点击翻页与截图过滤守卫
    expect(sandboxHtml).toContain("if (isAnnotationPointerMode()) return")
    expect(sandboxHtml).toContain('node.classList.contains("slides-annot-canvas")')
  })

  it("导出端 config 注入 annotationEnabled（bridge 与离线 HTML 双通道）", () => {
    const html = buildStandaloneHtml({
      docId: "doc-annotation-test",
      config: { theme: "default", aspectRatio: "16/9", defaultTransition: "none", colorSchema: "light" },
      slides: [
        {
          pageIndex: 1,
          startBlockId: "b1",
          frontmatter: {},
          notes: "",
          blocks: [],
          rawMarkdown: "",
        },
      ],
    })
    expect(html).toContain('"annotationEnabled":true')
  })

  it("standalone 分节清单条件包含批注分节（默认 13 节，P2-1 起含视差/遥控分节与动画拆分分节）", () => {
    expect(getStandaloneClientRuntimeSectionList()).toHaveLength(13)
    expect(getStandaloneClientRuntimeScript()).toContain("slides-laser")
  })
})
