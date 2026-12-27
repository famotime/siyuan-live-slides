import { computed, type Ref } from 'vue'
import { extractImageUrl } from '@/utils'
import { globalDocumentCompiler } from '@/compiler/document-compiler'
import { resolveTargetSlide, isDividerBlockType } from '@/sync/inspector-slide-resolver'
import { createPageAttrResolver } from '@/ui/dock/useInspectorPageOverrides'
import type { ISlidesDocument } from '@/types/slides-protocol'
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
  ATTR_PAGE_SPACING,
  ATTR_ELEM_CLICK,
  ATTR_ELEM_MOTION,
  ATTR_ELEM_ANIM,
  ATTR_ELEM_ANIM_PROPS,
  ATTR_ELEM_SLOT,
  ATTR_ELEM_ALIGN,
  ATTR_ELEM_SHIKI_LINES,
  ATTR_ELEM_MAX_HEIGHT,
  ATTR_ELEM_LINE_NUMBERS,
  ATTR_ELEM_NOTE,
  ATTR_ELEM_ROLE,
  ATTR_PAGE_BACKGROUND,
  ATTR_VIDEO_AUTOPLAY,
  ATTR_VIDEO_LOOP,
  ATTR_VIDEO_MUTED,
  ATTR_VIDEO_CONTROLS,
  ROLE_BACKGROUND,
} from '@/types/slides-protocol'

export interface IUseDockInspectorStateOptions {
  activeBlockId: Ref<string>
  activeBlockType: Ref<string>
  activeBlockAttrs: Ref<Record<string, string>>
  rawSnippet: Ref<string>
  currentDocId: Ref<string>
  currentTopBlockId?: Ref<string>
  currentPageDividerId: Ref<string>
  currentPageDividerLayout: Ref<string>
  parentContainerId: Ref<string>
  parentContainerSlot: Ref<string>
  latestDoc: Ref<ISlidesDocument | null>
  isImageExplicit: Ref<boolean>
}

const BLOCK_TYPE_LABELS: Record<string, string> = {
  NodeHeading: '标题块',
  NodeParagraph: '段落块',
  NodeCodeBlock: '代码块',
  NodeVideo: '视频块',
  NodeList: '列表项',
  NodeListItem: '列表项',
  NodeBlockquote: '引述块',
  NodeTable: '表格块',
  NodeSuperBlock: '超级块',
  s: '超级块',
  sb: '超级块',
}

/**
 * Dock 检查器状态派生 Composable（RF-049）：
 * 收敛块类型/标签推断、多级页面属性解析、当前页版式回退链与全局文档配置派生。
 */
