<template>
  <div class="spm-section spm-section--doc">
    <div class="spm-section-header">
      <span>全局演示配置</span>
    </div>

    <!-- 主题切换 -->
    <div class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <div
            class="spm-control-title b3-tooltips b3-tooltips__se"
            aria-label="全局幻灯片视觉设计范式"
          >
            <SlidesIcon name="palette" />
            <span>幻灯片主题</span>
          </div>
        </div>
      </div>
      <div class="spm-theme-card-grid">
        <button
          v-for="(item, idx) in themeOptions"
          :key="item.value"
          type="button"
          class="spm-theme-card b3-tooltips"
          :class="[
            'is-' + item.value,
            idx % 3 === 0 ? 'b3-tooltips__ne' : idx % 3 === 2 ? 'b3-tooltips__nw' : 'b3-tooltips__n',
            { active: docTheme === item.value },
          ]"
          :aria-label="item.desc"
          @click="$emit('update:docTheme', item.value)"
        >
          <span class="spm-theme-card-preview" :class="'theme-preview--' + item.value" aria-hidden="true">
            <span class="spm-theme-card-canvas">
              <span class="spm-theme-card-title">Aa</span>
              <span class="spm-theme-card-lines">
                <span class="spm-theme-card-line is-primary"></span>
                <span class="spm-theme-card-line is-secondary"></span>
              </span>
            </span>
            <span v-if="docTheme === item.value" class="spm-bg-swatch-check">✓</span>
          </span>
          <span class="spm-theme-card-label">{{ item.label }}</span>
        </button>
      </div>
    </div>

    <!-- 演示背景 (Presentation Background) -->
    <div class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <div
            class="spm-control-title b3-tooltips b3-tooltips__se"
            aria-label="全篇幻灯片统一底色、微渐变或壁纸"
          >
            <SlidesIcon name="palette" />
            <span>演示背景</span>
          </div>
        </div>
      </div>
      <div class="spm-bg-swatch-grid">
        <button
          v-for="(bg, idx) in presetBackgrounds"
          :key="bg.value || '__default__'"
          type="button"
          class="spm-bg-swatch b3-tooltips"
          :class="[
            idx % 3 === 0 ? 'b3-tooltips__ne' : idx % 3 === 2 ? 'b3-tooltips__nw' : 'b3-tooltips__n',
            { active: (docBackground || '') === bg.value, 'is-default': !bg.value },
          ]"
          :aria-label="bg.desc"
          @click="$emit('update:docBackground', bg.value)"
        >
          <span class="spm-bg-swatch-preview" :style="getBgPreviewStyle(bg.value)">
            <span class="spm-bg-swatch-aa" :class="'is-' + bg.mode">Aa</span>
            <span v-if="(docBackground || '') === bg.value" class="spm-bg-swatch-check">✓</span>
          </span>
          <span class="spm-bg-swatch-label">{{ bg.label }}</span>
        </button>
      </div>
      <div class="spm-bg-input-row">
        <span
          class="spm-bg-input-preview"
          :style="getBgPreviewStyle(docBackground || '')"
          aria-hidden="true"
        ></span>
        <input
          :value="docBackground || ''"
          class="spm-input spm-bg-input"
          placeholder="自定义：#hex / gradient / assets/..."
          @input="$emit('update:docBackground', ($event.target as HTMLInputElement).value)"
          @change="$emit('update:docBackground', ($event.target as HTMLInputElement).value)"
        />
        <button
          v-if="docBackground"
          type="button"
          class="spm-bg-input-clear b3-tooltips b3-tooltips__nw"
          aria-label="清除并恢复默认背景"
          @click="$emit('update:docBackground', '')"
        >
          ✕
        </button>
      </div>
    </div>

    <!-- 画幅比例 -->
    <div class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <div
            class="spm-control-title b3-tooltips b3-tooltips__se"
            aria-label="演讲屏幕投影宽高比"
          >
            <SlidesIcon name="ratio" />
            <span>画幅比例</span>
          </div>
        </div>
      </div>
      <div class="spm-segmented-group">
        <button
          v-for="opt in aspectRatioOptions"
          :key="opt.value"
          class="spm-segmented-item"
          :class="{ active: docAspectRatio === opt.value }"
          @click="$emit('update:docAspectRatio', opt.value)"
        >
          {{ opt.label }}
        </button>
      </div>
    </div>

    <!-- 间距风格 (Spacing) -->
    <div class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <div
            class="spm-control-title b3-tooltips b3-tooltips__se"
            aria-label="内衬、内容间隙与正文行距预设"
          >
            <SlidesIcon name="ratio" />
            <span>间距风格</span>
          </div>
        </div>
      </div>
      <div class="spm-segmented-group">
        <button
          v-for="opt in spacingOptions"
          :key="opt.value"
          class="spm-segmented-item b3-tooltips"
          :class="[opt.tooltipDir, { active: (docSpacing || 'normal') === opt.value }]"
          :aria-label="opt.desc"
          @click="$emit('update:docSpacing', opt.value)"
        >
          {{ opt.label }}
        </button>
      </div>
    </div>

    <!-- 全局默认转场 -->
    <div class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <div
            class="spm-control-title b3-tooltips b3-tooltips__se"
            aria-label="页面切换过渡动效（未单设转场的页面将继承此动效）"
          >
            <SlidesIcon name="transition" />
            <span>全局默认转场</span>
          </div>
        </div>
        <button
          type="button"
          class="spm-unify-btn b3-tooltips b3-tooltips__sw"
          aria-label="将所有页面的转场效果重置为跟随全局"
          :disabled="isBatchProcessing"
          @click="$emit('unifyTransitions')"
        >
          <SlidesIcon name="reset" />
          <span>统一动效</span>
        </button>
      </div>
      <TransitionSelector
        :model-value="docDefaultTransition"
        :duration="docDefaultTransitionDuration"
        :hide-header="true"
        @change="$emit('update:docDefaultTransition', $event)"
        @change:duration="$emit('update:docDefaultTransitionDuration', $event)"
      />
    </div>

    <!-- 全篇默认交错入场（P1-2 补全文档级 UI 入口，页面级未设置时继承） -->
    <div v-if="isFeatureEnabled('motionStagger')" class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <div
            class="spm-control-title b3-tooltips b3-tooltips__se"
            aria-label="全篇页面默认交错入场步长（单页未配置时继承；单页可单独覆盖）"
          >
            <SlidesIcon name="sparkles" />
            <span>默认交错入场</span>
          </div>
        </div>
      </div>
      <div class="spm-segmented-group">
        <button
          v-for="opt in docStaggerOptions"
          :key="opt.value || '__off__'"
          class="spm-segmented-item"
          :class="{ active: opt.value === 'auto' ? (docStagger === 'auto' || docStagger === '100') : (docStagger || '') === opt.value }"
          @click="$emit('update:docStagger', opt.value)"
        >
          {{ opt.label }}
        </button>
      </div>
    </div>

    <!-- 全篇默认动态背景（P1-2 补全文档级 UI 入口，单页未配置时继承） -->
    <div v-if="isFeatureEnabled('bgMotion')" class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <div
            class="spm-control-title b3-tooltips b3-tooltips__se"
            aria-label="全篇页面默认动态背景层（单页未配置时继承，单页可设为 none 关闭）"
          >
            <SlidesIcon name="sparkles" />
            <span>默认动态背景</span>
          </div>
        </div>
      </div>
      <div class="spm-segmented-group">
        <button
          v-for="opt in docBgMotionOptions"
          :key="opt.value || '__off__'"
          class="spm-segmented-item"
          :class="{ active: (docBgMotion || '') === opt.value }"
          @click="$emit('update:docBgMotion', opt.value)"
        >
          {{ opt.label }}
        </button>
      </div>
    </div>

    <!-- 全篇默认卡片风格（P1-2 补全文档级 UI 入口） -->
    <div v-if="isFeatureEnabled('cardStyle')" class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <div
            class="spm-control-title b3-tooltips b3-tooltips__se"
            aria-label="全篇页面默认卡片风格（跟随主题时 aurora 默认开启玻璃拟态）"
          >
            <SlidesIcon name="sparkles" />
            <span>默认卡片风格</span>
          </div>
        </div>
      </div>
      <div class="spm-segmented-group">
        <button
          v-for="opt in docCardStyleOptions"
          :key="opt.value || '__theme__'"
          class="spm-segmented-item"
          :class="{ active: (docCardStyle || '') === opt.value }"
          @click="$emit('update:docCardStyle', opt.value)"
        >
          {{ opt.label }}
        </button>
      </div>
    </div>

    <!-- 演示全局核心动作组 -->
    <div class="spm-card-control">
      <div class="spm-control-header">
        <div class="spm-control-title-group">
          <span class="spm-control-title">演示全局操作</span>
        </div>
      </div>
      <div class="spm-action-grid">
        <button
          class="spm-btn-action b3-tooltips b3-tooltips__se"
          aria-label="在当前文档下方开启分屏同步预览 (Alt+P)"
          @click="$emit('openBottomPreview')"
        >
          <SlidesIcon name="split-preview" />
          <span>分屏预览</span>
        </button>

        <!-- 演讲者视图（presenterMode 开关关闭时隐藏入口） -->
        <button
          v-if="isFeatureEnabled('presenterMode')"
          class="spm-btn-action b3-tooltips b3-tooltips__sw"
          aria-label="打开双屏演讲者控制台视窗 (Alt+M)"
          @click="$emit('openPresenter')"
        >
          <SlidesIcon name="presenter" />
          <span>演讲者视图</span>
        </button>

        <!-- 智能分页（分析长文本大纲与篇幅，自动插入分页线） -->
        <button
          v-if="isFeatureEnabled('smartSplit') && isFeatureEnabled('aiScript')"
          class="spm-btn-action b3-tooltips b3-tooltips__se"
          aria-label="智能分析长文本大纲与篇幅，自动插入分页线"
          @click="$emit('aiAutoSplit')"
        >
          <SlidesIcon name="sparkles" />
          <span>智能分页</span>
        </button>

        <!-- 清除分页 -->
        <button
          v-if="isFeatureEnabled('smartSplit') && isFeatureEnabled('aiScript')"
          class="spm-btn-action spm-btn-danger b3-tooltips b3-tooltips__sw"
          aria-label="一键清除当前文档中的所有幻灯片分页线（需二次确认）"
          :disabled="isBatchProcessing"
          @click="$emit('clearDividers')"
        >
          <SlidesIcon name="trash" />
          <span>清除分页</span>
        </button>

        <!-- 智能设置动效 -->
        <button
          v-if="isFeatureEnabled('smartAnimation')"
          class="spm-btn-action b3-tooltips b3-tooltips__se"
          aria-label="自动为正文各页标题及首块之外的后续内容块配置顺延 (+1) 逐步呈现动效"
          :disabled="isBatchProcessing"
          @click="$emit('autoAnimate')"
        >
          <SlidesIcon name="step" />
          <span>智能动效</span>
        </button>

        <!-- 清除动效 -->
        <button
          v-if="isFeatureEnabled('smartAnimation')"
          class="spm-btn-action spm-btn-danger b3-tooltips b3-tooltips__sw"
          aria-label="清除所有页面内容块的逐步显现与入场微动效配置（需二次确认）"
          :disabled="isBatchProcessing"
          @click="$emit('clearAnimations')"
        >
          <SlidesIcon name="trash" />
          <span>清除动效</span>
        </button>

        <!-- 增加讲稿块（识别规范化已有候选块 + 为缺少讲稿页新增默认块） -->
        <button
          v-if="isFeatureEnabled('speakerNotesBlocks')"
          class="spm-btn-action b3-tooltips b3-tooltips__se"
          aria-label="识别已有候选讲稿并为空白页新增默认讲稿块（不会重复添加）"
          :disabled="isBatchProcessing"
          @click="$emit('addOrIdentifyNotes')"
        >
          <SlidesIcon name="notes" />
          <span>增加讲稿块</span>
        </button>

        <!-- 清除讲稿块 -->
        <button
          v-if="isFeatureEnabled('speakerNotesBlocks')"
          class="spm-btn-action spm-btn-danger b3-tooltips b3-tooltips__sw"
          aria-label="物理删除文档中所有页面的全部讲稿备注块（需二次确认）"
          :disabled="isBatchProcessing"
          @click="$emit('clearNotes')"
        >
          <SlidesIcon name="trash" />
          <span>清除讲稿块</span>
        </button>

        <button
          v-if="isFeatureEnabled('exportHtml')"
          class="spm-btn-action b3-tooltips b3-tooltips__se"
          aria-label="打包导出离线单文件 HTML 幻灯片"
          @click="$emit('exportHtml')"
        >
          <SlidesIcon name="export-html" />
          <span>导出 HTML</span>
        </button>

        <button
          v-if="isFeatureEnabled('exportPdf')"
          class="spm-btn-action b3-tooltips b3-tooltips__sw"
          aria-label="打印生成 16:9 高清演示 PDF 讲义"
          @click="$emit('exportPdf')"
        >
          <SlidesIcon name="export-pdf" />
          <span>导出 PDF</span>
        </button>
      </div>
    </div>

    <!-- 高级设置（RF-048 拆分为独立子卡组件） -->
    <DocAdvancedSettingsCard
      :current-doc-id="currentDocId"
      @open-setting="$emit('openSetting')"
    />
  </div>
