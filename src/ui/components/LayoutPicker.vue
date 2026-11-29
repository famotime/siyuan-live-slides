<template>
  <div ref="pickerRef" class="spm-layout-picker" :class="{ 'spm-layout-picker--no-header': hideHeader }">
    <div v-if="!hideHeader" class="spm-layout-picker__header">选择页面版式</div>

    <div v-for="group in visibleLayoutGroups" :key="group.id" class="spm-layout-group">
      <div class="spm-layout-group__title">
        <span>{{ group.title }}</span>
      </div>
      <div class="spm-layout-picker__grid">
        <div
          v-for="layout in group.items"
          :key="layout.name"
          class="spm-layout-item"
          :class="{ active: isLayoutActive(layout.name) }"
          :aria-label="`${layout.label}：${layout.desc}`"
          @mouseenter="onItemEnter(layout, $event)"
          @mouseleave="onItemLeave"
          @click="selectLayout(layout.name)"
        >
          <div class="spm-layout-icon">
            <SlidesIcon :name="'layout-' + layout.name" />
          </div>
          <span class="spm-layout-label">{{ layout.label }}</span>
        </div>
      </div>
    </div>
  </div>

  <!-- 版式悬停示例卡片：迷你 mockup + 名称 + 描述，与原文字 tooltip 融合为一个整体浮现。
       Teleport 到 body 以 fixed 定位，与面板文档流/滚动区域完全解耦，保证界面稳定不被撑动 -->
  <Teleport to="body">
    <div
      v-if="hoverLayout"
      ref="cardRef"
      class="spm-layout-preview-card"
      :class="{ 'is-ready': cardReady }"
      :style="cardStyle"
    >
      <div class="spm-lp-stage">
        <!-- 标准：标题在上，内容流式 -->
        <div v-if="hoverLayout === 'default'" class="spm-lp-col">
          <div class="spm-lp-bar spm-lp-bar--accent spm-lp-w45 spm-lp-h7"></div>
          <div class="spm-lp-bar spm-lp-w90"></div>
          <div class="spm-lp-bar spm-lp-w75"></div>
          <div class="spm-lp-bar spm-lp-w60"></div>
        </div>
        <!-- 多栏：通栏标题 + 3 栏 -->
        <div v-else-if="hoverLayout === 'cols-header'" class="spm-lp-col">
          <div class="spm-lp-bar spm-lp-bar--accent spm-lp-w55 spm-lp-h6"></div>
          <div class="spm-lp-cols3">
            <div class="spm-lp-col"><div class="spm-lp-bar spm-lp-w80"></div><div class="spm-lp-bar spm-lp-w90"></div><div class="spm-lp-bar spm-lp-w65"></div></div>
            <div class="spm-lp-col"><div class="spm-lp-bar spm-lp-w90"></div><div class="spm-lp-bar spm-lp-w75"></div><div class="spm-lp-bar spm-lp-w80"></div></div>
            <div class="spm-lp-col"><div class="spm-lp-bar spm-lp-w70"></div><div class="spm-lp-bar spm-lp-w90"></div><div class="spm-lp-bar spm-lp-w60"></div></div>
          </div>
        </div>
        <!-- 四叶草：2x2 田字 -->
        <div v-else-if="hoverLayout === 'clover'" class="spm-lp-clover">
          <div class="spm-lp-card"></div>
          <div class="spm-lp-card"></div>
          <div class="spm-lp-card"></div>
          <div class="spm-lp-card"></div>
        </div>
        <!-- 时间线：轨道节点 + 步骤卡片 -->
        <div v-else-if="hoverLayout === 'timeline'" class="spm-lp-timeline">
          <div class="spm-lp-timeline__track">
            <i class="spm-lp-node"></i>
            <i class="spm-lp-node"></i>
            <i class="spm-lp-node"></i>
          </div>
          <div class="spm-lp-timeline__cards">
            <div class="spm-lp-card"></div>
            <div class="spm-lp-card"></div>
            <div class="spm-lp-card"></div>
          </div>
        </div>
        <!-- 图右：左文字右图 -->
        <div v-else-if="hoverLayout === 'image-right'" class="spm-lp-split">
          <div class="spm-lp-col spm-lp-text">
            <div class="spm-lp-bar spm-lp-bar--accent spm-lp-w60 spm-lp-h6"></div>
            <div class="spm-lp-bar spm-lp-w90"></div>
            <div class="spm-lp-bar spm-lp-w70"></div>
          </div>
          <div class="spm-lp-img"></div>
        </div>
        <!-- 图左：左图右文字 -->
        <div v-else-if="hoverLayout === 'image-left'" class="spm-lp-split">
          <div class="spm-lp-img"></div>
          <div class="spm-lp-col spm-lp-text">
            <div class="spm-lp-bar spm-lp-bar--accent spm-lp-w60 spm-lp-h6"></div>
            <div class="spm-lp-bar spm-lp-w90"></div>
            <div class="spm-lp-bar spm-lp-w70"></div>
          </div>
        </div>
        <!-- 封面：全屏居中大标题 -->
        <div v-else-if="hoverLayout === 'cover'" class="spm-lp-center">
          <div class="spm-lp-bar spm-lp-bar--accent spm-lp-w20"></div>
          <div class="spm-lp-bar spm-lp-w70 spm-lp-h9"></div>
          <div class="spm-lp-bar spm-lp-w40"></div>
        </div>
        <!-- 大字报：巨型数字 + 光晕 -->
        <div v-else-if="hoverLayout === 'fact'" class="spm-lp-center spm-lp-fact">
          <div class="spm-lp-fact__glow"></div>
          <div class="spm-lp-bar spm-lp-bar--accent spm-lp-bar--num spm-lp-w50 spm-lp-h14"></div>
          <div class="spm-lp-bar spm-lp-w35"></div>
        </div>
        <!-- 引言：巨型引号 + 金句 + 右对齐出处 -->
        <div v-else-if="hoverLayout === 'quote'" class="spm-lp-quote">
          <div class="spm-lp-quote__mark">“</div>
          <div class="spm-lp-bar spm-lp-w65"></div>
          <div class="spm-lp-bar spm-lp-w30 spm-lp-bar--right"></div>
        </div>
        <!-- 介绍：圆形头像 + 履历文字 -->
        <div v-else-if="hoverLayout === 'intro'" class="spm-lp-intro">
          <div class="spm-lp-avatar"></div>
          <div class="spm-lp-col">
            <div class="spm-lp-bar spm-lp-bar--accent spm-lp-w50 spm-lp-h6"></div>
            <div class="spm-lp-bar spm-lp-w90"></div>
            <div class="spm-lp-bar spm-lp-w70"></div>
          </div>
        </div>
        <!-- 居中：全屏垂直水平居中 -->
        <div v-else-if="hoverLayout === 'center'" class="spm-lp-center">
          <div class="spm-lp-bar spm-lp-w55 spm-lp-h7"></div>
          <div class="spm-lp-bar spm-lp-w35"></div>
        </div>
        <!-- 宣言：巨字宣言示意（跟随主题亮暗，巨字条永远高对比） -->
        <div v-else-if="hoverLayout === 'statement'" class="spm-lp-statement">
          <div class="spm-lp-statement__giant"></div>
          <div class="spm-lp-statement__foot"></div>
        </div>
        <!-- 章节页：超大序号 + 饰线 + 标题 -->
        <div v-else-if="hoverLayout === 'chapter'" class="spm-lp-chapter">
          <div class="spm-lp-chapter__no">01</div>
          <div class="spm-lp-chapter__rule"></div>
          <div class="spm-lp-bar spm-lp-w45 spm-lp-h7"></div>
        </div>
        <!-- 对比：左右双栏 + VS 徽标 -->
        <div v-else-if="hoverLayout === 'versus'" class="spm-lp-versus">
          <div class="spm-lp-card"></div>
          <div class="spm-lp-versus__mid"><span class="spm-lp-versus__badge">VS</span></div>
          <div class="spm-lp-card"></div>
        </div>
      </div>
      <div class="spm-lp-meta">
        <div class="spm-lp-meta__name">{{ hoverLayoutInfo?.label }}</div>
        <div class="spm-lp-meta__desc">{{ hoverLayoutInfo?.desc }}</div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import SlidesIcon from './SlidesIcon.vue'