export function useDockInspectorState(opts: IUseDockInspectorStateOptions) {
  const {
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
  } = opts

  const isDivider = computed(() => isDividerBlockType(activeBlockType.value))
  const isCodeBlock = computed(() => activeBlockType.value === 'NodeCodeBlock')
  const isDocRoot = computed(() =>
    !activeBlockId.value ||
    activeBlockId.value === currentDocId.value ||
    activeBlockType.value === 'doc' ||
    activeBlockType.value === 'NodeDocument',
  )

  const displayShortId = computed(() => {
    const id = activeBlockId.value || currentDocId.value || ''
    return id.length > 8 ? id.slice(-8) : id || '无'
  })

  const sanitizedSnippet = computed(() => {
    if (!rawSnippet.value) return ''
    return rawSnippet.value
      .replace(/<[^>]+>/g, '')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 45)
  })

  const targetSlide = computed(() => {
    return resolveTargetSlide(latestDoc.value?.slides, {
      activeBlockId: activeBlockId.value,
      activeBlockType: activeBlockType.value,
      currentTopBlockId: currentTopBlockId?.value ?? activeBlockId.value,
      currentPageDividerId: currentPageDividerId.value,
      activeBlockAttrs: activeBlockAttrs.value,
    })
  })

  const imageRole = computed(() => {
    const role = activeBlockAttrs.value[ATTR_ELEM_ROLE] || activeBlockAttrs.value['slides-role']
    if (role === ROLE_BACKGROUND || activeBlockAttrs.value[ATTR_PAGE_BACKGROUND] === 'true') {
      return 'background'
    }
    const layout = activeBlockAttrs.value[ATTR_PAGE_LAYOUT] || activeBlockAttrs.value['slides-layout']
    if (layout === 'image-left' || layout === 'image-right') {
      return layout
    }
    const snippet = rawSnippet.value || ''
    const imgUrl = extractImageUrl(snippet)
    if (imgUrl && targetSlide.value?.frontmatter?.background) {
      const slideBg = targetSlide.value.frontmatter.background
      if (slideBg === imgUrl || slideBg.endsWith(imgUrl) || imgUrl.endsWith(slideBg)) {
        return 'background'
      }
    }
    return ''
  })

  const isImageBlock = computed(() => {
    if (isImageExplicit.value) return true
    if (imageRole.value) return true
    const snippet = rawSnippet.value || ''
    return Boolean(extractImageUrl(snippet))
  })

  const isVideoBlock = computed(() => {
    const type = activeBlockType.value || ''
    if (type === 'NodeVideo' || type === 'video') return true
    const snippet = rawSnippet.value || ''
    return /<video\b/i.test(snippet) || /\.mp4\b/i.test(snippet)
  })

  const targetTagLabel = computed(() => {
    if (isDivider.value) return '分页符 (---)'
    if (isDocRoot.value) return '全局文档'
    if (isVideoBlock.value) return '视频块'
    const baseLabel = BLOCK_TYPE_LABELS[activeBlockType.value] || '内容块'
    if (parentContainerId.value) {
      if (parentContainerSlot.value) {
        const colName = parentContainerSlot.value.replace(/^col-(\d+)$/, '第 $1 栏')
        return `${colName} › ${baseLabel}`
      }
      return `分栏容器 › ${baseLabel}`
    }
    return baseLabel
  })

  const targetTagClass = computed(() => {
    if (isDivider.value) return 'tag-divider'
    if (isDocRoot.value) return 'tag-doc'
    return 'tag-block'
  })

  // 分页符基础属性绑定
  const pageLayout = computed(() => activeBlockAttrs.value[ATTR_PAGE_LAYOUT] || 'default')
  const pageTransition = computed(() => activeBlockAttrs.value[ATTR_PAGE_TRANSITION] || '')
  const pageTransitionDuration = computed(() => activeBlockAttrs.value[ATTR_PAGE_TRANSITION_DURATION] || '')
  const pageStagger = computed(() => activeBlockAttrs.value[ATTR_PAGE_MOTION_STAGGER] || '')
  const pageBgMotion = computed(() => activeBlockAttrs.value[ATTR_PAGE_BG_MOTION] || '')
  const pageBgKenburns = computed(() => activeBlockAttrs.value[ATTR_PAGE_BG_KENBURNS] || '')
  const pageParallax = computed(() => activeBlockAttrs.value[ATTR_PAGE_PARALLAX] || '')
  const pageCardStyle = computed(() => activeBlockAttrs.value[ATTR_PAGE_CARD_STYLE] || '')
  const pageSpacing = computed(() => activeBlockAttrs.value[ATTR_PAGE_SPACING] || 'inherit')

  const currentSlideNotes = computed(() => targetSlide.value?.notes || '')
  const currentSlideNoteBlockId = computed(() => targetSlide.value?.noteBlocks?.[0]?.id || '')

  const currentSlideLayout = computed(() => {
    if (isDivider.value) {
      const directLayout = activeBlockAttrs.value[ATTR_PAGE_LAYOUT] || activeBlockAttrs.value['custom-slides-layout']
      if (directLayout) return directLayout
    }

    const blockSlot = activeBlockAttrs.value[ATTR_ELEM_SLOT] || activeBlockAttrs.value['custom-slides-slot']
    if (blockSlot && (blockSlot === 'header' || ['col-1', 'col-2', 'col-3'].includes(blockSlot) || /^col-\d+$/.test(blockSlot))) {
      return 'cols-header'
    }

    if (currentPageDividerLayout.value) {
      return currentPageDividerLayout.value
    }

    const divId = currentPageDividerId.value || (isDivider.value ? activeBlockId.value : '')
    if (divId) {
      const override = globalDocumentCompiler.getBlockAttrOverride(divId)
      if (override?.[ATTR_PAGE_LAYOUT]) {
        return override[ATTR_PAGE_LAYOUT]
      }
      if (latestDoc.value?.slides) {
        const matched = latestDoc.value.slides.find(s => s.startBlockId === divId)
        if (matched?.frontmatter?.layout) {
          return matched.frontmatter.layout
        }
      }
    }

    if (targetSlide.value?.frontmatter?.layout) {
      return targetSlide.value.frontmatter.layout
    }

    if (targetSlide.value?.blocks?.some(b => b.slot && (b.slot === 'header' || ['col-1', 'col-2', 'col-3'].includes(b.slot) || /^col-\d+$/.test(b.slot)))) {
      return 'cols-header'
    }

    const docOverride = globalDocumentCompiler.getBlockAttrOverride(currentDocId.value)
    if (docOverride?.[ATTR_PAGE_LAYOUT]) {
      return docOverride[ATTR_PAGE_LAYOUT]
    }

    return 'default'
  })

  // 分页符页面属性统一走三级查找工厂（直接属性 → 编译器覆写层 → frontmatter 回退）
  const pageAttrResolver = createPageAttrResolver({
    activeBlockId,
    activeBlockType,
    activeBlockAttrs,
    currentPageDividerId,
  })
  const pageLayoutRatio = pageAttrResolver.resolvePageAttr({
    attrKey: ATTR_PAGE_LAYOUT_RATIO,
    mode: 'truthy',
    fallback: () => targetSlide.value?.frontmatter?.layoutRatio || '',
  })
  const pageHeader = pageAttrResolver.resolvePageAttr({
    attrKey: ATTR_PAGE_HEADER,
    fallback: () => {
      if (targetSlide.value?.frontmatter?.header !== undefined) {
        return String(targetSlide.value.frontmatter.header)
      }
      return 'true'
    },
  })
  const currentSlideHeader = computed(() => pageHeader.value !== 'false')
  const pageMask = pageAttrResolver.resolvePageAttr({
    attrKey: ATTR_PAGE_MASK,
    fallback: () => targetSlide.value?.frontmatter?.mask || '',
  })
  const pageMaskRatio = pageAttrResolver.resolvePageAttr({
    attrKey: ATTR_PAGE_MASK_RATIO,
    fallback: () => targetSlide.value?.frontmatter?.maskRatio || '',
  })
  const pageMaskStyle = pageAttrResolver.resolvePageAttr({
    attrKey: ATTR_PAGE_MASK_STYLE,
    fallback: () => targetSlide.value?.frontmatter?.maskStyle || 'solid',
  })
  const pageMaskInitial = pageAttrResolver.resolvePageAttr({
    attrKey: ATTR_PAGE_MASK_INITIAL,
    fallback: () => targetSlide.value?.frontmatter?.maskInitial || 'hidden',
  })
  const pageHide = pageAttrResolver.resolvePageAttr({
    attrKey: ATTR_PAGE_HIDE,
    fallback: () => (targetSlide.value?.frontmatter?.hide ? 'true' : ''),
  })
  const isPageHidden = computed(() => pageHide.value === 'true')

  const targetPageIndex = computed(() => targetSlide.value?.pageIndex || 1)
  const isNoteBlock = computed(() => Boolean(activeBlockAttrs.value[ATTR_ELEM_NOTE]))

  function isCurrentBlockMainText(): boolean {
    if (!parentContainerId.value) return false
    if (activeBlockId.value === parentContainerId.value) return true
    if (typeof document === 'undefined') return true
    const parentEl = document.querySelector(`.protyle-wysiwyg [data-node-id="${parentContainerId.value}"]`) ||
                     document.querySelector(`[data-node-id="${parentContainerId.value}"]`)
    if (!parentEl) return false
    const firstChild = parentEl.querySelector(':scope > [data-node-id], :scope > div > [data-node-id]')
    return firstChild?.getAttribute('data-node-id') === activeBlockId.value
  }

  const videoAutoplay = computed(() => activeBlockAttrs.value[ATTR_VIDEO_AUTOPLAY] === 'true')
  const videoLoop = computed(() => activeBlockAttrs.value[ATTR_VIDEO_LOOP] === 'true')
  const videoMuted = computed(() => activeBlockAttrs.value[ATTR_VIDEO_MUTED] === 'true')
  const videoControls = computed(() => activeBlockAttrs.value[ATTR_VIDEO_CONTROLS] !== 'false')
  const codeLineNumbers = computed(() => {
    const raw = activeBlockAttrs.value[ATTR_ELEM_LINE_NUMBERS]
    if (raw === undefined || raw === null || raw === '') return true
    const v = String(raw).trim().toLowerCase()
    return v !== 'false' && v !== '0' && v !== 'off'
  })

  // 文档全局属性绑定
  const docTheme = computed(() => latestDoc.value?.config?.theme || activeBlockAttrs.value[ATTR_DOC_THEME] || 'apple-basic')
  const docAspectRatio = computed(() => latestDoc.value?.config?.aspectRatio || activeBlockAttrs.value[ATTR_DOC_ASPECT_RATIO] || '16/9')
  const docDefaultTransition = computed(() => latestDoc.value?.config?.defaultTransition || activeBlockAttrs.value[ATTR_DOC_DEFAULT_TRANSITION] || 'slide-left')
  const docDefaultTransitionDuration = computed(() => latestDoc.value?.config?.defaultTransitionDuration || activeBlockAttrs.value[ATTR_DOC_DEFAULT_TRANSITION_DURATION] || '')
  const docSpacing = computed(() => latestDoc.value?.config?.spacing || activeBlockAttrs.value[ATTR_DOC_SPACING] || 'normal')
  const docBackground = computed(() => latestDoc.value?.config?.background || activeBlockAttrs.value[ATTR_DOC_BACKGROUND] || '')
  const docStagger = computed(() => latestDoc.value?.config?.stagger || activeBlockAttrs.value[ATTR_DOC_MOTION_STAGGER] || '')
  const docBgMotion = computed(() => latestDoc.value?.config?.bgMotion || activeBlockAttrs.value[ATTR_DOC_BG_MOTION] || '')
  const docCardStyle = computed(() => latestDoc.value?.config?.cardStyle || activeBlockAttrs.value[ATTR_DOC_CARD_STYLE] || '')

  const hasBlockAttrs = computed(() => {
    return Boolean(
      activeBlockAttrs.value[ATTR_ELEM_CLICK] ||
      activeBlockAttrs.value[ATTR_ELEM_MOTION] ||
      activeBlockAttrs.value[ATTR_ELEM_ANIM] ||
      activeBlockAttrs.value[ATTR_ELEM_ANIM_PROPS] ||
      activeBlockAttrs.value[ATTR_ELEM_SLOT] ||
      activeBlockAttrs.value[ATTR_ELEM_ALIGN] ||
      activeBlockAttrs.value[ATTR_ELEM_SHIKI_LINES] ||
      activeBlockAttrs.value[ATTR_ELEM_MAX_HEIGHT] ||
      activeBlockAttrs.value[ATTR_ELEM_LINE_NUMBERS] ||
      activeBlockAttrs.value[ATTR_ELEM_NOTE] ||
      activeBlockAttrs.value['slides-note'] ||
      activeBlockAttrs.value[ATTR_ELEM_ROLE] ||
      activeBlockAttrs.value[ATTR_PAGE_LAYOUT] ||
      activeBlockAttrs.value[ATTR_VIDEO_AUTOPLAY] ||
      activeBlockAttrs.value[ATTR_VIDEO_LOOP] ||
      activeBlockAttrs.value[ATTR_VIDEO_MUTED] ||
      activeBlockAttrs.value[ATTR_VIDEO_CONTROLS],
    )
  })

  return {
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
    pageHeader,
    currentSlideHeader,
    pageMask,
    pageMaskRatio,
    pageMaskStyle,
    pageMaskInitial,
    pageHide,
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
  }
}
