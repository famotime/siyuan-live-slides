/**
 * 即现 (SiYuan Live Slides) 原生演示文档解析与导入器
 *
 * 核心职责：
 * 1. 精准识别并剥离正文中紧随各块的 IAL 属性标记 ({: custom-slides-* ...})，生成 100% 纯净整洁的 Markdown；
 * 2. 剥离正文中的演讲备注 Callout 块 (> [!NOTE] 💡 演讲备注)，提取为页面级提词备注存入分割线属性，杜绝备注污染正文；
 * 3. 严格规范分页分割线：确保文档开头有且仅有一条前导分割线，且各页之间绝无重复分割线，分割线数量与幻灯片页数 1:1 精准对应；
 * 4. 搜集并读取本地相对路径素材，支持上传至思源 assets/ 资产库并重写路径；
 * 5. 建档后通过思源 API 批量回填页面属性与元素级动效/插槽属性（委托 live-slides-backfill）。
 */

import { parseKramdownIAL } from "./ast-crawler"
import { getRuntimeModule } from "../engine/runtime-node"
import { fetchDocumentBlockTree, backfillLiveSlidesAttributes } from "./live-slides-backfill"
import type { IExtractedAssetItem } from "./asset-importer"
import type { IParsedSlideItem, IParsedSlidesPresentation } from "./slides-importer"
import {
  ATTR_DOC_ASPECT_RATIO,
  ATTR_DOC_COLOR_SCHEMA,
  ATTR_DOC_DEFAULT_TRANSITION,
  ATTR_DOC_THEME,
  ATTR_PAGE_LAYOUT,
  ATTR_PAGE_NOTES,
  ATTR_ELEM_CLICK,
  ATTR_ELEM_NOTE,
  ATTR_ELEM_SHIKI_LINES,
  ATTR_ELEM_SLOT,
} from "../types/slides-protocol"

export { fetchDocumentBlockTree, backfillLiveSlidesAttributes }

/** 块属性绑定条目 */
export interface ILiveSlideBlockBinding {
  /** 所在幻灯片页码 (从 1 开始) */
  pageIndex: number
  /** 关联块的类型特征 ('h' 标题, 'tb' 分割线, 'i' 列表项, 'p' 段落, 'c' 代码块, 'b' 引用块, 'img' 图片等) */
  blockType: string
  /** 块文本的前缀指纹 (纯文本前 40 字符，用于回填时对齐思源生成的真实块) */
  contentPreview: string
  /** 提取到的块属性字典 */
  attrs: Record<string, string>
  /** 是否为页面级属性 (承载在水平分割线或第 1 页首块) */
  isPageLevel?: boolean
}

/** 即现演示文档解析产物 */
export interface IParsedLiveSlidesPresentation extends IParsedSlidesPresentation {
  formatType: "live"
  blockAttrBindings: ILiveSlideBlockBinding[]
}

export interface ILiveImportOptions {
  /** 是否将演讲备注 Callout 彻底从正文中移除 (默认 false：正文保留提示块显示，IAL 转换为块属性) */
  stripCalloutNotes?: boolean
}

