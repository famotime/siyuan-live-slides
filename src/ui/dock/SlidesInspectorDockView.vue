<template>
  <div class="spm-slides-inspector">
    <!-- 面板顶栏 -->
    <div class="spm-inspector-topbar">
      <div class="spm-inspector-title">
        <svg class="slides-icon" style="fill: none !important" aria-hidden="true" viewBox="0 0 24 24">
          <rect x="2" y="3" width="20" height="14" rx="2" />
          <line x1="8" y1="21" x2="16" y2="21" />
          <line x1="12" y1="17" x2="12" y2="21" />
        </svg>
        <span>演示配置</span>
      </div>

      <div class="spm-inspector-topbar-actions">
        <!-- 导入 Slidev 演示文档（import 开关关闭时隐藏入口） -->
        <button
          v-if="isFeatureEnabled('import')"
          class="spm-icon-btn b3-tooltips b3-tooltips__sw"
          aria-label="导入 Slidev 演示文档 (.md / .zip)"
          @click="showImportDialog = true"
        >
          <SlidesIcon name="import" />
          <span>导入</span>
        </button>

        <!-- 快捷打开下方分屏预览 -->
        <button
          class="spm-icon-btn is-primary b3-tooltips b3-tooltips__sw"
          aria-label="在下方分屏开启幻灯片预览 (Alt+P)"
          @click="onOpenBottomPreview"
        >
          <SlidesIcon name="split-preview" />
          <span>分屏预览</span>
        </button>
      </div>
    </div>

    <!-- 状态指示条：当前聚焦块元信息 -->
    <div class="spm-target-banner">
      <div class="spm-target-info">
        <span class="spm-target-tag" :class="targetTagClass">{{ targetTagLabel }}</span>
        <span
          class="spm-target-id b3-tooltips b3-tooltips__se"
          :aria-label="copyNotice || '点击复制 ID: ' + (activeBlockId || currentDocId)"
          @click="onCopyBlockId"
        >
          <SlidesIcon name="copy" />
          <span>#{{ displayShortId }}</span>
        </span>
      </div>
      <span v-if="saveStatus" class="spm-save-status">● {{ saveStatus }}</span>
    </div>

    <!-- 安全净化后的单行代码/文字预览条 (防 HTML 模板破损泄露) -->
    <div
      v-if="sanitizedSnippet"
      class="spm-context-quote"
      :title="rawSnippet"
    >
      {{ sanitizedSnippet }}
    </div>

    <div class="spm-inspector-body">
      <!-- 场景 A：分页符页面级配置 (水平分割线 ---) -->
      <PageInspectorSection
        v-if="isDivider"
        :page-layout="pageLayout"
        :page-layout-ratio="pageLayoutRatio"
        :page-header="pageHeader"
        :page-mask="pageMask"
        :page-mask-ratio="pageMaskRatio"
        :page-mask-style="pageMaskStyle"
        :page-mask-initial="pageMaskInitial"
        :detected-sb-ratio="detectedSbRatio"
        :detected-sb-info="detectedSbInfo"
        :page-transition="pageTransition"
        :page-transition-duration="pageTransitionDuration"
        :doc-default-transition-duration="docDefaultTransitionDuration"
        :page-stagger="pageStagger"
        :page-bg-motion="pageBgMotion"
        :page-bg-kenburns="pageBgKenburns"
        :page-parallax="pageParallax"
        :page-card-style="pageCardStyle"
        :page-spacing="pageSpacing"
        :page-image="pageImage"
        :page-notes="currentSlideNotes"
        :page-index="targetPageIndex"
        :page-hide="isPageHidden"
        :is-generating-notes="isGeneratingNotes"
        :can-convert-to-super-block="canConvertToSuperBlock"
        @update:page-layout="onLayoutChange"
        @update:page-layout-ratio="onLayoutRatioChange"
        @update:page-header="onPageHeaderChange"
        @update:page-mask="onMaskChange"
        @update:page-mask-ratio="onMaskRatioChange"
        @update:page-mask-style="onMaskStyleChange"
        @update:page-mask-initial="onMaskInitialChange"
        @apply-super-block-layout="onApplySuperBlockLayout"
        @reset-superblock-ratio="onResetSuperBlockRatio"
        @update:page-transition="onTransitionChange"
        @update:page-transition-duration="onTransitionDurationChange"
        @update:page-stagger="onStaggerChange"
        @update:page-bg-motion="onBgMotionChange"
        @update:page-bg-kenburns="onBgKenburnsChange"
        @update:page-parallax="onParallaxChange"
        @update:page-card-style="onCardStyleChange"
        @update:page-spacing="onPageSpacingChange"
        @update:page-image="onImageChange"
        @add-note-block="onAddNoteBlock"
        @locate-note-block="onLocateNoteBlock"
        @generate-notes="onGenerateNotesWithAI"
        @open-setting="onOpenSetting"
        @insert-divider-after="onInsertDividerAfter"
        @delete-divider="onDeleteCurrentBlock"
        @toggle-page-hide="onTogglePageHide"
        @convert-to-super-block="onConvertToSuperBlock"
      />

      <!-- 场景 B：普通内容块 (段落、标题、列表、表格、代码块等) -->
      <BlockInspectorSection
        v-else-if="activeBlockId && !isDocRoot"
        :elem-click="elemClick"
        :elem-motion="elemMotion"
        :elem-motion-path="elemMotionPath"
        :elem-anim="elemAnim"
        :elem-anim-props="elemAnimProps"
        :active-block-content="activeBlockContent"
        :elem-slot="elemSlot"
        :elem-align="elemAlign"
        :elem-shiki-lines="elemShikiLines"
        :elem-max-height="elemMaxHeight"
        :code-line-numbers="codeLineNumbers"
        :is-code-block="isCodeBlock"
        :is-image="isImageBlock"
        :is-video="isVideoBlock"
        :is-super-block="isSuperBlock"
        :detected-sb-info="detectedSbInfo"
        :video-autoplay="videoAutoplay"
        :video-loop="videoLoop"
        :video-muted="videoMuted"
        :video-controls="videoControls"
        :has-block-attrs="hasBlockAttrs"
        :is-note="isNoteBlock"
        :image-role="imageRole"
        :current-slide-layout="currentSlideLayout"
        :current-slide-layout-ratio="pageLayoutRatio"
        :current-slide-header="currentSlideHeader"
        :parent-elem-click="parentContainerClicks"
        :parent-container-slot="parentContainerSlot"
        :parent-container-id="parentContainerId"
        :can-convert-to-super-block="canConvertToSuperBlock"
        @toggle-note="onToggleNoteBlock"
        @toggle-elem-click="toggleElemClick"
        @toggle-video-autoplay="onToggleVideoAutoplay"
        @toggle-video-loop="onToggleVideoLoop"
        @toggle-video-muted="onToggleVideoMuted"
        @toggle-video-controls="onToggleVideoControls"
        @update:image-role="onImageRoleChange"
        @update:elem-click="onElemClickStepChange"
        @update:elem-motion="onElemMotionChange"
        @update:elem-anim="onElemAnimChange"
        @update:elem-slot="onElemSlotChange"
        @update:elem-align="onElemAlignChange"
        @update:elem-shiki-lines="onElemShikiLinesChange"
        @update:elem-max-height="onElemMaxHeightChange"
        @toggle-code-line-numbers="toggleCodeLineNumbers"
        @apply-super-block-layout="onApplySuperBlockLayout"
        @apply-super-block-ratio="onApplySuperBlockRatio"
        @insert-divider-before="onInsertDividerBefore"
        @insert-divider-after="onInsertDividerAfter"
        @set-two-cols-contrast="onSetTwoColsContrast"
        @clear-block-attrs="onClearBlockAttrs"
        @convert-to-super-block="onConvertToSuperBlock"
      />

      <!-- 场景 C：全局文档演示配置 (未聚焦具体块或选中文档头) -->
      <DocInspectorSection
        v-else
        :doc-theme="docTheme"
        :doc-background="docBackground"
        :doc-aspect-ratio="docAspectRatio"
        :doc-default-transition="docDefaultTransition"
        :doc-default-transition-duration="docDefaultTransitionDuration"
        :doc-spacing="docSpacing"
        :doc-stagger="docStagger"
        :doc-bg-motion="docBgMotion"
        :doc-card-style="docCardStyle"
        :is-batch-processing="isBatchProcessing"
        :current-doc-id="currentDocId"
        @update:doc-theme="onUpdateDocTheme($event)"
        @update:doc-background="saveDocAttr(ATTR_DOC_BACKGROUND, $event)"
        @update:doc-aspect-ratio="saveDocAttr(ATTR_DOC_ASPECT_RATIO, $event)"
        @update:doc-default-transition="saveDocAttr(ATTR_DOC_DEFAULT_TRANSITION, $event)"
        @update:doc-default-transition-duration="saveDocAttr(ATTR_DOC_DEFAULT_TRANSITION_DURATION, $event)"
        @unify-transitions="onUnifyTransitions"
        @update:doc-spacing="saveDocAttr(ATTR_DOC_SPACING, $event)"
        @update:doc-stagger="saveDocAttr(ATTR_DOC_MOTION_STAGGER, $event)"
        @update:doc-bg-motion="saveDocAttr(ATTR_DOC_BG_MOTION, $event)"
        @update:doc-card-style="saveDocAttr(ATTR_DOC_CARD_STYLE, $event)"
        @open-bottom-preview="onOpenBottomPreview"
        @open-presenter="onOpenPresenter"
        @add-or-identify-notes="onAddOrIdentifyNotesBlocks"
        @clear-notes="onBatchDeleteNotes"
        @auto-animate="onAutoAnimateDocument"
        @clear-animations="onClearAnimationsDocument"
        @ai-auto-split="onAiAutoSplit"
        @clear-dividers="onClearDividers"
        @export-html="onExportHtml"
        @export-pdf="onExportPdf"
        @open-setting="onOpenSetting"
      />
    </div>

    <!-- 导入 Slidev 演示对话框（import 开关关闭时不渲染） -->
    <SlidesImportDialog
      v-if="showImportDialog && isFeatureEnabled('import')"
      @close="showImportDialog = false"
      @success="onImportSuccess"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, inject } from 'vue'
