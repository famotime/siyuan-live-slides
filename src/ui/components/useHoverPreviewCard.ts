/**
 * 版式悬停示例卡片交互与定位 Composable（自 LayoutPicker.vue 出仓，RF-044）
 *
 * 职责：管理悬停延迟显隐计时器（250ms 浮现 / 90ms 隐藏）、检查器可视区钳制定位、
 * 面板滚动与窗口尺寸变化即时收起监听。
 */

import { computed, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import type { ILayoutItem } from './layout-picker-options'

export const HOVER_SHOW_DELAY = 250 // 首次悬停延迟浮现，避免扫过网格时闪烁
export const HOVER_HIDE_DELAY = 90 // 移出后短暂延迟隐藏，容忍相邻项之间的移动空隙
export const CARD_GAP = 6 // 卡片与锚点项的间距
export const BOX_INSET = 4 // 卡片与可视区边界的最小留白

export interface IUseHoverPreviewCardOptions {
  pickerRef: Ref<HTMLElement | null>
  getCardEl: () => HTMLElement | null
  items: ILayoutItem[]
}

export function useHoverPreviewCard(options: IUseHoverPreviewCardOptions) {
  const hoverLayout = ref<string | null>(null)
  const cardReady = ref(false)
  const cardStyle = ref<Record<string, string>>({})

  let showTimer: ReturnType<typeof setTimeout> | null = null
  let hideTimer: ReturnType<typeof setTimeout> | null = null

  const hoverLayoutInfo = computed(() => options.items.find(item => item.name === hoverLayout.value) || null)

  function clearShowTimer() {
    if (showTimer) {
      clearTimeout(showTimer)
      showTimer = null
    }
  }

  function clearHideTimer() {
    if (hideTimer) {
      clearTimeout(hideTimer)
      hideTimer = null
    }
  }

  // 可视钳制区域：检查器滚动容器可视区（回退用 picker 自身可视范围）
  function getVisibleBox(): { left: number; right: number; top: number; bottom: number } | null {
    const host = options.pickerRef.value
    if (!host) {
      return null
    }
    const scroller = host.closest('.spm-inspector-body') as HTMLElement | null
    const rect = (scroller ?? host).getBoundingClientRect()
    return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom }
  }

  function hideCard() {
    hoverLayout.value = null
    cardReady.value = false
    cardStyle.value = {}
  }

  // 展示卡片：Teleport 到 body 以 fixed 定位，先不可见挂载测量，再钳制到检查器可视区内。
  // 卡片不参与面板文档流与滚动区域，任何情况下都不会撑动版式面板布局
  async function showCard(name: string, anchor: HTMLElement) {
    clearHideTimer()
    if (hoverLayout.value === name && cardReady.value) {
      return
    }
    hoverLayout.value = name
    cardReady.value = false
    // 挂载帧先钉在视口原点，杜绝静态位置参与任何滚动区计算
    cardStyle.value = { top: '0px', left: '0px' }
    await nextTick()
    const card = options.getCardEl()
    if (!card) {
      cardReady.value = true
      return
    }
    const anchorRect = anchor.getBoundingClientRect()
    const cardRect = card.getBoundingClientRect()
    const cardW = cardRect.width || 200
    const cardH = cardRect.height || 170
    const box = getVisibleBox()
    let top = anchorRect.top - cardH - CARD_GAP
    let left = anchorRect.left + anchorRect.width / 2 - cardW / 2
    if (box) {
      // 优先放锚点上方，放不下转下方，仍放不下则贴可视区底缘钳制
      if (top < box.top + BOX_INSET) {
        top = anchorRect.bottom + CARD_GAP
      }
      if (top + cardH > box.bottom - BOX_INSET) {
        top = Math.max(box.top + BOX_INSET, box.bottom - BOX_INSET - cardH)
      }
      const maxLeft = Math.max(box.left + BOX_INSET, box.right - BOX_INSET - cardW)
      left = Math.min(Math.max(box.left + BOX_INSET, left), maxLeft)
    } else {
      if (top < 0) {
        top = anchorRect.bottom + CARD_GAP
      }
      left = Math.max(BOX_INSET, left)
    }
    cardStyle.value = { top: `${Math.round(top)}px`, left: `${Math.round(left)}px` }
    cardReady.value = true
  }

  function onItemEnter(layout: ILayoutItem, event: MouseEvent) {
    const anchor = event.currentTarget as HTMLElement
    clearHideTimer()
    if (hoverLayout.value) {
      // 卡片已展示时切换版式立即生效，扫描网格无需重新等待延迟
      void showCard(layout.name, anchor)
      return
    }
    clearShowTimer()
    showTimer = setTimeout(() => {
      showTimer = null
      void showCard(layout.name, anchor)
    }, HOVER_SHOW_DELAY)
  }

  function onItemLeave() {
    clearShowTimer()
    if (hoverLayout.value && !hideTimer) {
      hideTimer = setTimeout(() => {
        hideTimer = null
        hideCard()
      }, HOVER_HIDE_DELAY)
    }
  }

  // 面板滚动后锚点位置已失效，立即收起
  function onDocScrollCapture() {
    clearShowTimer()
    clearHideTimer()
    if (hoverLayout.value) {
      hideCard()
    }
  }

  // 窗口/面板尺寸变化后锚点同样失效，直接收起保持稳定
  function onWindowResize() {
    clearShowTimer()
    clearHideTimer()
    if (hoverLayout.value) {
      hideCard()
    }
  }

  if (getCurrentInstance()) {
    onMounted(() => {
      document.addEventListener('scroll', onDocScrollCapture, true)
      window.addEventListener('resize', onWindowResize)
    })

    onBeforeUnmount(() => {
      document.removeEventListener('scroll', onDocScrollCapture, true)
      window.removeEventListener('resize', onWindowResize)
      clearShowTimer()
      clearHideTimer()
    })
  }

  return {
    hoverLayout,
    hoverLayoutInfo,
    cardReady,
    cardStyle,
    onItemEnter,
    onItemLeave,
    showCard,
    hideCard,
    getVisibleBox,
    onDocScrollCapture,
    onWindowResize,
  }
}
