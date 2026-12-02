import { describe, expect, it, beforeEach } from 'vitest'
import { ref } from 'vue'
import { globalDocumentCompiler } from '@/compiler/document-compiler'
import {
  ATTR_DOC_THEME,
  ATTR_DOC_SPACING,
  ATTR_ELEM_CLICK,
  ATTR_ELEM_ROLE,
  ATTR_ELEM_SLOT,
  ATTR_PAGE_LAYOUT,
  ATTR_VIDEO_AUTOPLAY,
  ROLE_BACKGROUND,
} from '@/types/slides-protocol'
import type { ISlidesDocument } from '@/types/slides-protocol'

describe('RF-049: useDockInspectorState 组合式状态派生', () => {
  beforeEach(() => {
    globalDocumentCompiler.clearBlockAttrOverride('div-1')
  })

  it('应准确推导块目标类型、短 ID、安全预览条与父级分栏前缀标签', async () => {
    const { useDockInspectorState } = await import('../src/ui/dock/useDockInspectorState')

    const activeBlockId = ref('20261202-abcdef12')
    const activeBlockType = ref('NodeHeading')
    const activeBlockAttrs = ref<Record<string, string>>({})
    const rawSnippet = ref('<b>标题</b>\n第二行')
    const currentDocId = ref('doc-root-1')
    const currentPageDividerId = ref('')
    const currentPageDividerLayout = ref('')
    const parentContainerId = ref('parent-list-1')
    const parentContainerSlot = ref('col-2')
    const latestDoc = ref<ISlidesDocument | null>(null)
    const isImageExplicit = ref(false)

    const state = useDockInspectorState({
      activeBlockId,
      activeBlockType,
      activeBlockAttrs,
      rawSnippet,
      currentDocId,
      currentPageDividerId,
      currentPageDividerLayout,
      parentContainerId,
      parentContainerSlot,
      latestDoc,
      isImageExplicit,
    })

    expect(state.displayShortId.value).toBe('abcdef12')
    expect(state.sanitizedSnippet.value).toBe('标题 第二行')
    expect(state.targetTagLabel.value).toBe('第 2 栏 › 标题块')
    expect(state.targetTagClass.value).toBe('tag-block')

    activeBlockType.value = 'NodeThematicBreak'
    expect(state.isDivider.value).toBe(true)
    expect(state.targetTagLabel.value).toBe('分页符 (---)')
    expect(state.targetTagClass.value).toBe('tag-divider')

    activeBlockId.value = 'doc-root-1'
    activeBlockType.value = 'NodeDocument'
    expect(state.isDocRoot.value).toBe(true)
    expect(state.targetTagLabel.value).toBe('全局文档')
    expect(state.targetTagClass.value).toBe('tag-doc')
  })

  it('currentSlideLayout 应按直接属性 → header/col-N 插槽 → 分页符布局 → 覆写层 → 编译页模型顺序回退', async () => {
    const { useDockInspectorState } = await import('../src/ui/dock/useDockInspectorState')

    const activeBlockId = ref('b1')
    const activeBlockType = ref('NodeParagraph')
    const activeBlockAttrs = ref<Record<string, string>>({ [ATTR_ELEM_SLOT]: 'header' })
    const rawSnippet = ref('')
    const currentDocId = ref('doc-1')
    const currentPageDividerId = ref('div-1')
    const currentPageDividerLayout = ref('two-cols')
    const parentContainerId = ref('')
    const parentContainerSlot = ref('')
    const latestDoc = ref<ISlidesDocument | null>({
      docId: 'doc-1',
      config: { theme: 'tech', aspectRatio: '4/3', defaultTransition: 'fade', spacing: 'loose', colorSchema: 'light' },
      slides: [
        { pageIndex: 1, startBlockId: 'div-1', frontmatter: { layout: 'versus' }, blocks: [], rawMarkdown: '' },
      ],
      fullMarkdown: '',
    })
    const isImageExplicit = ref(false)

    const state = useDockInspectorState({
      activeBlockId,
      activeBlockType,
      activeBlockAttrs,
      rawSnippet,
      currentDocId,
      currentPageDividerId,
      currentPageDividerLayout,
      parentContainerId,
      parentContainerSlot,
      latestDoc,
      isImageExplicit,
    })

    // 块自身带有 header 插槽时推断为 cols-header
    expect(state.currentSlideLayout.value).toBe('cols-header')

    // 移除插槽后回退到 currentPageDividerLayout
    activeBlockAttrs.value = {}
    expect(state.currentSlideLayout.value).toBe('two-cols')

    // 清空 currentPageDividerLayout 后读取编译器覆写层，再回退到编译页 frontmatter
    currentPageDividerLayout.value = ''
    globalDocumentCompiler.setBlockAttrOverride('div-1', { [ATTR_PAGE_LAYOUT]: 'clover' })
    expect(state.currentSlideLayout.value).toBe('clover')

    globalDocumentCompiler.clearBlockAttrOverride('div-1')
    // attrOverrides 为非响应式 Map，实际场景中属性变更会随面板状态刷新触发重算
    activeBlockAttrs.value = {}
    expect(state.currentSlideLayout.value).toBe('versus')

    // 文档级属性优先读取 latestDoc.config
    expect(state.docTheme.value).toBe('tech')
    expect(state.docAspectRatio.value).toBe('4/3')
    expect(state.docSpacing.value).toBe('loose')
    expect(state.docTheme.value).toBe('tech')
    expect(ATTR_DOC_THEME).toBe('custom-slides-theme')
    expect(ATTR_DOC_SPACING).toBe('custom-slides-spacing')
  })

  it('imageRole 与 hasBlockAttrs 应正确识别图片角色、背景匹配与属性存在状态', async () => {
    const { useDockInspectorState } = await import('../src/ui/dock/useDockInspectorState')

    const activeBlockId = ref('img-1')
    const activeBlockType = ref('NodeParagraph')
    const activeBlockAttrs = ref<Record<string, string>>({})
    const rawSnippet = ref('![pic](assets/hero.png)')
    const currentDocId = ref('doc-1')
    const currentPageDividerId = ref('div-1')
    const currentPageDividerLayout = ref('')
    const parentContainerId = ref('')
    const parentContainerSlot = ref('')
    const latestDoc = ref<ISlidesDocument | null>({
      docId: 'doc-1',
      config: { theme: 'apple-basic', aspectRatio: '16/9', defaultTransition: 'slide-left', colorSchema: 'auto' },
      slides: [
        { pageIndex: 1, startBlockId: 'div-1', frontmatter: { layout: 'default', background: 'assets/hero.png' }, blocks: [], rawMarkdown: '' },
      ],
      fullMarkdown: '',
    })
    const isImageExplicit = ref(false)

    const state = useDockInspectorState({
      activeBlockId,
      activeBlockType,
      activeBlockAttrs,
      rawSnippet,
      currentDocId,
      currentPageDividerId,
      currentPageDividerLayout,
      parentContainerId,
      parentContainerSlot,
      latestDoc,
      isImageExplicit,
    })

    expect(state.isImageBlock.value).toBe(true)
    expect(state.imageRole.value).toBe('background')
    expect(state.hasBlockAttrs.value).toBe(false)

    activeBlockAttrs.value = { [ATTR_ELEM_ROLE]: ROLE_BACKGROUND }
    expect(state.imageRole.value).toBe('background')
    expect(state.hasBlockAttrs.value).toBe(true)

    activeBlockAttrs.value = { [ATTR_ELEM_CLICK]: '+1', [ATTR_VIDEO_AUTOPLAY]: 'true' }
    expect(state.videoAutoplay.value).toBe(true)
    expect(state.hasBlockAttrs.value).toBe(true)
  })
})
