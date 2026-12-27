<template>
  <div class="spm-transition-selector" :class="{ 'spm-transition-selector--no-header': hideHeader }">
    <div v-if="!hideHeader" class="spm-transition-selector__header">{{ title || '转场动效' }}</div>
    <div class="spm-transition-list">
      <div
        v-for="trans in displayedTransitions"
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
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  modelValue?: string
  hideHeader?: boolean
  title?: string
  /** 是否在顶部显示“跟随全局”默认选项（页面级转场启用，全局默认转场不启用） */
  allowInherit?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'change', value: string): void
}>()

const inheritOption = {
  name: '',
  label: '跟随全局',
  desc: '跟随全局：继承文档级的默认转场动效设置',
}

const transitions = [
  { name: 'slide-left', label: '向左滑入', desc: '向左滑入：页面从右侧向左平滑推入，最通用标准的横向幻灯片动效' },
  { name: 'slide-right', label: '向右滑入', desc: '向右滑入：页面从左侧向右平滑推入，适合倒序回退或逆向章节叙述' },
  { name: 'slide-up', label: '向上推入', desc: '向上推入：页面从底部向上平滑推入，适合纵向展开或纵深层级展示' },
  { name: 'fade', label: '淡入淡出', desc: '淡入淡出：透明度平滑渐变过度，典雅柔和，适合学术长篇与沉浸叙事' },
  { name: 'zoom', label: '缩放进入', desc: '缩放进入：页面由中心向外平滑放大，富有动感冲击力，适合聚焦重点' },
  { name: 'dip', label: '黑场过渡', desc: '黑场过渡：经暗场渐明再浮现页面，电影感最强的章节切换' },
  { name: 'flash', label: '闪光进入', desc: '闪光进入：短暂高亮闪烁后呈现页面，适合强调爆点与高潮揭示' },
  { name: 'dissolve', label: '模糊溶解', desc: '模糊溶解：失焦虚化与透明度同步渐变，柔和诗意，适合回忆与过渡' },
  { name: 'inkwash', label: '水墨晕染', desc: '水墨晕染：墨色由淡至浓再晕开，中式意境切换，适合国风主题' },
  { name: 'wipe', label: '擦除切换', desc: '擦除切换：旧页横向擦出、新页横向擦入，利落的方向性切换' },
]

const displayedTransitions = computed(() =>
  props.allowInherit ? [inheritOption, ...transitions] : transitions,
)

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
