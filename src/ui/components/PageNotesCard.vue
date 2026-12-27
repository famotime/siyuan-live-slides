<template>
  <div class="spm-card-control">
    <div class="spm-control-header">
      <div class="spm-control-title-group">
        <div
          class="spm-control-title b3-tooltips b3-tooltips__se"
          aria-label="正文备注块驱动 · 仅演讲者视图可见"
        >
          <SlidesIcon name="presenter" />
          <span>演讲者提词</span>
        </div>
      </div>
      <div v-if="isAiScriptEnabled" class="spm-notes-header-actions">
        <button
          type="button"
          class="spm-btn-primary b3-tooltips b3-tooltips__sw"
          :class="{ 'is-loading': isGeneratingNotes }"
          :disabled="isGeneratingNotes"
          aria-label="AI 自动生成本页讲稿提示块"
          @click="$emit('generateNotes')"
        >
          <span v-if="isGeneratingNotes" class="spm-btn-spinner"></span>
          <SlidesIcon v-else name="sparkles" />
          <span>{{ isGeneratingNotes ? '提炼中...' : 'AI 讲稿' }}</span>
        </button>
        <button
          type="button"
          class="spm-btn-icon b3-tooltips b3-tooltips__w"
          aria-label="打开 AI 讲稿服务配置"
          @click="$emit('openSetting')"
        >
          <SlidesIcon name="settings" />
        </button>
      </div>
    </div>

    <!-- 提词状态与预览卡片 -->
    <div v-if="isGeneratingNotes" class="spm-note-loading-box">
      <div class="spm-loading-spinner"></div>
      <div class="spm-loading-text">
        <span class="spm-loading-title">AI 正在提炼本页演讲提词...</span>
        <span class="spm-loading-desc">根据幻灯片上下文智能编写口播要点，请稍候</span>
      </div>
    </div>

    <div v-else-if="pageNotes" class="spm-note-status-box">
      <div class="spm-note-status-badge">
        <span class="spm-badge-dot"></span>
        <span>已配置正文讲稿</span>
      </div>
      <div class="spm-note-preview-text" :title="pageNotes">
        {{ notePreviewSnippet }}
      </div>
      <div class="spm-action-grid" style="margin-top: 6px;">
        <button
          class="spm-btn-action b3-tooltips b3-tooltips__se"
          aria-label="在正文编辑区定位并高亮此讲稿备注块"
          @click="$emit('locateNoteBlock')"
        >
          <SlidesIcon name="search" />
          <span>定位讲稿块</span>
        </button>
        <button
          class="spm-btn-action b3-tooltips b3-tooltips__sw"
          aria-label="在本页末尾追加新的讲稿提示块"
          @click="$emit('addNoteBlock')"
        >
          <SlidesIcon name="insert-below" />
          <span>追加讲稿块</span>
        </button>
      </div>
    </div>

    <div v-else class="spm-note-empty-box">
      <div class="spm-note-empty-hint">本页暂无讲稿备注块</div>
      <button
        class="spm-btn-action b3-tooltips b3-tooltips__s"
        style="width: 100%; margin-top: 6px;"
        aria-label="在当前页末尾插入默认演讲备注提示块"
        @click="$emit('addNoteBlock')"
      >
        <SlidesIcon name="insert-below" />
        <span>添加讲稿备注块</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SlidesIcon from '@/ui/components/SlidesIcon.vue'
import { isFeatureEnabled } from '@/feature-flags/feature-flags'

/**
 * 演讲者提词卡（自 PageInspectorSection 拆分，RF-039）
 * 正文备注块驱动的单页讲稿操作：AI 提词生成、讲稿块定位与追加；
 * 批量跨页操作收敛于「增加讲稿块」全局动作，本卡不承载批量入口。
 */

const props = defineProps<{
  pageNotes?: string
  isGeneratingNotes?: boolean
}>()

defineEmits<{
  (e: 'generateNotes'): void
  (e: 'openSetting'): void
  (e: 'locateNoteBlock'): void
  (e: 'addNoteBlock'): void
}>()

