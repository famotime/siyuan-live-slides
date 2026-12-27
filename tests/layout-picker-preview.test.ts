import { describe, expect, it } from "vitest"
import fs from "node:fs"
import path from "node:path"

// 版式悬停示例卡片：迷你 mockup + 名称 + 描述融合为一个整体浮层，替代原生 title tooltip
// RF-044：悬停卡片模板/样式拆分至 LayoutPreviewCard.vue，定位与计时器拆分至 useHoverPreviewCard.ts，按父/子/Composable 分层校验
describe("LayoutPicker 版式悬停示例卡片测试", () => {
  const layoutPickerPath = path.resolve(__dirname, "../src/ui/components/LayoutPicker.vue")
  const previewCardPath = path.resolve(__dirname, "../src/ui/components/LayoutPreviewCard.vue")
  const composablePath = path.resolve(__dirname, "../src/ui/components/useHoverPreviewCard.ts")
  const pickerContent = fs.readFileSync(layoutPickerPath, "utf-8")
  const cardContent = fs.readFileSync(previewCardPath, "utf-8")
  const composableContent = fs.readFileSync(composablePath, "utf-8")

  const layoutNames = [
    "default",
    "cols-header",
    "clover",
    "timeline",
    "image-right",
    "image-left",
    "cover",
    "fact",
    "quote",
    "intro",
    "center",
    "statement",
    "chapter",
    "versus",
  ]

  it("版式项不应再使用原生 title tooltip，应保留 aria-label 无障碍文本", () => {
    expect(pickerContent).not.toContain(":title=")
    expect(pickerContent).toContain(":aria-label=")
  })

  it("应注册 mouseenter/mouseleave 实现悬停浮现与移出收起", () => {
    expect(pickerContent).toContain('@mouseenter="onItemEnter(layout, $event)"')
    expect(pickerContent).toContain('@mouseleave="onItemLeave"')
  })

  it("首次悬停应延迟 250ms 浮现，移出应短暂延迟隐藏以容忍项间移动", () => {
    expect(composableContent).toContain("HOVER_SHOW_DELAY = 250")
    expect(composableContent).toContain("HOVER_HIDE_DELAY = 90")
  })

  it("卡片已展示时切换版式应立即生效，扫描网格无需重新等待", () => {
    expect(composableContent).toContain("if (hoverLayout.value) {")
    expect(composableContent).toContain("void showCard(layout.name, anchor)")
  })

  it("卡片应为全部 14 种版式提供迷你 mockup 分支", () => {
    for (const name of layoutNames) {
      expect(cardContent).toContain(`hoverLayout === '${name}'`)
    }
  })

  it("卡片内容应为 示例 + 名称 + 描述 融合整体", () => {
    expect(cardContent).toContain("spm-lp-meta__name")
    expect(cardContent).toContain("spm-lp-meta__desc")
    expect(cardContent).toContain("hoverLayoutInfo?.label")
    expect(cardContent).toContain("hoverLayoutInfo?.desc")
  })

  it("卡片应 Teleport 到 body 以 fixed 定位，与面板文档流和滚动区域完全解耦", () => {
    expect(cardContent).toContain('<Teleport to="body">')
    expect(cardContent).toContain("position: fixed")
    expect(composableContent).toContain("cardStyle.value = { top: '0px', left: '0px' }")
  })

  it("卡片应钳制在检查器可视区内，防止窄侧栏出界", () => {
    expect(composableContent).toContain("async function showCard(name: string, anchor: HTMLElement)")
    expect(composableContent).toContain("getVisibleBox")
    expect(composableContent).toContain("Math.max(box.top + BOX_INSET, box.bottom - BOX_INSET - cardH)")
    expect(composableContent).toContain("const maxLeft = Math.max(box.left + BOX_INSET, box.right - BOX_INSET - cardW)")
  })

  it("窗口尺寸变化应立即收起卡片，保持界面稳定", () => {
    expect(composableContent).toContain("onWindowResize")
    expect(composableContent).toContain("window.addEventListener('resize', onWindowResize)")
  })

  it("卡片应为纯展示浮层 (pointer-events: none)，悬停事件穿透到底下的版式项", () => {
    expect(cardContent).toContain("pointer-events: none")
  })

  it("面板滚动后应立即收起卡片，锚点失效不残留错位浮层", () => {
    expect(composableContent).toContain("onDocScrollCapture")
    expect(composableContent).toContain("document.addEventListener('scroll', onDocScrollCapture, true)")
  })

  it("点击选中版式应收起卡片并照常上报 change 事件", () => {
    expect(pickerContent).toContain("function selectLayout(name: string) {")
    expect(pickerContent).toContain("hideCard()")
    expect(pickerContent).toContain("emit('change', name)")
  })

  it("mockup 应使用主题变量适配明暗主题，宣言巨字条用 on-background 保持高对比", () => {
    expect(cardContent).toContain("--b3-theme-primary")
    expect(cardContent).toContain("--b3-theme-background")
    expect(cardContent).toContain("--b3-theme-on-background")
    // 宣言容器不再整页反色（无自身 background），跟随主题舞台外观
    expect(cardContent).not.toMatch(/\.spm-lp-statement \{[^}]*background:/)
  })

  it("浮层浮现动画应尊重 prefers-reduced-motion 降级", () => {
    expect(cardContent).toContain("@media (prefers-reduced-motion: reduce)")
  })

  it("封面与图文版式应体现全屏背景图构图，介绍/大字报/章节页应具象化核心视觉要素", () => {
    expect(cardContent).toContain("spm-lp-cover__bg")
    expect(cardContent).toContain("spm-lp-cover__scrim")
    expect(cardContent).toContain("spm-lp-img__art")
    expect(cardContent).toContain("spm-lp-avatar__svg")
    expect(cardContent).toContain("spm-lp-fact__num")
    expect(cardContent).toMatch(/\.spm-lp-chapter \{[^}]*align-items:\s*center/)
  })
})
