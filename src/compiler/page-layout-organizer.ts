/**
 * 页面级多栏版式组织、卡片首行清洗与章节编号推导（自 slides-ast-builder 抽离，RF-043）
 *
 * 职责：
 * 1. organizePageLayouts：为每页整理多栏/四叶草/时间线/步骤版式的 header/col-N 插槽、清洗卡片首项前缀、同步 page.rawMarkdown；
 * 2. assignChapterNumbers：按可见页面顺序为未显式指定 chapterNo 的 chapter 页递增编号（跳过隐藏页）。
 */

import type { ISlidesBlockItem, ISlidesVirtualPage } from "../types/slides-protocol"
import { isColsHeaderLayout, isHeadingBlock, isSlideHidden } from "../types/slides-protocol"
import { isListItemType } from "./block-type-predicates"
import { chunkSequentialFlowRows, distributeNColumns } from "./directive-wrapper"
import { cleanCardListItemMarkdown, isListItemNode } from "./superblock-scanner"

/** 清洗首块列表项前缀，并同步调整同列表容器下的延续块与嵌套缩进偏移 */
function cleanFirstListBlock(list: ISlidesBlockItem[]): void {
  const valid = list.filter(b =>
    Boolean((b.rawMarkdown || b.content || "").trim()) ||
    Boolean(b.isSuperBlock && Array.isArray(b.children) && b.children.length > 0),
  )
  if (valid.length === 0) return
  const first = valid[0]
  const md = (first.rawMarkdown || first.content || "").trim()
  const isList = !first.isSuperBlock && (isListItemNode(first) || /^(?:[-*+]|\d+\.)\s+/.test(md))
  if (isList) {
    const hadPrefix = /^(?:[-*+]|\d+\.)\s+/.test(md)
    first.rawMarkdown = cleanCardListItemMarkdown(first.rawMarkdown || first.content || "")
    first.content = first.rawMarkdown
    if (hadPrefix && first.parentContainerId) {
      const baseLevel = first.listLevel ?? 0
      for (const sibling of valid.slice(1)) {
        if (sibling.parentContainerId === first.parentContainerId) {
          if (sibling.isListContinuation && (sibling.listLevel ?? 0) === baseLevel) {
            sibling.isParentMarkerStripped = true
          } else if ((sibling.listLevel ?? 0) > baseLevel) {
            sibling.listLevel = Math.max(0, (sibling.listLevel ?? 0) - 1)
          }
        }
      }
    }
  }
}

/**
 * 为每一页整理多栏插槽结构与卡片首行清洗，并同步 page.rawMarkdown
 */
