/**
 * 即现原生演示文档属性回填器（RF-051 自 live-slides-importer 拆出）
 *
 * 负责递归遍历思源块树并按 1:1 分割线对齐（含无前导分割线降级）与内容指纹匹配
 * 回填页面级属性与元素级动效/插槽属性。
 */
import {
  isBlockquoteType,
  isHeadingNodeType,
  isListContainerType,
  isListItemType,
  isSuperBlockType,
  normalizeBlockType,
} from "./block-type-predicates"
import type { IParsedLiveSlidesPresentation } from "./live-slides-importer"
import { ATTR_ELEM_NOTE, ATTR_PAGE_NOTES } from "../types/slides-protocol"

/** 递归扁平化遍历思源块树 */
export async function fetchDocumentBlockTree(
  rootId: string,
  getChildBlocksFn: (id: string) => Promise<any[]>,
): Promise<any[]> {
  const result: any[] = []

  async function walk(blockId: string) {
    const children = await getChildBlocksFn(blockId).catch(() => [])
    if (!Array.isArray(children) || children.length === 0) return

    for (const child of children) {
      result.push(child)
      if (
        isListContainerType(child.type) ||
        isListItemType(child.type) ||
        isBlockquoteType(child.type) ||
        isSuperBlockType(child.type)
      ) {
        await walk(child.id)
      }
    }
  }

  await walk(rootId)
  return result
}

function isThematicDividerBlock(b: any): boolean {
  const t = String(b?.type || "").toLowerCase()
  const md = String(b?.markdown || "").trim()
  const c = String(b?.content || "").trim()
  return (
    t === "tb" ||
    t === "thematic-break" ||
    t === "nodethematicbreak" ||
    md === "---" ||
    md === "***" ||
    c === "---" ||
    c === "***"
  )
}

function matchesBlockTypeBinding(bindingType: string, bType: string): boolean {
  if (bindingType === "i") {
    return isListItemType(bType) || bType === "p" || isListContainerType(bType)
  }
  if (bindingType === "c") {
    return bType === "c" || bType === "code-block"
  }
  if (bindingType === "h") {
    return isHeadingNodeType(bType) || bType === "heading"
  }
  if (bindingType === "b" || bindingType === "callout") {
    return bType === "b" || bType === "blockquote" || bType === "callout" || bType === "nodecallout"
  }
  return bindingType === bType || bType === "p"
}

/** 回填即现原生演示块属性 (1:1 严格对齐各页分割线属性与元素级动效/插槽属性) */
export async function backfillLiveSlidesAttributes(
  rootDocId: string,
  presentation: IParsedLiveSlidesPresentation,
  api: {
    setAttrsFn?: (id: string, attrs: Record<string, string>) => Promise<any>
    getChildBlocksFn?: (id: string) => Promise<any[]>
  } = {},
): Promise<{ updatedCount: number; matchedBindings: number }> {
  const setAttrsFn = api.setAttrsFn || (async () => {})
  const getChildBlocksFn = api.getChildBlocksFn || (async () => [])

  let updatedCount = 0
  let matchedBindings = 0

  // 1. 设置根文档属性 (包含全局演示配置)
  const firstSlideAttrs = presentation.slides[0]?.pageAttrs || {}
  const rootCombinedAttrs = { ...firstSlideAttrs, ...presentation.docRootAttrs }
  if (Object.keys(rootCombinedAttrs).length > 0) {
    await setAttrsFn(rootDocId, rootCombinedAttrs).catch(() => {})
    updatedCount++
  }

  // 2. 获取文档全量块结构
  const allBlocks = await fetchDocumentBlockTree(rootDocId, getChildBlocksFn)
  if (!allBlocks || allBlocks.length === 0) {
    return { updatedCount, matchedBindings }
  }

  // 3. 回填水平分割线页面属性与提词备注（合并有/无前导分割线两种对齐偏移）
  const dividerBlocks = allBlocks.filter(isThematicDividerBlock)
  const hasLeadingDivider = dividerBlocks.length >= presentation.slides.length
  const startSlideIdx = hasLeadingDivider ? 0 : 1
  for (let i = startSlideIdx; i < presentation.slides.length; i++) {
    const slide = presentation.slides[i]
    const tbBlock = dividerBlocks[hasLeadingDivider ? i : i - 1]
    if (!tbBlock?.id) continue

    const pageAttrs = { ...slide.pageAttrs }
    if (slide.notes) {
      pageAttrs[ATTR_PAGE_NOTES] = slide.notes
    }
    if (Object.keys(pageAttrs).length > 0) {
      await setAttrsFn(tbBlock.id, pageAttrs).catch(() => {})
      updatedCount++
    }
  }

  // 4. 回填元素级属性 (v-click, motion, shiki-lines, slot, author 等)
  const elementBindings = presentation.blockAttrBindings.filter(b => !b.isPageLevel)
  if (elementBindings.length > 0) {
    const usedBlockIds = new Set<string>()

    for (const binding of elementBindings) {
      const targetBlock = allBlocks.find(b => {
        if (usedBlockIds.has(b.id)) return false
        const bType = normalizeBlockType(b.type)
        if (!matchesBlockTypeBinding(binding.blockType, bType)) return false

        const bContent = String(b.content || b.markdown || "").trim()
        if (binding.attrs[ATTR_ELEM_NOTE] === "true") {
          if (bContent.includes("演讲备注") || bContent.includes("讲稿备注")) return true
        }
        if (binding.contentPreview) {
          const cleanSnippet = binding.contentPreview.slice(0, 15)
          if (bContent.includes(cleanSnippet)) return true
        }
        return false
      })

      if (targetBlock?.id) {
        usedBlockIds.add(targetBlock.id)
        await setAttrsFn(targetBlock.id, binding.attrs).catch(() => {})
        updatedCount++
        matchedBindings++
      }
    }
  }

  return { updatedCount, matchedBindings }
}