import PageInspectorSection from '@/ui/components/PageInspectorSection.vue'
import BlockInspectorSection from '@/ui/components/BlockInspectorSection.vue'
import DocInspectorSection from '@/ui/components/DocInspectorSection.vue'
import SlidesImportDialog from '@/ui/components/SlidesImportDialog.vue'
import SlidesIcon from '@/ui/components/SlidesIcon.vue'
import { useInspectorActions } from '@/ui/dock/useInspectorActions'
import { useActiveBlockState } from '@/ui/dock/useActiveBlockState'
import { useDockInspectorState } from '@/ui/dock/useDockInspectorState'
import { useSuperBlockInspector, type IDetectedSuperBlockInfo } from '@/ui/dock/useSuperBlockInspector'
import { isFeatureEnabled } from '@/feature-flags/feature-flags'
import { clearSlideDividers, runAiAutoSplit } from '@/plugin/ai-auto-split-action'
import { getThemeDefaultBackground } from '@/ui/components/doc-inspector-options'
import type {
  IActiveBlockInfo,
  ISlidesDocument,
} from '@/types/slides-protocol'
import {
  ATTR_DOC_THEME,
  ATTR_DOC_ASPECT_RATIO,
  ATTR_DOC_DEFAULT_TRANSITION,
  ATTR_DOC_DEFAULT_TRANSITION_DURATION,
  ATTR_DOC_SPACING,
  ATTR_DOC_BACKGROUND,
  ATTR_DOC_MOTION_STAGGER,
  ATTR_DOC_BG_MOTION,
  ATTR_DOC_CARD_STYLE,
  ATTR_PAGE_LAYOUT,
  ATTR_PAGE_LAYOUT_RATIO,
  ATTR_PAGE_HEADER,
  ATTR_PAGE_MOTION_STAGGER,
  ATTR_PAGE_BG_MOTION,
  ATTR_PAGE_BG_KENBURNS,
  ATTR_PAGE_PARALLAX,
  ATTR_PAGE_CARD_STYLE,
  ATTR_PAGE_MASK,
  ATTR_PAGE_MASK_RATIO,
  ATTR_PAGE_MASK_STYLE,
  ATTR_PAGE_MASK_INITIAL,
  ATTR_PAGE_HIDE,
  ATTR_PAGE_TRANSITION,
  ATTR_PAGE_TRANSITION_DURATION,
  ATTR_PAGE_BACKGROUND,
  ATTR_PAGE_IMAGE,
  ATTR_PAGE_SPACING,
  ATTR_ELEM_SHIKI_LINES,
  ATTR_ELEM_MAX_HEIGHT,
} from '@/types/slides-protocol'