import { isLayoutEnabled } from '@/feature-flags/feature-flags'

const props = defineProps<{
  modelValue?: string
  hideHeader?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'change', value: string): void
}>()

interface ILayoutItem {
  name: string
  label: string
  desc: string
}

interface ILayoutGroup {
  id: string
  title: string
  items: ILayoutItem[]
}

const layoutGroups: ILayoutGroup[] = [
  {
    id: 'columns',
    title: '内容分栏',
    items: [
      { name: 'default', label: '标准', desc: '标题在上，内容自适应流式排版' },
      { name: 'cols-header', label: '多栏', desc: '自适应 2~N 栏排版，支持通栏标题与比例调节' },
      { name: 'clover', label: '四叶草', desc: '2x2 田字型四象限卡片布局' },
      { name: 'timeline', label: '时间线', desc: '步骤流程、里程碑演进或时间轴' },
    ],
  },
  {
    id: 'visuals',
    title: '图文排版',
    items: [
      { name: 'image-right', label: '图右', desc: '左侧文字内容，右侧全屏背景图' },
      { name: 'image-left', label: '图左', desc: '左侧全屏背景图，右侧文字内容' },
    ],
  },
  {
    id: 'focus',
    title: '聚焦与强调',
    items: [
      { name: 'cover', label: '封面', desc: '全屏居中大标题与副标题封面页' },
      { name: 'fact', label: '大字报', desc: '核心数据或指标突出展示 (KPI看板)' },
      { name: 'quote', label: '引言', desc: '名人名言、金句与右对齐出处' },
      { name: 'intro', label: '介绍', desc: '演讲者头像与个人履历名片' },
      { name: 'center', label: '居中', desc: '内容全屏垂直水平居中' },
      { name: 'statement', label: '宣言', desc: '整页反色巨字宣言页，适合观点表态与金句强调' },
      { name: 'chapter', label: '章节页', desc: '超大章节序号与标题的过渡页，自动按顺序编号' },
      { name: 'versus', label: '对比', desc: '左右双栏对决布局，中缝自动渲染 VS 徽标，适合方案或优劣对比' },
    ],
  },
]

