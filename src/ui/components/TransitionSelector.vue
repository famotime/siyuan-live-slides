<template>
  <div class="spm-transition-selector" :class="{ 'spm-transition-selector--no-header': hideHeader }">
    <div v-if="!hideHeader" class="spm-transition-selector__header">{{ title || '转场动效' }}</div>
    <div class="spm-transition-list">
      <div
        v-for="trans in primaryTransitions"
        :key="trans.name || '__inherit__'"
        class="spm-transition-item"
        :class="{
          active: (modelValue || '') === trans.name,
          'is-inherit': trans.name === '',
        }"
        :aria-label="trans.desc"
        @click="selectTransition(trans.name)"
      >
        <div class="spm-transition-meta">
          <span class="spm-transition-label">{{ trans.label }}</span>
        </div>
        <!-- 跟随全局图标 / 悬停动效预览小方块 -->
        <div
          v-if="trans.name === ''"
          class="spm-transition-preview-box spm-transition-preview-box--inherit"
          aria-hidden="true"
        >
          <svg viewBox="0 0 16 16" class="spm-inherit-icon" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M13 8a5 5 0 1 1-1.46-3.54" />
            <polyline points="13 3 13 6 10 6" />
          </svg>
        </div>
        <div v-else class="spm-transition-preview-box">
          <div class="spm-anim-cube" :class="'anim-' + trans.name"></div>
        </div>
      </div>
    </div>

    <!-- 高级设置折叠栏（复用全局 .spm-advanced-menu 样式）：后 6 种转场动效 + 自定义动效时长 + 恢复默认 -->
    <div class="spm-advanced-menu" :class="{ 'is-expanded': isAdvancedOpen }">
      <button
        type="button"
        class="spm-advanced-toggle b3-tooltips b3-tooltips__nw"
        :aria-expanded="isAdvancedOpen"
        :aria-label="isAdvancedOpen ? '点击收起高级转场设置' : '点击展开更多转场动效与动效时长设置'"
        @click="isAdvancedOpen = !isAdvancedOpen"
      >
        <span class="spm-advanced-toggle-label">
          <SlidesIcon name="settings" class="spm-advanced-settings-icon" />
          <span class="spm-advanced-title">高级设置</span>
          <span class="spm-advanced-pill">动效 / 时长</span>
          <span v-if="!isAdvancedOpen && hasActiveAdvanced" class="spm-advanced-dot" aria-hidden="true"></span>
        </span>
        <span class="spm-advanced-toggle-action">
          <span class="spm-advanced-state-text">{{ isAdvancedOpen ? '收起' : '展开' }}</span>
          <SlidesIcon name="chevron-right" class="spm-advanced-chevron" />
        </span>
      </button>

      <div v-if="isAdvancedOpen" class="spm-advanced-content">
        <div class="spm-transition-list">
          <div
            v-for="trans in advancedTransitions"
            :key="trans.name"
            class="spm-transition-item"
            :class="{ active: (modelValue || '') === trans.name }"
            :aria-label="trans.desc"
            @click="selectTransition(trans.name)"
          >
            <div class="spm-transition-meta">
              <span class="spm-transition-label">{{ trans.label }}</span>
            </div>
            <div class="spm-transition-preview-box">
              <div class="spm-anim-cube" :class="'anim-' + trans.name"></div>
            </div>
          </div>
        </div>

        <div class="spm-duration-row">
          <label class="spm-duration-label">动效时长</label>
          <div class="spm-duration-input-wrap">
            <input
              type="number"
              class="spm-duration-input"
              min="100"
              max="3000"
              step="50"
              :value="duration || ''"
              :placeholder="effectivePlaceholder"
              aria-label="转场动效时长（毫秒，100~3000）"
              @input="onDurationInput"
              @change="onDurationChange"
            />
            <span class="spm-duration-unit">ms</span>
          </div>
          <button
            type="button"
            class="spm-duration-reset"
            :disabled="!duration"
            title="恢复默认时长（不改变已选动效）"
            @click="resetDuration"
          >
            恢复默认
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SlidesIcon from '@/ui/components/SlidesIcon.vue'

const props = defineProps<{
  modelValue?: string
  duration?: string
  placeholderDuration?: string
  hideHeader?: boolean
  title?: string
  /** 是否在顶部显示“跟随全局”默认选项（页面级转场启用，全局默认转场不启用） */
  allowInherit?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'change', value: string): void
  (e: 'update:duration', value: string): void
  (e: 'change:duration', value: string): void
}>()