</template>

<script setup lang="ts">
import SlidesIcon from '@/ui/components/SlidesIcon.vue'
import TransitionSelector from '@/ui/components/TransitionSelector.vue'
import DocAdvancedSettingsCard from '@/ui/components/DocAdvancedSettingsCard.vue'
import { isFeatureEnabled } from '@/feature-flags/feature-flags'
import {
  themeOptions,
  presetBackgrounds,
  aspectRatioOptions,
  spacingOptions,
  docStaggerOptions,
  docBgMotionOptions,
  docCardStyleOptions,
} from '@/ui/components/doc-inspector-options'

defineProps<{
  docTheme: string
  docBackground?: string
  docAspectRatio: string
  docDefaultTransition: string
  docDefaultTransitionDuration?: string
  docSpacing?: string
  docStagger?: string
  docBgMotion?: string
  docCardStyle?: string
  isBatchProcessing?: boolean
  currentDocId?: string
}>()

defineEmits<{
  (e: 'update:docTheme', val: string): void
  (e: 'update:docBackground', val: string): void
  (e: 'update:docAspectRatio', val: string): void
  (e: 'update:docDefaultTransition', val: string): void
  (e: 'update:docDefaultTransitionDuration', val: string): void
  (e: 'unifyTransitions'): void
  (e: 'update:docSpacing', val: string): void
  (e: 'update:docStagger', val: string): void
  (e: 'update:docBgMotion', val: string): void
  (e: 'update:docCardStyle', val: string): void
  (e: 'openBottomPreview'): void
  (e: 'openPresenter'): void
  (e: 'addOrIdentifyNotes'): void
  (e: 'clearNotes'): void
  (e: 'autoAnimate'): void
  (e: 'clearAnimations'): void
  (e: 'aiAutoSplit'): void
  (e: 'clearDividers'): void
  (e: 'exportHtml'): void
  (e: 'exportPdf'): void
  (e: 'openSetting'): void
}>()