export function organizePageLayouts(slides: ISlidesVirtualPage[]): void {
  for (let i = 0; i < slides.length; i++) {
    const page = slides[i]

    // 组织多栏插槽或常规内容（排除纯分界占位块）
    const contentBlocks = page.blocks.filter(b => b.slot !== "slot-divider-right")
    const layout = page.frontmatter.layout || "default"

    if (layout === "clover" || layout === "timeline" || layout === "steps" || isColsHeaderLayout(layout)) {
      let headerList: ISlidesBlockItem[] = []
      // 1. 显式指定的 slot === "header" 具有最高优先级，无条件作为跨通栏大标题
      const explicitHeader = contentBlocks.filter(b => b.slot === "header")
      if (explicitHeader.length > 0) {
        headerList = explicitHeader
      } else if (page.frontmatter.header !== false) {
        // 2. 通栏标题开启时自动嗅探首个标题或未分配插槽的头部文本块
        if (contentBlocks.length > 0) {
          const candidateH = contentBlocks.find(b => isHeadingBlock(b) && (!b.slot || b.slot === "default"))
          if (candidateH) {
            headerList = [candidateH]
          } else if (contentBlocks.length >= 2) {
            // 启发式：首块若未分配插槽且后方有多个内容块时，自动提取为表头大标题
            const firstBlock = contentBlocks[0]
            if (!firstBlock.slot || firstBlock.slot === "default") {
              headerList = [firstBlock]
            }
          }
        }
      }

      for (const b of headerList) {
        if (!b.slot || b.slot === "default") {
          b.slot = "header"
        }
      }

      const rem = contentBlocks.filter(b => !headerList.includes(b))

      // 确定栏数 targetCols (自适应 2~N 栏，四叶草固定为 4 象限，时间线/步骤 2~6 节点)
      let targetCols = 2
      if (layout === "clover") {
        targetCols = 4
      } else if (layout === "timeline" || layout === "steps") {
        if (rem.length === 1 && rem[0].children && rem[0].children.length >= 2) {
          targetCols = Math.min(6, Math.max(2, rem[0].children.length))
        } else if (rem.length >= 2) {
          targetCols = Math.min(6, rem.length)
        } else {
          targetCols = 3
        }
      } else if (layout === "three-cols-header") {
        targetCols = 3
      } else if (layout === "two-cols-header") {
        targetCols = 2
      } else {
        let maxColSlot = 0
        for (const b of rem) {
          const m = (b.slot || "").match(/^col-(\d+)$/i)
          if (m) {
            maxColSlot = Math.max(maxColSlot, parseInt(m[1], 10))
          }
        }
        if (maxColSlot >= 2) {
          targetCols = maxColSlot
        } else if (page.frontmatter.layoutRatio) {
          const r = page.frontmatter.layoutRatio.trim()
          if (r.includes(":")) {
            const parts = r.split(":").map(p => parseFloat(p.trim())).filter(n => !isNaN(n) && n > 0)
            if (parts.length >= 2) targetCols = parts.length
          } else {
            const tokens = r.split(/\s+/).filter(Boolean)
            if (tokens.length >= 2) targetCols = tokens.length
          }
        } else if (rem.length === 1 && rem[0].children && rem[0].children.length >= 2) {
          targetCols = Math.min(6, rem[0].children.length)
        } else {
          const listItems = rem.filter(
            b => b.isListItem || isListItemType(b.type) || /^(?:[-*+]|\d+\.)\s+/.test((b.rawMarkdown || b.content || "").trim()),
          )
          if (listItems.length >= 2) {
            targetCols = Math.min(6, listItems.length)
          }
        }
      }

      const flowRows = (isColsHeaderLayout(layout) && layout !== "clover")
        ? chunkSequentialFlowRows(contentBlocks, { defaultCols: targetCols, layoutRatio: page.frontmatter.layoutRatio })
        : []

      if (flowRows.length > 0) {
        // 严格顺序流式切分模式 (Sequential Flow):
        // 显式 default 或未分配插槽的通栏段落保留，不强制打上 col-1
        let pageFirstHAssigned = false

        for (const row of flowRows) {
          if (row.type === "fullwidth") {
            for (const b of row.blocks) {
              if (isHeadingBlock(b) && !pageFirstHAssigned) {
                if (!b.slot || b.slot === "default") {
                  b.slot = "header"
                }
                pageFirstHAssigned = true
              }
              // 通栏正文段落保持 default 或原样，不回填 col-X
            }
          } else if (row.type === "grid") {
            row.cols.forEach((colList, colIdx) => {
              const slotName = `col-${colIdx + 1}`
              for (const b of colList) {
                if (!b.slot || b.slot === "default") {
                  b.slot = slotName
                }
              }
              cleanFirstListBlock(colList)
            })
          }
        }
      } else {
        const cols = distributeNColumns(rem, targetCols)

        // 为虚拟 AST 模型上的块补全 slot，确保 Web 沙箱接收到 slides 时 slot 与渲染对齐
        cols.forEach((colList, colIdx) => {
          const slotName = `col-${colIdx + 1}`
          for (const b of colList) {
            if (!b.slot || b.slot === "default") {
              b.slot = slotName
            }
          }
          cleanFirstListBlock(colList)
        })

        // 若 rem 原本只有 1 个单块且被成功解构为多块，更新 page.blocks
        const decompressedBlocks = cols.flat()
        if (rem.length === 1 && decompressedBlocks.length > 1) {
          const origIdx = page.blocks.findIndex(b => b.id === rem[0].id)
          if (origIdx !== -1) {
            page.blocks.splice(origIdx, 1, ...decompressedBlocks)
          }
        }
      }
    }

    page.rawMarkdown = page.blocks
      .filter(b => b.slot !== "slot-divider-right")
      .map(b => b.rawMarkdown || b.content || "")
      .filter(Boolean)
      .join("\n\n")
      .trim()
  }
}

/**
 * chapter 版式章节序号推导：按可见页面顺序为未显式指定 chapterNo 的 chapter 页编号（隐藏页不参与计数）
 */
export function assignChapterNumbers(slides: ISlidesVirtualPage[]): void {
  let chapterCounter = 0
  for (const chapterPage of slides) {
    if (chapterPage.frontmatter?.layout !== "chapter") continue
    // 隐藏页不参与章节计数（isSlideHidden 兼容 boolean 与字符串两种 IAL 形态）
    if (isSlideHidden(chapterPage)) continue
    chapterCounter += 1
    if (!chapterPage.frontmatter.chapterNo) {
      chapterPage.frontmatter.chapterNo = chapterCounter
    }
  }
}