const plugin = inject<any>('plugin')
const showImportDialog = ref(false)

function onImportSuccess(data: { docId: string }) {
  showImportDialog.value = false
  currentDocId.value = data.docId
  if (plugin?.compileCurrentDocument) {
    plugin.compileCurrentDocument(data.docId)
  }
}

// 当前激活块元信息
const activeBlockId = ref('')
const activeBlockType = ref('')
const activeBlockAttrs = ref<Record<string, string>>({})
const rawSnippet = ref('')
const currentDocId = ref('')
const currentTopBlockId = ref('')
const currentPageDividerId = ref('')
const currentPageDividerLayout = ref('')
const parentContainerId = ref('')
const parentContainerSlot = ref('')
const parentContainerClicks = ref('')
const latestDoc = ref<ISlidesDocument | null>(null)
const saveStatus = ref('')
const copyNotice = ref('')
const pageBackground = ref('')
const pageImage = ref('')
const elemShikiLines = ref('')
const elemMaxHeight = ref('')
const isImageExplicit = ref(false)

function onCopyBlockId() {
  const id = activeBlockId.value || currentDocId.value
  if (!id) return
  if (typeof navigator !== 'undefined' && navigator?.clipboard?.writeText) {
    navigator.clipboard.writeText(id).then(() => {
      copyNotice.value = '已复制！'
      setTimeout(() => {
        copyNotice.value = ''
      }, 1500)
    }).catch(() => {})
  }
}