function getBgPreviewStyle(bgValue: string): Record<string, string> {
  const bg = (bgValue || '').trim()
  if (!bg) {
    return {
      background: 'linear-gradient(135deg, #f8fafc 50%, #090d16 50%)',
    }
  }
  if (/^(?:https?:\/\/|\/|data:|assets\/|\.\/assets\/)/i.test(bg)) {
    const normalized = bg.startsWith('assets/')
      ? `/${bg}`
      : bg.startsWith('./assets/')
        ? bg.slice(1)
        : bg
    return {
      backgroundImage: `url("${normalized}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    }
  }
  return { background: bg }
}
</script>

<style scoped>
.spm-unify-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 24px;
  padding: 0 9px;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  flex-shrink: 0;
  border-radius: 4px;
  border: 1px solid var(--b3-theme-primary, #3b82f6);
  background: var(--b3-theme-primary, #3b82f6);
  color: var(--b3-theme-on-primary, #ffffff);
  box-shadow: 0 1px 2px rgba(var(--b3-theme-primary-rgb, 59, 130, 246), 0.25);
  cursor: pointer;
  transition: filter 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease;
}

.spm-unify-btn:hover:not(:disabled) {
  filter: brightness(1.06);
  box-shadow: 0 2px 6px rgba(var(--b3-theme-primary-rgb, 59, 130, 246), 0.35);
}

.spm-unify-btn:active:not(:disabled) {
  filter: brightness(0.95);
}

.spm-unify-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
  box-shadow: none;
}
</style>