const inheritOption = {
  name: '',
  label: '跟随全局',
  desc: '跟随全局：继承文档级的默认转场动效设置',
}

const basicTransitions = [
  { name: 'fade', label: '淡入淡出', desc: '淡入淡出：透明度平滑渐变过度，典雅柔和，适合学术长篇与沉浸叙事', defaultMs: 300 },
  { name: 'slide-up', label: '向上推入', desc: '向上推入：页面从底部向上平滑推入，适合纵向展开或纵深层级展示', defaultMs: 300 },
  { name: 'slide-left', label: '向左滑入', desc: '向左滑入：页面从右侧向左平滑推入，最通用标准的横向幻灯片动效', defaultMs: 420 },
  { name: 'slide-right', label: '向右滑入', desc: '向右滑入：页面从左侧向右平滑推入，适合倒序回退或逆向章节叙述', defaultMs: 420 },
]

const advancedTransitions = [
  { name: 'zoom', label: '缩放进入', desc: '缩放进入：页面由中心向外平滑放大，富有动感冲击力，适合聚焦重点', defaultMs: 300 },
  { name: 'dip', label: '黑场过渡', desc: '黑场过渡：经暗场渐明再浮现页面，电影感最强的章节切换', defaultMs: 700 },
  { name: 'flash', label: '闪光进入', desc: '闪光进入：短暂高亮闪烁后呈现页面，适合强调爆点与高潮揭示', defaultMs: 650 },
  { name: 'dissolve', label: '模糊溶解', desc: '模糊溶解：失焦虚化与透明度同步渐变，柔和诗意，适合回忆与过渡', defaultMs: 500 },
  { name: 'inkwash', label: '水墨晕染', desc: '水墨晕染：墨色由淡至浓再晕开，中式意境切换，适合国风主题', defaultMs: 1100 },
  { name: 'wipe', label: '擦除切换', desc: '擦除切换：旧页横向擦出、新页横向擦入，利落的方向性切换', defaultMs: 550 },
]

const allTransitions = [...basicTransitions, ...advancedTransitions]
const advancedNameSet = new Set(advancedTransitions.map(t => t.name))

const primaryTransitions = computed(() =>
  props.allowInherit ? [inheritOption, ...basicTransitions] : basicTransitions,
)

const hasActiveAdvanced = computed(() =>
  advancedNameSet.has(props.modelValue || '') || Boolean(props.duration),
)

const isAdvancedOpen = ref(hasActiveAdvanced.value)

watch(
  () => [props.modelValue, props.duration] as const,
  () => {
    if (hasActiveAdvanced.value) {
      isAdvancedOpen.value = true
    }
  },
)

const effectivePlaceholder = computed(() => {
  if (props.placeholderDuration) return props.placeholderDuration
  const matched = allTransitions.find(t => t.name === props.modelValue)
  if (matched) return String(matched.defaultMs)
  return props.allowInherit ? '跟随全局' : '300'
})

function normalizeDurationValue(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  const num = Math.round(parseFloat(trimmed))
  if (!Number.isFinite(num) || num <= 0) return ''
  return String(Math.min(3000, Math.max(100, num)))
}

function onDurationInput(ev: Event) {
  const raw = (ev.target as HTMLInputElement).value
  const normalized = raw.trim() === '' ? '' : normalizeDurationValue(raw)
  emit('update:duration', normalized)
}

function onDurationChange(ev: Event) {
  const input = ev.target as HTMLInputElement
  const normalized = normalizeDurationValue(input.value)
  input.value = normalized
  emit('update:duration', normalized)
  emit('change:duration', normalized)
}

function resetDuration() {
  emit('update:duration', '')
  emit('change:duration', '')
}

function selectTransition(name: string) {
  emit('update:modelValue', name)
  emit('change', name)
}
</script>

<style scoped>
.spm-transition-selector {
  padding: 8px;
  container-type: inline-size;
}

.spm-transition-selector.spm-transition-selector--no-header {
  padding: 0;
}