export type { IDetectedSuperBlockInfo } from '@/ui/dock/useSuperBlockInspector'

// 块/页/文档状态派生抽离至 useDockInspectorState (RF-049)
const {
  isDivider,
  isCodeBlock,
  isImageBlock,
  isVideoBlock,
  isDocRoot,
  displayShortId,
  sanitizedSnippet,
  targetTagLabel,
  targetTagClass,
  pageLayout,
  pageTransition,
  pageTransitionDuration,
  pageStagger,
  pageBgMotion,
  pageBgKenburns,
  pageParallax,
  pageCardStyle,
  pageSpacing,
  targetSlide,
  currentSlideNotes,
  currentSlideNoteBlockId,
  currentSlideLayout,
  pageLayoutRatio,
  currentSlideHeader,
  pageMask,
  pageMaskRatio,
  pageMaskStyle,
  pageMaskInitial,
  isPageHidden,
  targetPageIndex,
  isNoteBlock,
  isCurrentBlockMainText,
  videoAutoplay,
  videoLoop,
  videoMuted,
  videoControls,
  codeLineNumbers,
  docTheme,
  docAspectRatio,
  docDefaultTransition,
  docDefaultTransitionDuration,
  docSpacing,
  docBackground,
  docStagger,
  docBgMotion,
  docCardStyle,
  imageRole,
  hasBlockAttrs,
} = useDockInspectorState({
  activeBlockId,
  activeBlockType,
  activeBlockAttrs,
  rawSnippet,
  currentDocId,
  currentTopBlockId,
  currentPageDividerId,
  currentPageDividerLayout,
  parentContainerId,
  parentContainerSlot,
  latestDoc,
  isImageExplicit,
})

const {
  detectedSbInfo,
  detectedSbRatio,
  isSuperBlock,
  canConvertToSuperBlock,
} = useSuperBlockInspector({
  activeBlockId,
  activeBlockType,
  currentPageDividerId,
  isDivider,
  targetSlide,
})

// 活动块状态派生抽离：单点查找 + 六类属性读取统一由 useActiveBlockState 提供
const {
  elemClick,
  elemMotion,
  elemMotionPath,
  elemAnim,
  elemAnimProps,
  activeBlockContent,
  elemSlot,
  elemAlign,
} = useActiveBlockState({
  activeBlockId,
  targetSlide,
  activeBlockAttrs,
  parentContainerId,
  parentContainerClicks,
  isCurrentBlockMainText,
})