const visibleLayoutGroups = computed(() => {
  return layoutGroups
    .map(group => ({
      ...group,
      items: group.items.filter(item => isLayoutEnabled(item.name)),
    }))
    .filter(group => group.items.length > 0)
})

function isLayoutActive(layoutName: string): boolean {
  if (props.modelValue === layoutName) return true
  if (layoutName === 'cols-header' && (props.modelValue === 'two-cols' || props.modelValue === 'two-cols-header' || props.modelValue === 'three-cols-header')) {
    return true
  }
  if (layoutName === 'timeline' && props.modelValue === 'steps') {
    return true
  }
  return false
}

function selectLayout(name: string) {
  hideCard()
  emit('update:modelValue', name)
  emit('change', name)
}

/* ---------- 版式悬停示例卡片 ---------- */
const pickerRef = ref<HTMLElement | null>(null)
const cardRef = ref<HTMLElement | null>(null)
const hoverLayout = ref<string | null>(null)
const cardReady = ref(false)
const cardStyle = ref<Record<string, string>>({})

const HOVER_SHOW_DELAY = 250 // 首次悬停延迟浮现，避免扫过网格时闪烁
const HOVER_HIDE_DELAY = 90 // 移出后短暂延迟隐藏，容忍相邻项之间的移动空隙
const CARD_GAP = 6 // 卡片与锚点项的间距
const BOX_INSET = 4 // 卡片与可视区边界的最小留白

