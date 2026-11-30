import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { ref } from "vue"
import {
  HOVER_HIDE_DELAY,
  HOVER_SHOW_DELAY,
  useHoverPreviewCard,
} from "../src/ui/components/useHoverPreviewCard"

function makeRect(rect: Partial<DOMRect>): DOMRect {
  const left = rect.left ?? 0
  const top = rect.top ?? 0
  const width = rect.width ?? 100
  const height = rect.height ?? 40
  return {
    left,
    top,
    width,
    height,
    right: rect.right ?? left + width,
    bottom: rect.bottom ?? top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect
}

describe("useHoverPreviewCard (版式悬停示例卡片 Composable)", () => {
  const layouts = [
    { name: "default", label: "标准", desc: "标题在上" },
    { name: "clover", label: "四叶草", desc: "2x2 卡片" },
  ]

  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal("document", {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })
    vi.stubGlobal("window", {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("首次悬停应延迟 250ms 才展示，移出在 250ms 内应取消展示", async () => {
    const pickerEl = {
      closest: vi.fn(() => null),
      getBoundingClientRect: () => makeRect({ left: 0, top: 0, width: 300, height: 500 }),
    } as unknown as HTMLElement
    const cardEl = {
      getBoundingClientRect: () => makeRect({ width: 200, height: 170 }),
    } as unknown as HTMLElement

    const { hoverLayout, hoverLayoutInfo, cardReady, onItemEnter, onItemLeave } = useHoverPreviewCard({
      pickerRef: ref(pickerEl),
      getCardEl: () => cardEl,
      items: layouts,
    })

    const anchor = {
      getBoundingClientRect: () => makeRect({ left: 40, top: 250, width: 80, height: 50 }),
    } as unknown as HTMLElement

    // 1. 进入后 100ms 移出 -> 取消显示
    onItemEnter(layouts[0], { currentTarget: anchor } as unknown as MouseEvent)
    vi.advanceTimersByTime(100)
    expect(hoverLayout.value).toBeNull()
    onItemLeave()
    vi.advanceTimersByTime(HOVER_SHOW_DELAY)
    expect(hoverLayout.value).toBeNull()

    // 2. 进入并等待 250ms -> 浮现并就绪
    onItemEnter(layouts[0], { currentTarget: anchor } as unknown as MouseEvent)
    await vi.advanceTimersByTimeAsync(HOVER_SHOW_DELAY)
    expect(hoverLayout.value).toBe("default")
    expect(hoverLayoutInfo.value?.label).toBe("标准")
    expect(cardReady.value).toBe(true)
  })

  it("卡片已展示时切换项应立即切换，移出后延迟 90ms 收起", async () => {
    const pickerEl = {
      closest: vi.fn(() => null),
      getBoundingClientRect: () => makeRect({ left: 0, top: 0, width: 300, height: 500 }),
    } as unknown as HTMLElement
    const cardEl = {
      getBoundingClientRect: () => makeRect({ width: 200, height: 170 }),
    } as unknown as HTMLElement

    const { hoverLayout, onItemEnter, onItemLeave, hideCard } = useHoverPreviewCard({
      pickerRef: ref(pickerEl),
      getCardEl: () => cardEl,
      items: layouts,
    })

    const anchor = {
      getBoundingClientRect: () => makeRect({ left: 40, top: 250, width: 80, height: 50 }),
    } as unknown as HTMLElement

    onItemEnter(layouts[0], { currentTarget: anchor } as unknown as MouseEvent)
    await vi.advanceTimersByTimeAsync(HOVER_SHOW_DELAY)
    expect(hoverLayout.value).toBe("default")

    // 已展示时移出并迅速进入下一项（< 90ms），应取消隐藏并立即切至 clover
    onItemLeave()
    vi.advanceTimersByTime(40)
    onItemEnter(layouts[1], { currentTarget: anchor } as unknown as MouseEvent)
    await Promise.resolve()
    expect(hoverLayout.value).toBe("clover")

    // 移出后超过 90ms 自动收起
    onItemLeave()
    vi.advanceTimersByTime(HOVER_HIDE_DELAY)
    expect(hoverLayout.value).toBeNull()

    hideCard()
    expect(hoverLayout.value).toBeNull()
  })

  it("定位应钳制在 .spm-inspector-body 可视区内：上方不足转下方，左右不出界", async () => {
    const scroller = {
      getBoundingClientRect: () => makeRect({ left: 10, top: 20, width: 240, height: 400 }),
    } as unknown as HTMLElement
    const pickerEl = {
      closest: vi.fn(() => scroller),
      getBoundingClientRect: () => makeRect({ left: 10, top: 20, width: 240, height: 400 }),
    } as unknown as HTMLElement
    const cardEl = {
      getBoundingClientRect: () => makeRect({ width: 200, height: 170 }),
    } as unknown as HTMLElement

    const { cardStyle, showCard } = useHoverPreviewCard({
      pickerRef: ref(pickerEl),
      getCardEl: () => cardEl,
      items: layouts,
    })

    // 锚点靠近顶部与左边缘：上方空间不足应翻转至锚点下方（40 + 50 + 6 = 96），左侧钳制为 10 + 4 = 14
    const topLeftAnchor = {
      getBoundingClientRect: () => makeRect({ left: 5, top: 40, width: 60, height: 50 }),
    } as unknown as HTMLElement

    await showCard("default", topLeftAnchor)
    expect(cardStyle.value.top).toBe("96px")
    expect(cardStyle.value.left).toBe("14px")
  })
})