// 引入抽象的 actions 组合逻辑
const {
  saveAttr,
  savePageAttr,
  applyPageLayoutAndRatio,
  applyCloverLayout,
  resetSuperBlockWidth,
  saveDocAttr,
  saveDocAttrs,
  onToggleVideoAutoplay,
  onToggleVideoLoop,
  onToggleVideoMuted,
  onToggleVideoControls,
  onImageRoleChange,
  syncPageImageLayout,
  onToggleNoteBlock,
  onAddNoteBlock,
  onLocateNoteBlock,
  onGenerateNotesWithAI,
  isGeneratingNotes,
  isBatchProcessing,
  onBatchDeleteNotes,
  onAddOrIdentifyNotesBlocks,
  onAutoAnimateDocument,
  onClearAnimationsDocument,
  onUnifyTransitions,
  toggleElemClick,
  onElemClickStepChange,
  onElemMotionChange,
  onElemAnimChange,
  onElemSlotChange,
  onElemAlignChange,
  onElemShikiLinesChange,
  onElemMaxHeightChange,
  toggleCodeLineNumbers,
  onSetTwoColsContrast,
  onClearBlockAttrs,
  onInsertDividerBefore,
  onInsertDividerAfter,
  onDeleteCurrentBlock,
  onConvertToSuperBlock,
  onExportHtml,
  onExportPdf,
} = useInspectorActions({
  activeBlockId,
  activeBlockType,
  activeBlockAttrs,
  rawSnippet,
  currentDocId,
  currentPageDividerId,
  currentPageDividerLayout,
  parentContainerId,
  parentContainerClicks,
  latestDoc,
  targetSlide,
  currentSlideNoteBlockId,
  currentSlideLayout,
  isNoteBlock,
  elemClick,
  videoAutoplay,
  videoLoop,
  videoMuted,
  videoControls,
  pageBackground,
  pageImage,
  elemShikiLines,
  elemMaxHeight,
  codeLineNumbers,
  saveStatus,
  plugin,
})


// 场景 C 事件：切换主题时同步切换配套演示背景（之后仍允许手动调整为其他背景）
function onUpdateDocTheme(theme: string) {
  saveDocAttrs({
    [ATTR_DOC_THEME]: theme,
    [ATTR_DOC_BACKGROUND]: getThemeDefaultBackground(theme),
  })
}

// 场景 A 事件
async function onLayoutChange(val: string) {
  // 图左/图右：先把本页配图标记到对应图片块（其它版式则清除残留标记），再写入页面版式，由后者统一触发重编译
  await syncPageImageLayout(val)
  if (val === 'clover') {
    // 四叶草版式由 applyCloverLayout 全权负责（内部含失败提示），无论成败都不再写普通 layout 属性
    await applyCloverLayout()
  } else {
    // 页面版式必须作为页面级属性写入分页符或首页根，严禁作为普通块属性写入当前选中的段落
    savePageAttr(ATTR_PAGE_LAYOUT, val)
  }
}

function onLayoutRatioChange(val: string) {
  savePageAttr(ATTR_PAGE_LAYOUT_RATIO, val)
}

function onPageHeaderChange(val: boolean) {
  savePageAttr(ATTR_PAGE_HEADER, val ? 'true' : 'false')
}

async function onMaskChange(val: string) {
  await savePageAttr(ATTR_PAGE_MASK, val)
  const isClock = val === 'clockwise' || val === 'counter-clockwise' || val === 'cw' || val === 'ccw'
  if (isClock) {
    if (!pageMaskRatio.value || pageMaskRatio.value === '1:1') {
      await savePageAttr(ATTR_PAGE_MASK_RATIO, '1:1:1:1')
    }
  }
}

function onMaskRatioChange(val: string) {
  savePageAttr(ATTR_PAGE_MASK_RATIO, val)
}

function onMaskStyleChange(val: string) {
  savePageAttr(ATTR_PAGE_MASK_STYLE, val)
}

function onMaskInitialChange(val: string) {
  savePageAttr(ATTR_PAGE_MASK_INITIAL, val)
}

function onTogglePageHide() {
  savePageAttr(ATTR_PAGE_HIDE, isPageHidden.value ? '' : 'true')
}

function onApplySuperBlockLayout(info: any) {
  if (!info) return
  const layout = info.recommendedLayout || (info.colCount && info.colCount >= 2 ? 'cols-header' : 'two-cols')
  const ratio = info.ratio || (info.colCount ? Array.from({ length: info.colCount }, () => 1).join(':') : '1:1')
  syncPageImageLayout(layout).finally(() => applyPageLayoutAndRatio(layout, ratio))
}

