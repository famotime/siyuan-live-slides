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

  <LayoutPreviewCard
    ref="previewCardRef"
    :hover-layout="hoverLayout"
    :hover-layout-info="hoverLayoutInfo"
    :card-ready="cardReady"
    :card-style="cardStyle"
  />
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import SlidesIcon from './SlidesIcon.vue'
import LayoutPreviewCard from './LayoutPreviewCard.vue'
import { isLayoutEnabled } from '@/feature-flags/feature-flags'
import { layoutGroups } from './layout-picker-options'
import { useHoverPreviewCard } from './useHoverPreviewCard'

const props = defineProps<{
  modelValue?: string
  hideHeader?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'change', value: string): void
}>()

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

const pickerRef = ref<HTMLElement | null>(null)
const previewCardRef = ref<{ cardEl?: HTMLElement | null } | null>(null)

const {
  hoverLayout,
  hoverLayoutInfo,
  cardReady,
  cardStyle,
  onItemEnter,
  onItemLeave,
  hideCard,
} = useHoverPreviewCard({
  pickerRef,
  getCardEl: () => previewCardRef.value?.cardEl ?? null,
  items: layoutGroups.flatMap(group => group.items),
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
</style>
