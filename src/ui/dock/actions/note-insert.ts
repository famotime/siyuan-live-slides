/**
 * 讲稿备注块插入定位与属性标记（自 notes-actions 抽离，RF-034）
 *
 * 「插入到下页起始块之前 / 末块之后 / 追加文档尾」三段式定位的单一实现，
 * 供即时创建、AI 提词落稿与批量追加共用。
 */

import { appendBlock, insertBlock, setBlockAttrs } from "@/api"
import { globalDocumentCompiler } from "@/compiler/document-compiler"
import { mirrorBlockSelection } from "@/sync/selection-mirror"
import type { ISlidesVirtualPage } from "@/types/slides-protocol"
import { ATTR_ELEM_NOTE } from "@/types/slides-protocol"

/** 讲稿插入定位输入 */
export interface INoteInsertTarget {
  /** 目标页（末页兜底时取其末块为锚点） */
  slide: ISlidesVirtualPage | null | undefined
  /** 目标页在 slides 中的下标（未知传 -1） */
  idx: number
  /** 全部幻灯片页（用于取下页起始块） */
  slides: ISlidesVirtualPage[]
  /** 文档 id 兜底（末页且无锚点块时追加到文档尾） */
  docId: string
}

/**
 * 插入讲稿 markdown 并返回新块 id
 * 定位优先级：下页起始块之前 → 本页末块（讲稿块优先，其次正文末块/起始块）之后 → 文档尾追加
 */
export async function insertNoteMarkdown(
  payload: string,
  target: INoteInsertTarget,
): Promise<string | undefined> {
  let insertedRes: any = null
  if (target.idx !== -1 && target.idx < target.slides.length - 1) {
    const nextSlide = target.slides[target.idx + 1]
    insertedRes = await insertBlock("markdown", payload, nextSlide.startBlockId)
  } else {
    const lastBlock = target.slide?.noteBlocks?.slice(-1)[0] || target.slide?.blocks?.slice(-1)[0]
    const previousId = lastBlock?.id || target.slide?.startBlockId
    if (previousId) {
      insertedRes = await insertBlock("markdown", payload, undefined, previousId)
    } else {
      insertedRes = await appendBlock("markdown", payload, target.docId)
    }
  }
  return insertedRes?.[0]?.doOperations?.[0]?.id || insertedRes?.[0]?.id
}

/**
 * 为新建讲稿块标记 ATTR_ELEM_NOTE：内核属性 + 编译 override，
 * 传入 mirrorApp 时同步镜像编辑区选区定位。
 */
export async function markNoteBlockAttrs(newId: string, options?: { mirrorApp?: any }) {
  await setBlockAttrs(newId, { [ATTR_ELEM_NOTE]: "true" })
  globalDocumentCompiler.setBlockAttrOverride(newId, { [ATTR_ELEM_NOTE]: "true" })
  if (options?.mirrorApp) {
    mirrorBlockSelection(newId, options.mirrorApp)
  }
}