function onApplySuperBlockRatio(ratio: string) {
  savePageAttr(ATTR_PAGE_LAYOUT_RATIO, ratio)
}

async function onResetSuperBlockRatio() {
  await resetSuperBlockWidth()
}

function onTransitionChange(val: string) {
  saveAttr(ATTR_PAGE_TRANSITION, val)
}

function onTransitionDurationChange(val: string) {
  saveAttr(ATTR_PAGE_TRANSITION_DURATION, val)
}

function onStaggerChange(val: string) {
  savePageAttr(ATTR_PAGE_MOTION_STAGGER, val)
}

function onBgMotionChange(val: string) {
  savePageAttr(ATTR_PAGE_BG_MOTION, val)
}

function onBgKenburnsChange(val: string) {
  savePageAttr(ATTR_PAGE_BG_KENBURNS, val)
}

function onParallaxChange(val: string) {
  savePageAttr(ATTR_PAGE_PARALLAX, val)
}

function onCardStyleChange(val: string) {
  savePageAttr(ATTR_PAGE_CARD_STYLE, val)
}

function onImageChange(val: string) {
  pageImage.value = val
  saveAttr(ATTR_PAGE_IMAGE, val)
}

function onPageSpacingChange(val: string) {
  saveAttr(ATTR_PAGE_SPACING, val === 'inherit' ? '' : val)
}

// 顶栏操作
function onOpenBottomPreview() {
  if (plugin?.openBottomPreviewTab) {
    plugin.openBottomPreviewTab()
  }
}

function onOpenPresenter() {
  // 以思源页签承载演讲者控制台：桌面端 window.open 会被宿主甩给系统浏览器导致同步失效
  if (plugin?.openPresenterTab) {
    void plugin.openPresenterTab()
  }
}

let isOpeningSetting = false
function onOpenSetting() {
  if (isOpeningSetting) return
  isOpeningSetting = true
  try {
    if (plugin && typeof plugin.openSetting === 'function') {
      plugin.openSetting()
    } else if (plugin && plugin.setting && typeof plugin.setting.open === 'function') {
      plugin.setting.open(plugin.name || 'siyuan-live-slides')
    }
  } finally {
    setTimeout(() => {
      isOpeningSetting = false
    }, 500)
  }
}

function onAiAutoSplit() {
  // 思源 Plugin 类没有 executeCommand，直接调用抽出的分页回调
  if (plugin && isFeatureEnabled('aiScript')) {
    void runAiAutoSplit(plugin)
  }
}

async function onClearDividers() {
  if (plugin && isFeatureEnabled('aiScript')) {
    if (isBatchProcessing.value) return
    isBatchProcessing.value = true
    try {
      await clearSlideDividers(plugin)
    } finally {
      isBatchProcessing.value = false
    }
  }
}

// 暴露给外部调用的驱动方法
defineExpose({
  setActiveBlock(info: IActiveBlockInfo) {
    activeBlockId.value = info.id
    activeBlockType.value = info.type
    activeBlockAttrs.value = { ...info.attrs }
    rawSnippet.value = info.content || info.markdown || ''
    currentTopBlockId.value = info.topBlockId || info.id
    currentPageDividerId.value = info.pageDividerId || ''
    currentPageDividerLayout.value = info.pageDividerLayout || ''
    parentContainerId.value = info.parentContainerId || ''
    parentContainerSlot.value = info.parentContainerSlot || ''
    parentContainerClicks.value = info.parentContainerClicks || ''
    if (info.rootId) {
      currentDocId.value = info.rootId
    } else if ((info.type === 'doc' || info.type === 'NodeDocument') && info.id) {
      currentDocId.value = info.id
    }
    pageBackground.value = info.attrs[ATTR_PAGE_BACKGROUND] || ''
    pageImage.value = info.attrs[ATTR_PAGE_IMAGE] || ''
    elemShikiLines.value = info.attrs[ATTR_ELEM_SHIKI_LINES] || ''
    elemMaxHeight.value = info.attrs[ATTR_ELEM_MAX_HEIGHT] || ''
    isImageExplicit.value = Boolean(info.isImage)
  },
  updateDocument(doc: ISlidesDocument) {
    latestDoc.value = doc
    currentDocId.value = doc.docId
  },
  openImportDialog() {
    showImportDialog.value = true
  },
  setCurrentDocId(docId: string) {
    currentDocId.value = docId
  },
})
</script>