/** 智能嗅探文档格式是【即现原生文档】还是【Slidev 演示工程】 */
export function detectPresentationFormat(
  contentOrFileName: string,
  content = "",
): "live" | "slidev" {
  const combined = `${contentOrFileName}\n${content}`
  if (/custom-slides-[\w-]+/i.test(combined) || /\{:\s*custom-slides-/i.test(combined)) {
    return "live"
  }
  if (/^---\s*[\r\n]+(?:\s*#.*[\r\n]+)*(?:layout|theme|highlighter|transition|background):/im.test(combined)) {
    return "slidev"
  }
  return "live"
}

/** 提取文本中引用的媒体资源路径 (排除 http/https/data:) */
function extractLocalAssetPaths(text: string): string[] {
  const assets: string[] = []
  function addPath(raw: string) {
    const clean = raw.trim().replace(/^['"]|['"]$/g, "")
    if (!clean || /^(?:https?:|\/\/|data:)/i.test(clean)) return
    if (!assets.includes(clean)) {
      assets.push(clean)
    }
  }

  const mdImgRegex = /!\[.*?\]\((.+?)\)/g
  let m: RegExpExecArray | null
  while ((m = mdImgRegex.exec(text)) !== null) {
    addPath(m[1].trim().split(/\s+/)[0])
  }

  const htmlImgRegex = /<img\s+[^>]*src=["']([^"']+)["']/gi
  while ((m = htmlImgRegex.exec(text)) !== null) {
    if (m[1]) addPath(m[1])
  }

  const attrImgRegex = /custom-slides-(?:image|background)=["']([^"']+)["']/g
  while ((m = attrImgRegex.exec(text)) !== null) {
    if (m[1]) addPath(m[1])
  }

  return assets
}

/** 安全尝试从本地文件系统读取二进制资产 (适用于 Node / Electron 桌面宿主环境) */
function tryReadLocalBinary(absOrRelPath: string, candidateBaseDirs: string[] = []): Uint8Array | null {
  try {
    const fs = getRuntimeModule<typeof import("node:fs")>("fs")
    const path = getRuntimeModule<typeof import("node:path")>("path")
    if (!fs) return null

    if (fs.existsSync(absOrRelPath)) {
      const buf = fs.readFileSync(absOrRelPath)
      return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
    }

    if (path) {
      for (const base of candidateBaseDirs) {
        if (!base) continue
        const candidate = path.resolve(base, absOrRelPath)
        if (fs.existsSync(candidate)) {
          const buf = fs.readFileSync(candidate)
          return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
        }
      }
    }
  } catch {}
  return null
}

/** 搜集 Markdown 中引用的所有本地文件资产 */
export function collectLocalAssetsForMarkdown(
  markdownText: string,
  baseDir = "",
): IExtractedAssetItem[] {
  const assetPaths = extractLocalAssetPaths(markdownText)
  const items: IExtractedAssetItem[] = []
  const path = getRuntimeModule<typeof import("node:path")>("path")

  const candidateDirs: string[] = []
  if (baseDir) candidateDirs.push(baseDir)
  if (typeof process !== "undefined" && process.cwd) {
    candidateDirs.push(process.cwd())
    if (path) {
      try {
        candidateDirs.push(path.resolve(process.cwd(), "docs"))
        candidateDirs.push(path.resolve(process.cwd(), "docs/reference"))
        if (baseDir) {
          candidateDirs.push(path.resolve(baseDir, ".."))
          candidateDirs.push(path.resolve(baseDir, "reference"))
        }
      } catch {}
    }
  }

  for (const relPath of assetPaths) {
    const bytes = tryReadLocalBinary(relPath, candidateDirs)
    if (bytes) {
      const fileName = relPath.split(/[\\/]/).pop() || relPath
      items.push({
        zipPath: relPath,
        fileName,
        data: bytes,
        blob: typeof Blob !== "undefined" ? new Blob([bytes as any]) : undefined,
      })
    }
  }

  return items
}

interface ILastBlockInfo {
  blockType: string
  contentPreview: string
  isFirstHeadingInDoc?: boolean
  isDivider?: boolean
  isCalloutNote?: boolean
}

function extractCalloutNoteBlock(lines: string[], startIndex: number) {
  const calloutLines: string[] = []
  const noteLines: string[] = []
  let nextIdx = startIndex

  while (nextIdx < lines.length) {
    const curLine = lines[nextIdx]
    const curTrim = curLine.trim()
    if (curTrim.startsWith(">")) {
      calloutLines.push(curLine)
      const bodyLine = curTrim
        .replace(/^>\s*(?:\[!NOTE\]\s*)?💡?\s*演讲备注/i, "")
        .replace(/^>\s*/, "")
        .trim()
      if (bodyLine) noteLines.push(bodyLine)
      nextIdx++
    } else if (/^\{:\s*custom-slides-note="true"\s*\}$/i.test(curTrim)) {
      nextIdx++
      break
    } else {
      nextIdx--
      break
    }
  }

  return { calloutLines, noteLines, endIndex: nextIdx }
}

function extractSlideAttrsFromIal(ialLine: string): Record<string, string> {
  const attrs = parseKramdownIAL(ialLine)
  const slideAttrs: Record<string, string> = {}
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith("custom-slides-") || k === "id" || k === "class") {
      slideAttrs[k] = v
    }
  }
  return slideAttrs
}

function classifyContentBlock(
  trimmed: string,
  currentPageIndex: number,
  lastBlock: ILastBlockInfo | null,
  currentDocTitle: string,
): { blockInfo: ILastBlockInfo; detectedTitle: string } {
  let bType = "p"
  let isFirstDocH = false
  let detectedTitle = currentDocTitle

  const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/)
  if (headingMatch) {
    bType = "h"
    if (!detectedTitle && headingMatch[1].length <= 2) {
      detectedTitle = headingMatch[2].trim()
    }
    if (currentPageIndex === 1 && !lastBlock) {
      isFirstDocH = true
    }
  } else if (/^[-*+]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
    bType = "i"
  } else if (trimmed.startsWith(">")) {
    bType = "b"
  } else if (/^!\[.*?\]\(.+?\)/.test(trimmed)) {
    bType = "img"
  }

  return {
    detectedTitle,
    blockInfo: {
      blockType: bType,
      contentPreview: trimmed.replace(/^#{1,6}\s+/, "").replace(/^[-*+]\s+/, "").slice(0, 40),
      isFirstHeadingInDoc: isFirstDocH,
      isDivider: false,
    },
  }
}

function computeLivePresentationStats(
  slides: IParsedSlideItem[],
  blockBindings: ILiveSlideBlockBinding[],
) {
  const layoutDistribution: Record<string, number> = {}
  let totalNotes = 0
  let totalVClicks = 0
  let totalShikiHighlights = 0
  let totalSlots = 0
  const allDiscoveredAssets: string[] = []

  for (const s of slides) {
    const layout = s.pageAttrs[ATTR_PAGE_LAYOUT] || "default"
    layoutDistribution[layout] = (layoutDistribution[layout] || 0) + 1
    if (s.notes) totalNotes++
    for (const a of s.assetReferences) {
      if (!allDiscoveredAssets.includes(a)) allDiscoveredAssets.push(a)
    }
  }

  for (const b of blockBindings) {
    if (b.attrs[ATTR_ELEM_CLICK]) totalVClicks++
    if (b.attrs[ATTR_ELEM_SHIKI_LINES]) totalShikiHighlights++
    if (b.attrs[ATTR_ELEM_SLOT]) totalSlots++
  }

  return {
    totalNotes,
    totalVClicks,
    totalShikiHighlights,
    totalSlots,
    discoveredAssets: allDiscoveredAssets,
    layoutDistribution,
  }
}

/** 解析即现原生 Markdown 演示文档 */
export function parseLiveSlidesMarkdown(
  rawMarkdown: string,
  options: ILiveImportOptions = {},
): IParsedLiveSlidesPresentation {
  const stripCalloutNotes = options.stripCalloutNotes === true
  const lines = rawMarkdown.split(/\r?\n/)

  const slides: IParsedSlideItem[] = []
  const blockBindings: ILiveSlideBlockBinding[] = []
  const docRootAttrs: Record<string, string> = {}
  let docTitle = ""

  let currentPageIndex = 1
  let currentSlidePageAttrs: Record<string, string> = {}
  let currentSlideNotes: string[] = []
  let currentSlideCleanLines: string[] = []
  let currentSlideAssets: string[] = []
  let inCodeFence = false
  let codeFenceMarker = ""
  let lastBlock: ILastBlockInfo | null = null

  function flushCurrentSlide() {
    const notesStr = currentSlideNotes.join("\n").trim()
    const pageAttrs = { ...currentSlidePageAttrs }
    if (notesStr) {
      pageAttrs[ATTR_PAGE_NOTES] = notesStr
    }

    slides.push({
      pageIndex: currentPageIndex,
      pageAttrs,
      notes: notesStr,
      rawMarkdown: currentSlideCleanLines.join("\n").trim(),
      hasVueComponent: false,
      hasStyleTag: false,
      assetReferences: [...currentSlideAssets],
    })

    currentPageIndex++
    currentSlidePageAttrs = {}
    currentSlideNotes = []
    currentSlideCleanLines = []
    currentSlideAssets = []
    lastBlock = null
  }

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i]
    const trimmed = rawLine.trim()

    // 1. 代码块围栏
    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})/)
    if (fenceMatch) {
      if (!inCodeFence) {
        inCodeFence = true
        codeFenceMarker = fenceMatch[1]
      } else if (trimmed.startsWith(codeFenceMarker)) {
        inCodeFence = false
        codeFenceMarker = ""
        lastBlock = {
          blockType: "c",
          contentPreview: currentSlideCleanLines.slice(-3).join("\n").slice(0, 40),
        }
      }
      currentSlideCleanLines.push(rawLine)
      continue
    }

    if (inCodeFence) {
      currentSlideCleanLines.push(rawLine)
      continue
    }

    // 2. 水平分割线 / 分页符检测
    if (/^(?:---|\*\*\*)\s*$/.test(trimmed)) {
      if (currentPageIndex !== 1 || currentSlideCleanLines.length > 0) {
        flushCurrentSlide()
      }
      lastBlock = { blockType: "tb", contentPreview: "---", isDivider: true }
      continue
    }

    // 3. Kramdown IAL 属性行检测
    const ialMatch = trimmed.match(/^\{:\s*([\s\S]+?)\s*\}$/)
    if (ialMatch) {
      const slideAttrs = extractSlideAttrsFromIal(ialMatch[0])
      if (Object.keys(slideAttrs).length > 0) {
        const isDivider = lastBlock?.isDivider
        if (isDivider || (currentPageIndex === 1 && lastBlock?.isFirstHeadingInDoc)) {
          Object.assign(currentSlidePageAttrs, slideAttrs)
          blockBindings.push({
            pageIndex: currentPageIndex,
            blockType: isDivider ? "tb" : "h",
            contentPreview: isDivider ? "---" : (lastBlock?.contentPreview || ""),
            attrs: slideAttrs,
            isPageLevel: true,
          })
          if (currentPageIndex === 1) {
            if (slideAttrs[ATTR_DOC_THEME]) docRootAttrs[ATTR_DOC_THEME] = slideAttrs[ATTR_DOC_THEME]
            if (slideAttrs[ATTR_DOC_ASPECT_RATIO]) docRootAttrs[ATTR_DOC_ASPECT_RATIO] = slideAttrs[ATTR_DOC_ASPECT_RATIO]
            if (slideAttrs[ATTR_DOC_DEFAULT_TRANSITION]) docRootAttrs[ATTR_DOC_DEFAULT_TRANSITION] = slideAttrs[ATTR_DOC_DEFAULT_TRANSITION]
            if (slideAttrs[ATTR_DOC_COLOR_SCHEMA]) docRootAttrs[ATTR_DOC_COLOR_SCHEMA] = slideAttrs[ATTR_DOC_COLOR_SCHEMA]
          }
        } else if (!(slideAttrs[ATTR_ELEM_NOTE] === "true" && stripCalloutNotes && lastBlock?.isCalloutNote)) {
          blockBindings.push({
            pageIndex: currentPageIndex,
            blockType: lastBlock?.blockType || "p",
            contentPreview: lastBlock?.contentPreview || "",
            attrs: slideAttrs,
            isPageLevel: false,
          })
        }
      }

      for (const val of Object.values(slideAttrs)) {
        if (/\.(?:png|jpe?g|gif|webp|svg|bmp|mp4|webm)(?:[?#]|$)/i.test(val)) {
          currentSlideAssets.push(val)
        }
      }
      continue
    }

    // 4. 演讲备注 Callout 块检测
    if (/^>\s*(?:\[!NOTE\]\s*)?💡?\s*演讲备注/i.test(trimmed)) {
      const { calloutLines, noteLines, endIndex } = extractCalloutNoteBlock(lines, i)
      i = endIndex
      if (noteLines.length > 0) {
        currentSlideNotes.push(...noteLines)
      }
      lastBlock = { blockType: "callout", contentPreview: "💡 演讲备注", isCalloutNote: true }
      if (!stripCalloutNotes) {
        currentSlideCleanLines.push(...calloutLines)
        blockBindings.push({
          pageIndex: currentPageIndex,
          blockType: "callout",
          contentPreview: noteLines[0] ? noteLines[0].slice(0, 30) : "💡 演讲备注",
          attrs: { [ATTR_ELEM_NOTE]: "true" },
          isPageLevel: false,
        })
      }
      continue
    }

    // 5. 普通正文行处理
    currentSlideCleanLines.push(rawLine)
    const foundAssets = extractLocalAssetPaths(rawLine)
    if (foundAssets.length > 0) {
      currentSlideAssets.push(...foundAssets)
    }
    if (!trimmed) continue

    const classified = classifyContentBlock(trimmed, currentPageIndex, lastBlock, docTitle)
    docTitle = classified.detectedTitle
    lastBlock = classified.blockInfo
  }

  if (inCodeFence) {
    console.warn(
      `[live-slides-importer] 检测到未闭合的代码围栏（\`${codeFenceMarker}\`），围栏内容已作为末页正文处理`,
    )
    inCodeFence = false
    codeFenceMarker = ""
  }

  if (currentSlideCleanLines.length > 0 || Object.keys(currentSlidePageAttrs).length > 0 || currentSlideNotes.length > 0) {
    flushCurrentSlide()
  }

  const flattenedMarkdown = slides.map(s => `---\n\n${s.rawMarkdown}`).join("\n\n").trim()

  return {
    formatType: "live",
    docTitle: docTitle || "即现演示文稿",
    docRootAttrs,
    slides,
    totalSlides: slides.length,
    stats: computeLivePresentationStats(slides, blockBindings),
    flattenedMarkdown,
    blockAttrBindings: blockBindings,
  }
}