// AI 讲稿入口由 aiScript 构建期开关控制
const isAiScriptEnabled = computed(() => isFeatureEnabled('aiScript'))

const notePreviewSnippet = computed(() => {
  if (!props.pageNotes) return ''
  const clean = props.pageNotes.replace(/[\r\n]+/g, ' ').trim()
  return clean.length > 50 ? clean.slice(0, 50) + '...' : clean
})
</script>

<style scoped lang="scss">
.spm-notes-header-actions {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.spm-btn-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 3px 8px;
  font-size: 11px;
  font-weight: 500;
  border-radius: 4px;
  border: 1px solid var(--b3-theme-primary);
  background: var(--b3-theme-primary);
  color: var(--b3-theme-on-primary, #ffffff);
  cursor: pointer;
  transition: all 0.15s ease;
  line-height: 1.4;

  .slides-icon,
  svg {
    width: 12px;
    height: 12px;
    color: currentColor;
  }

  &:hover:not(:disabled) {
    opacity: 0.92;
    box-shadow: 0 1px 4px rgba(var(--b3-theme-primary-rgb, 59, 130, 246), 0.35);
  }

  &:active:not(:disabled) {
    transform: scale(0.97);
  }

  &:disabled,
  &.is-loading {
    opacity: 0.75;
    cursor: not-allowed;
  }
}

.spm-btn-spinner {
  width: 11px;
  height: 11px;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: spm-spin 0.8s linear infinite;
  display: inline-block;
  flex-shrink: 0;
}

.spm-btn-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 1px solid transparent;
  background: transparent;
  color: var(--b3-theme-on-surface);
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background: var(--b3-theme-surface-lighter, rgba(0, 0, 0, 0.06));
    border-color: var(--b3-border-color);
    color: var(--b3-theme-primary);
  }

  .slides-icon,
  svg {
    width: 14px;
    height: 14px;
    color: currentColor;
  }
}

.spm-note-loading-box {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  background: var(--b3-theme-surface-light, rgba(0, 0, 0, 0.03));
  border-radius: 6px;
  border: 1px dashed var(--b3-theme-primary);
  font-size: 12px;
}

.spm-loading-spinner {
  width: 20px;
  height: 20px;
  border: 2px solid rgba(var(--b3-theme-primary-rgb, 66, 133, 244), 0.2);
  border-top-color: var(--b3-theme-primary);
  border-radius: 50%;
  animation: spm-spin 0.8s cubic-bezier(0.5, 0.1, 0.4, 0.9) infinite;
  flex-shrink: 0;
}

.spm-loading-text {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.spm-loading-title {
  font-weight: 500;
  color: var(--b3-theme-primary);
  font-size: 12px;
}

.spm-loading-desc {
  font-size: 11px;
  color: var(--b3-theme-on-surface);
  opacity: 0.7;
  line-height: 1.3;
}

@keyframes spm-spin {
  0% {
    transform: rotate(0deg);
  }
  100% {
    transform: rotate(360deg);
  }
}

.spm-note-status-box,
.spm-note-empty-box {
  display: flex;
  flex-direction: column;
  padding: 8px 10px;
  background: var(--b3-theme-surface-light, rgba(0, 0, 0, 0.03));
  border-radius: 6px;
  border: 1px solid var(--b3-border-color, rgba(0, 0, 0, 0.08));
  font-size: 12px;
}

.spm-note-status-badge {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 500;
  color: var(--b3-theme-primary);
  margin-bottom: 4px;
}

.spm-badge-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--b3-theme-primary);
}

.spm-note-preview-text {
  color: var(--b3-theme-on-surface);
  opacity: 0.85;
  line-height: 1.4;
  word-break: break-word;
}

.spm-note-empty-hint {
  color: var(--b3-theme-on-surface);
  opacity: 0.6;
  text-align: center;
  padding: 4px 0;
}
</style>