let showTimer: ReturnType<typeof setTimeout> | null = null
let hideTimer: ReturnType<typeof setTimeout> | null = null

const allLayouts = computed(() => layoutGroups.flatMap(group => group.items))
const hoverLayoutInfo = computed(() => allLayouts.value.find(item => item.name === hoverLayout.value) || null)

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
  const card = cardRef.value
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

// 可视钳制区域：检查器滚动容器可视区（回退用 picker 自身可视范围）
function getVisibleBox(): { left: number; right: number; top: number; bottom: number } | null {
  const host = pickerRef.value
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
</script>

<style scoped>
.spm-layout-picker {
  padding: 8px;
}

.spm-layout-picker.spm-layout-picker--no-header {
  padding: 0;
}

.spm-layout-picker__header {
  font-size: 12px;
  font-weight: 600;
  margin-bottom: 8px;
  color: var(--b3-theme-on-surface, #475569);
}

.spm-layout-group {
  margin-bottom: 10px;
}

.spm-layout-group:last-child {
  margin-bottom: 0;
}

.spm-layout-group__title {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--b3-theme-on-surface, #64748b);
  opacity: 0.75;
  margin-bottom: 4px;
  padding-left: 2px;
  letter-spacing: 0.02em;
}

.spm-layout-picker__grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}

.spm-layout-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 8px 4px 6px;
  border-radius: 6px;
  border: 1px solid var(--b3-border-color, #e2e8f0);
  background: var(--b3-theme-background, #ffffff);
  color: var(--b3-theme-on-surface, #475569);
  cursor: pointer;
  transition: all 0.15s ease;
}

.spm-layout-item:hover {
  background: var(--b3-theme-primary-lightest, var(--b3-list-hover, rgba(59, 130, 246, 0.08)));
  border-color: var(--b3-theme-primary, #3b82f6);
  color: var(--b3-theme-primary, #3b82f6);
}

.spm-layout-item:hover .spm-layout-label {
  color: var(--b3-theme-primary, #3b82f6);
}

.spm-layout-item.active {
  border-color: var(--b3-theme-primary, #3b82f6);
  background: var(--b3-theme-primary, #3b82f6);
  color: #ffffff !important;
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(59, 130, 246, 0.3);
}

.spm-layout-item.active:hover {
  background: var(--b3-theme-primary, #3b82f6);
  color: #ffffff !important;
}

.spm-layout-item.active .spm-layout-icon,
.spm-layout-item.active:hover .spm-layout-icon {
  color: #ffffff !important;
  opacity: 1;
  transform: none;
}

.spm-layout-item.active .spm-layout-label,
.spm-layout-item.active:hover .spm-layout-label {
  color: #ffffff !important;
}

.spm-layout-icon {
  width: 28px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 5px;
  color: var(--b3-theme-on-surface, #64748b);
  opacity: 0.85;
  transition: all 0.15s ease;
}

.spm-layout-icon :deep(svg),
.spm-layout-icon svg {
  width: 100%;
  height: 100%;
}

.spm-layout-item:hover .spm-layout-icon {
  color: var(--b3-theme-primary, #3b82f6);
  opacity: 1;
  transform: translateY(-1px);
}

.spm-layout-label {
  font-size: 11px;
  line-height: 1.2;
  color: inherit;
  transition: color 0.15s ease;
}

/* ---------- 版式悬停示例卡片 ---------- */
.spm-layout-preview-card {
  position: fixed;
  width: 200px;
  z-index: 10000;
  padding: 6px;
  border-radius: 8px;
  border: 1px solid var(--b3-border-color, #e2e8f0);
  background: var(--b3-theme-surface, #ffffff);
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.16);
  /* 纯展示浮层，鼠标事件穿透到底下的版式项，悬停切换不受阻挡 */
  pointer-events: none;
  visibility: hidden;
}

.spm-layout-preview-card.is-ready {
  visibility: visible;
  animation: spmLpCardIn 0.16s ease;
}

@keyframes spmLpCardIn {
  from {
    opacity: 0;
    transform: translateY(4px) scale(0.97);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .spm-layout-preview-card.is-ready {
    animation: none;
  }
}

/* 16:9 迷你舞台 */
.spm-lp-stage {
  position: relative;
  aspect-ratio: 16 / 9;
  padding: 8px;
  border-radius: 6px;
  border: 1px solid var(--b3-border-color, #e2e8f0);
  background: var(--b3-theme-background, #ffffff);
  overflow: hidden;
}

.spm-lp-col {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  height: 100%;
  min-height: 0;
}

.spm-lp-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 100%;
}

.spm-lp-bar {
  height: 4px;
  border-radius: 2px;
  background: var(--b3-theme-on-surface, #94a3b8);
  opacity: 0.35;
  flex: none;
}

.spm-lp-bar--accent {
  background: var(--b3-theme-primary, #3b82f6);
  opacity: 0.85;
}

.spm-lp-bar--num {
  border-radius: 4px;
}

.spm-lp-bar--right {
  align-self: flex-end;
}

.spm-lp-h6 {
  height: 6px;
}

.spm-lp-h7 {
  height: 7px;
}

.spm-lp-h9 {
  height: 9px;
}

.spm-lp-h14 {
  height: 14px;
}

.spm-lp-w20 {
  width: 20%;
}

.spm-lp-w30 {
  width: 30%;
}

.spm-lp-w35 {
  width: 35%;
}

.spm-lp-w40 {
  width: 40%;
}

.spm-lp-w45 {
  width: 45%;
}

.spm-lp-w50 {
  width: 50%;
}

.spm-lp-w55 {
  width: 55%;
}

.spm-lp-w60 {
  width: 60%;
}

.spm-lp-w65 {
  width: 65%;
}

.spm-lp-w70 {
  width: 70%;
}

.spm-lp-w75 {
  width: 75%;
}

.spm-lp-w80 {
  width: 80%;
}

.spm-lp-w90 {
  width: 90%;
}

.spm-lp-card {
  min-height: 0;
  border-radius: 4px;
  border: 1px solid var(--b3-border-color, #e2e8f0);
  background: var(--b3-theme-surface, #f1f5f9);
}

/* 多栏：通栏标题 + 3 栏 */
.spm-lp-cols3 {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 5px;
}

.spm-lp-cols3 .spm-lp-col {
  gap: 3px;
}

/* 四叶草：2x2 田字 */
.spm-lp-clover {
  height: 100%;
  display: grid;
  grid-template-columns: 1fr 1fr;
  grid-template-rows: 1fr 1fr;
  gap: 5px;
}

/* 图文左右分栏 */
.spm-lp-split {
  height: 100%;
  display: flex;
  gap: 5px;
}

.spm-lp-text {
  flex: 58 1 0%;
  height: auto;
}

.spm-lp-img {
  flex: 42 1 0%;
  border-radius: 4px;
  background: linear-gradient(135deg, var(--b3-theme-primary-lighter, rgba(59, 130, 246, 0.2)), var(--b3-theme-primary-light, rgba(59, 130, 246, 0.5)));
}

/* 时间线：渐变轨道 + 节点徽章 + 步骤卡片 */
.spm-lp-timeline {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.spm-lp-timeline__track {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 14px;
  padding: 0 12%;
  flex: none;
}

.spm-lp-timeline__track::before {
  content: "";
  position: absolute;
  left: 12%;
  right: 12%;
  top: 50%;
  height: 2px;
  transform: translateY(-50%);
  background: linear-gradient(90deg, var(--b3-theme-primary, #3b82f6), var(--b3-theme-primary-light, rgba(59, 130, 246, 0.4)));
  opacity: 0.5;
}

.spm-lp-node {
  position: relative;
  z-index: 1;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--b3-theme-primary, #3b82f6);
  box-shadow: 0 0 0 2px var(--b3-theme-background, #ffffff);
}

.spm-lp-timeline__cards {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 5px;
}

.spm-lp-timeline__cards .spm-lp-card {
  flex: 1;
}

/* 大字报：中央径向发光 + 巨型数值 */
.spm-lp-fact {
  position: relative;
}

.spm-lp-fact__glow {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 72px;
  height: 72px;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  background: radial-gradient(circle, var(--b3-theme-primary-light, rgba(59, 130, 246, 0.35)) 0%, transparent 70%);
}

/* 引言：巨型引号水印 */
.spm-lp-quote {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
}

.spm-lp-quote__mark {
  position: absolute;
  top: -4px;
  left: 4px;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 26px;
  line-height: 1;
  color: var(--b3-theme-primary, #3b82f6);
  opacity: 0.18;
}

/* 介绍：圆形头像框 */
.spm-lp-intro {
  height: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
}

.spm-lp-avatar {
  flex: none;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 2px solid var(--b3-theme-primary-light, rgba(59, 130, 246, 0.4));
  background: var(--b3-theme-surface, #f1f5f9);
}

.spm-lp-intro .spm-lp-col {
  flex: 1;
  height: auto;
}

/* 宣言：跟随主题亮暗，巨字条取主题前景色保证高对比，底部强调饰块 */
.spm-lp-statement {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
}

.spm-lp-statement__giant {
  width: 65%;
  height: 10px;
  border-radius: 2px;
  background: var(--b3-theme-on-background, #1e293b);
  opacity: 0.92;
}

.spm-lp-statement__foot {
  position: absolute;
  bottom: 8px;
  left: 50%;
  transform: translateX(-50%);
  width: 26px;
  height: 3px;
  border-radius: 1px;
  background: var(--b3-theme-primary, #3b82f6);
}

/* 章节页：超大序号 + 饰线 */
.spm-lp-chapter {
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 3px;
}

.spm-lp-chapter__no {
  font-size: 24px;
  font-weight: 800;
  line-height: 1;
  letter-spacing: 0.02em;
  color: var(--b3-theme-primary, #3b82f6);
  opacity: 0.9;
}

.spm-lp-chapter__rule {
  width: 26px;
  height: 2px;
  background: var(--b3-theme-primary, #3b82f6);
  opacity: 0.7;
}

/* 对比：左右双栏 + 中缝 VS 徽标 */
.spm-lp-versus {
  height: 100%;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: 5px;
}

.spm-lp-versus__mid {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

.spm-lp-versus__mid::before {
  content: "";
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  background: linear-gradient(180deg, var(--b3-theme-primary, #3b82f6), var(--b3-theme-primary-light, rgba(59, 130, 246, 0.4)));
  opacity: 0.5;
}

.spm-lp-versus__badge {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--b3-theme-primary, #3b82f6);
  color: #ffffff;
  font-size: 7px;
  font-weight: 700;
  letter-spacing: 0.02em;
  box-shadow: 0 0 0 2px var(--b3-theme-background, #ffffff);
}

/* 卡片文字：名称 + 描述 */
.spm-lp-meta {
  padding: 6px 2px 2px;
}

.spm-lp-meta__name {
  font-size: 11px;
  font-weight: 600;
  color: var(--b3-theme-on-surface, #334155);
}

.spm-lp-meta__desc {
  margin-top: 2px;
  font-size: 10.5px;
  line-height: 1.45;
  color: var(--b3-theme-on-surface, #64748b);
  opacity: 0.85;
}
</style>