.spm-transition-selector__header {
  font-size: 12px;
  font-weight: 600;
  margin-bottom: 6px;
  color: var(--b3-theme-on-surface, #475569);
}

.spm-transition-list {
  display: grid;
  grid-template-columns: 1fr;
  gap: 6px;
}

@container (min-width: 220px) {
  .spm-transition-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.spm-transition-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
  padding: 6px 8px;
  border-radius: 4px;
  cursor: pointer;
  border: 1px solid var(--b3-border-color, #e2e8f0);
  background: var(--b3-theme-background, #ffffff);
  color: var(--b3-theme-on-surface, #475569);
  transition: all 0.15s ease;
}

.spm-transition-item.is-inherit {
  grid-column: 1 / -1;
}

.spm-transition-item:hover {
  background: var(--b3-theme-primary-lightest, var(--b3-list-hover, rgba(59, 130, 246, 0.08)));
  border-color: var(--b3-theme-primary, #3b82f6);
  color: var(--b3-theme-primary, #3b82f6);
}

.spm-transition-item:hover .spm-transition-label,
.spm-transition-item:hover .spm-transition-name {
  color: var(--b3-theme-primary, #3b82f6);
}

.spm-transition-item:hover .spm-transition-name {
  opacity: 0.85;
}

.spm-transition-item.active {
  background: var(--b3-theme-primary-lightest, rgba(59, 130, 246, 0.12));
  border-color: var(--b3-theme-primary, #3b82f6);
  color: var(--b3-theme-primary, #3b82f6);
  font-weight: 600;
}

.spm-transition-item.active .spm-transition-label,
.spm-transition-item.active .spm-transition-name {
  color: var(--b3-theme-primary, #3b82f6);
}

.spm-transition-meta {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  font-size: 12px;
}

.spm-transition-label {
  color: inherit;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: color 0.15s ease;
}

.spm-transition-name {
  font-size: 10px;
  opacity: 0.6;
  color: inherit;
  transition: all 0.15s ease;
}

.spm-transition-preview-box {
  width: 24px;
  height: 18px;
  flex-shrink: 0;
  background: var(--b3-border-color, #e2e8f0);
  border-radius: 2px;
  overflow: hidden;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

.spm-transition-preview-box--inherit {
  background: transparent;
  border: 1px dashed var(--b3-border-color, #cbd5e1);
  color: var(--b3-theme-on-surface, #64748b);
  opacity: 0.78;
}

.spm-transition-item.active .spm-transition-preview-box--inherit,
.spm-transition-item:hover .spm-transition-preview-box--inherit {
  border-color: var(--b3-theme-primary, #3b82f6);
  color: var(--b3-theme-primary, #3b82f6);
  opacity: 1;
}

.spm-inherit-icon {
  width: 12px;
  height: 12px;
  display: block;
}

.spm-anim-cube {
  width: 14px;
  height: 10px;
  background: #3b82f6;
  border-radius: 1px;
}

.spm-transition-item:hover .anim-slide-left {
  animation: previewSlideLeft 0.8s infinite ease-in-out;
}
.spm-transition-item:hover .anim-slide-right {
  animation: previewSlideRight 0.8s infinite ease-in-out;
}
.spm-transition-item:hover .anim-slide-up {
  animation: previewSlideUp 0.8s infinite ease-in-out;
}
.spm-transition-item:hover .anim-fade {
  animation: previewFade 0.8s infinite ease-in-out;
}
.spm-transition-item:hover .anim-zoom {
  animation: previewZoom 0.8s infinite ease-in-out;
}
.spm-transition-item:hover .anim-dip {
  animation: previewDip 1.2s infinite ease-in-out;
}
.spm-transition-item:hover .anim-flash {
  animation: previewFlash 1s infinite ease-out;
}
.spm-transition-item:hover .anim-dissolve {
  animation: previewDissolve 1.1s infinite ease-in-out;
}
.spm-transition-item:hover .anim-inkwash {
  animation: previewInkwash 1.3s infinite cubic-bezier(0.4, 0, 0.2, 1);
}
.spm-transition-item:hover .anim-wipe {
  animation: previewWipe 1s infinite ease-in-out;
}

@keyframes previewSlideLeft {
  0% { transform: translateX(12px); opacity: 0; }
  50% { transform: translateX(0); opacity: 1; }
  100% { transform: translateX(-12px); opacity: 0; }
}

@keyframes previewSlideRight {
  0% { transform: translateX(-12px); opacity: 0; }
  50% { transform: translateX(0); opacity: 1; }
  100% { transform: translateX(12px); opacity: 0; }
}

@keyframes previewSlideUp {
  0% { transform: translateY(8px); opacity: 0; }
  50% { transform: translateY(0); opacity: 1; }
  100% { transform: translateY(-8px); opacity: 0; }
}

@keyframes previewFade {
  0%, 100% { opacity: 0.2; }
  50% { opacity: 1; }
}

@keyframes previewZoom {
  0% { transform: scale(0.4); opacity: 0; }
  50% { transform: scale(1); opacity: 1; }
  100% { transform: scale(1.3); opacity: 0; }
}

@keyframes previewDip {
  0% { opacity: 1; filter: brightness(1); }
  38%, 62% { opacity: 1; filter: brightness(0); }
  100% { opacity: 1; filter: brightness(1); }
}

@keyframes previewFlash {
  0% { opacity: 0; filter: brightness(6) contrast(1.6); }
  35% { opacity: 1; filter: brightness(2.4); }
  70%, 100% { opacity: 0.2; filter: brightness(1); }
}

@keyframes previewDissolve {
  0%, 100% { opacity: 0.12; filter: blur(5px); }
  50% { opacity: 1; filter: blur(0); }
}

@keyframes previewInkwash {
  0% { opacity: 0; clip-path: circle(0% at 28% 62%); filter: grayscale(1) contrast(1.35) blur(1.5px); }
  35% { opacity: 1; clip-path: circle(65% at 28% 62%); filter: grayscale(0.85) contrast(1.2) blur(0.8px); }
  70% { opacity: 1; clip-path: circle(140% at 28% 62%); filter: grayscale(0) contrast(1) blur(0); }
  100% { opacity: 0; clip-path: circle(140% at 28% 62%); filter: grayscale(1) blur(1.5px); }
}

@keyframes previewWipe {
  0% { clip-path: inset(0 100% 0 0); opacity: 1; }
  45%, 75% { clip-path: inset(0 0 0 0); opacity: 1; }
  100% { clip-path: inset(0 0 0 100%); opacity: 1; }
}

.spm-advanced-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--b3-theme-primary, #3b82f6);
  flex-shrink: 0;
}

.spm-duration-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-top: 6px;
  border-top: 1px solid var(--b3-border-color, #e2e8f0);
}

.spm-duration-label {
  font-size: 11px;
  color: var(--b3-theme-on-surface, #475569);
  white-space: nowrap;
  flex-shrink: 0;
}

.spm-duration-input-wrap {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  border: 1px solid var(--b3-border-color, #e2e8f0);
  border-radius: 4px;
  background: var(--b3-theme-background, #ffffff);
  padding: 0 6px;
  height: 24px;
}

.spm-duration-input-wrap:focus-within {
  border-color: var(--b3-theme-primary, #3b82f6);
}

.spm-duration-input {
  flex: 1;
  min-width: 0;
  width: 100%;
  border: none;
  outline: none;
  background: transparent;
  color: var(--b3-theme-on-background, #1e293b);
  font-size: 11px;
  padding: 0;
}

.spm-duration-unit {
  font-size: 10px;
  color: var(--b3-theme-on-surface, #94a3b8);
  margin-left: 3px;
  flex-shrink: 0;
}

.spm-duration-reset {
  height: 24px;
  padding: 0 7px;
  font-size: 11px;
  white-space: nowrap;
  flex-shrink: 0;
  border-radius: 4px;
  border: 1px solid var(--b3-border-color, #e2e8f0);
  background: var(--b3-theme-background, #ffffff);
  color: var(--b3-theme-on-surface, #475569);
  cursor: pointer;
  transition: all 0.15s ease;
}

.spm-duration-reset:hover:not(:disabled) {
  border-color: var(--b3-theme-primary, #3b82f6);
  color: var(--b3-theme-primary, #3b82f6);
}

.spm-duration-reset:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

@media (prefers-reduced-motion: reduce) {
  .spm-transition-item:hover .spm-transition-preview-box--inherit {
  background: transparent;
  border: 1px dashed var(--b3-border-color, #cbd5e1);
  color: var(--b3-theme-on-surface, #64748b);
  opacity: 0.78;
}

.spm-transition-item.active .spm-transition-preview-box--inherit,
.spm-transition-item:hover .spm-transition-preview-box--inherit {
  border-color: var(--b3-theme-primary, #3b82f6);
  color: var(--b3-theme-primary, #3b82f6);
  opacity: 1;
}

.spm-inherit-icon {
  width: 12px;
  height: 12px;
  display: block;
}

.spm-anim-cube {
    animation: none !important;
  }
}
</style>
