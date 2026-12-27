import { confirm, showMessage } from "siyuan"
import { deleteBlock, insertBlock, setBlockAttrs, sql } from "@/api"
import { globalDocumentCompiler } from "@/compiler/document-compiler"
import { syncDomBlockAttrs } from "@/sync/dom-attr-sync"
import {
  ATTR_ELEM_CLICK,
  ATTR_ELEM_MOTION,
  ATTR_PAGE_TRANSITION,
  ATTR_PAGE_TRANSITION_DURATION,
  ATTR_VIDEO_AUTOPLAY,
  ATTR_VIDEO_CONTROLS,
  ATTR_VIDEO_LOOP,
  ATTR_VIDEO_MUTED,
} from "@/types/slides-protocol"
import {
  clearAnimationsForDocument,
  runAutoAnimationForDocument,
} from "@/sync/auto-animation-normalizer"
import { executeConvertToSuperBlock } from "@/sync/superblock-transform"
import type { IInspectorActionsContext } from "./attr-persistence"
import { createElementAttrActions } from "./element-attr-actions"
import { createPageLayoutActions } from "./page-layout-actions"

export interface ILayoutActionsDeps {
  saveAttr: (key: string, value: string) => Promise<void>
  saveAttrs: (attrs: Record<string, string>) => Promise<void>
  savePageAttr: (key: string, value: string) => Promise<void>
  triggerSaveNotice?: (msg?: string) => void
  isBatchProcessing?: any
}

/**
 * 版式与元素指令领域模块门面（RF-036 拆分后保留原签名）：
 * - 视频开关、分页符插入/删除、超级块转换与文档级动画批处理留驻本文件；
 * - 元素指令（v-click/v-motion/anim/slot/align/Shiki/maxHeight）与块属性清除
 *   委托 element-attr-actions.ts；
 * - 图片角色、配图版式同步、超级块宽度重置与四叶草版式编排
 *   委托 page-layout-actions.ts。
 */
export interface IUnifyTransitionsDeps {
  sqlFn?: (stmt: string) => Promise<any[]>
  setBlockAttrsFn?: (id: string, attrs: Record<string, string>) => Promise<any>
  confirmFn?: (title: string, text: string, confirmCallback?: () => void, cancelCallback?: () => void) => void
  showMessageFn?: (text: string) => void
  onSuccessNotice?: (msg?: string) => void
  compileCurrentDocFn?: () => Promise<void>
  extraCandidateIds?: string[]
  syncDomFn?: (id: string, attrs: Record<string, string>) => void
  setOverrideFn?: (id: string, attrs: Record<string, string>) => void
}

/**
 * 将当前文档内所有单页自定义转场属性清空，使全部页面统一跟随全局默认转场
 */
export async function unifyTransitionsForDocument(
  docId: string,
  deps?: IUnifyTransitionsDeps,
): Promise<{ targetIds: string[]; successCount: number; errorCount: number }> {
  const showMsg = deps?.showMessageFn || showMessage
  const sqlFn = deps?.sqlFn || sql
  const setAttrsFn = deps?.setBlockAttrsFn || setBlockAttrs
  const confirmFn = deps?.confirmFn || confirm
  const syncDom = deps?.syncDomFn || syncDomBlockAttrs
  const setOverride = deps?.setOverrideFn || ((id, attrs) => globalDocumentCompiler.setBlockAttrOverride(id, attrs))

  const idSet = new Set<string>()
  const safeDocId = docId.replace(/'/g, "''")
  const rows = (await sqlFn(
    `SELECT DISTINCT block_id FROM attributes WHERE root_id = '${safeDocId}' AND type = 'b' AND name IN ('${ATTR_PAGE_TRANSITION}', '${ATTR_PAGE_TRANSITION_DURATION}') AND value != '' LIMIT 9999`,
  ).catch(() => [])) || []

  if (Array.isArray(rows)) {
    for (const row of rows) {
      const id = row?.block_id
      if (typeof id === "string" && id.trim()) {
        idSet.add(id.trim())
      }
    }
  }

  for (const extraId of deps?.extraCandidateIds || []) {
    if (extraId && extraId.trim()) {
      idSet.add(extraId.trim())
    }
  }

  const targetIds = Array.from(idSet)
  if (targetIds.length === 0) {
    showMsg("当前文档所有页面已为跟随全局，无需统一")
    return { targetIds: [], successCount: 0, errorCount: 0 }
  }

  return await new Promise((resolve) => {
    confirmFn(
      "统一转场动效",
      `将清除 ${targetIds.length} 页的单页自定义转场与时长设置，使所有页面统一跟随全局默认转场，是否继续？`,
      async () => {
        let successCount = 0
        let errorCount = 0
        const clearPayload = {
          [ATTR_PAGE_TRANSITION]: "",
          [ATTR_PAGE_TRANSITION_DURATION]: "",
        }

        for (const id of targetIds) {
          try {
            setOverride(id, clearPayload)
            syncDom(id, clearPayload)
            await setAttrsFn(id, clearPayload)
            successCount++
          } catch {
            errorCount++
          }
        }

        if (deps?.compileCurrentDocFn) {
          await deps.compileCurrentDocFn()
        }

        const msg = errorCount > 0
          ? `已统一 ${successCount} 页转场动效（${errorCount} 页失败）`
          : `已将 ${successCount} 页转场动效统一为跟随全局`
        showMsg(msg)
        if (deps?.onSuccessNotice) {
          deps.onSuccessNotice(msg)
        }
        resolve({ targetIds, successCount, errorCount })
      },
      () => {
        resolve({ targetIds, successCount: 0, errorCount: 0 })
      },
    )
  })
}

export function createLayoutActions(ctx: IInspectorActionsContext, deps: ILayoutActionsDeps) {
  const { saveAttr, saveAttrs } = deps

  async function onToggleVideoAutoplay() {
    const nextVal = ctx.videoAutoplay.value ? "false" : "true"
    if (nextVal === "true") {
      await saveAttrs({
        [ATTR_VIDEO_AUTOPLAY]: "true",
        [ATTR_VIDEO_MUTED]: "true",
      })
      ctx.activeBlockAttrs.value[ATTR_VIDEO_AUTOPLAY] = "true"
      ctx.activeBlockAttrs.value[ATTR_VIDEO_MUTED] = "true"
    } else {
      await saveAttr(ATTR_VIDEO_AUTOPLAY, "false")
      ctx.activeBlockAttrs.value[ATTR_VIDEO_AUTOPLAY] = "false"
    }
  }

  async function onToggleVideoLoop() {
    const nextVal = ctx.videoLoop.value ? "false" : "true"
    await saveAttr(ATTR_VIDEO_LOOP, nextVal)
  }

  async function onToggleVideoMuted() {
    const nextVal = ctx.videoMuted.value ? "false" : "true"
    await saveAttr(ATTR_VIDEO_MUTED, nextVal)
  }

  async function onToggleVideoControls() {
    const nextVal = ctx.videoControls.value ? "false" : "true"
    await saveAttr(ATTR_VIDEO_CONTROLS, nextVal)
  }

  async function onInsertDividerBefore() {
    if (!ctx.activeBlockId.value) return
    try {
      await insertBlock("markdown", "---", ctx.activeBlockId.value, undefined)
      showMessage("已在上方插入分页符")
      if (ctx.plugin) ctx.plugin.compileCurrentDocument()
    } catch (e) {
      showMessage("插入分页符失败")
    }
  }

  async function onInsertDividerAfter() {
    const targetId = ctx.activeBlockId.value || ctx.currentDocId.value
    if (!targetId) return
    try {
      await insertBlock("markdown", "---", undefined, targetId)
      showMessage("已在下方插入分页符")
      if (ctx.plugin) ctx.plugin.compileCurrentDocument()
    } catch (e) {
      showMessage("插入分页符失败")
    }
  }

  async function onDeleteCurrentBlock() {
    if (!ctx.activeBlockId.value) return
    try {
      await deleteBlock(ctx.activeBlockId.value)
      showMessage("已删除该分页符")
      ctx.activeBlockId.value = ""
      ctx.activeBlockType.value = ""
      if (ctx.plugin) ctx.plugin.compileCurrentDocument()
    } catch (e) {
      showMessage("删除失败")
    }
  }

  async function onAutoAnimateDocument() {
    const docId = ctx.currentDocId.value || ctx.plugin?.currentDocId
    if (!docId) {
      showMessage("请先在主编辑区打开幻灯片文档")
      return
    }
    if (deps.isBatchProcessing?.value) {
      showMessage("正在批量处理中，请稍候...")
      return
    }

    if (deps.isBatchProcessing) {
      deps.isBatchProcessing.value = true
    }
    try {
      await runAutoAnimationForDocument(docId, {
        onSuccessNotice: deps.triggerSaveNotice,
        compileCurrentDocFn: async () => {
          if (ctx.plugin) {
            await ctx.plugin.compileCurrentDocument()
          }
        },
      })
    } finally {
      if (deps.isBatchProcessing) {
        deps.isBatchProcessing.value = false
      }
    }
  }

  async function onClearAnimationsDocument() {
    const docId = ctx.currentDocId.value || ctx.plugin?.currentDocId
    if (!docId) {
      showMessage("请先在主编辑区打开幻灯片文档")
      return
    }
    if (deps.isBatchProcessing?.value) {
      showMessage("正在批量处理中，请稍候...")
      return
    }

    if (deps.isBatchProcessing) {
      deps.isBatchProcessing.value = true
    }
    try {
      const res = await clearAnimationsForDocument(docId, {
        onSuccessNotice: deps.triggerSaveNotice,
        compileCurrentDocFn: async () => {
          if (ctx.plugin) {
            await ctx.plugin.compileCurrentDocument()
          }
        },
      })
      if (res.successCount > 0 && ctx.activeBlockId.value && res.targets.some(t => t.blockId === ctx.activeBlockId.value)) {
        delete ctx.activeBlockAttrs.value[ATTR_ELEM_CLICK]
        delete ctx.activeBlockAttrs.value[ATTR_ELEM_MOTION]
      }
    } finally {
      if (deps.isBatchProcessing) {
        deps.isBatchProcessing.value = false
      }
    }
  }

  async function onConvertToSuperBlock() {
    const res = await executeConvertToSuperBlock({
      currentDocId: ctx.currentDocId?.value || "",
      activeBlockId: ctx.activeBlockId?.value || "",
    })

    if (!res.success) {
      showMessage(res.error || "合并为横向超级块失败")
      return
    }

    const notice = `🎉 已成功合并为横向超级块 (${res.colCount || 2} 列)`
    showMessage(notice)
    if (deps.triggerSaveNotice) {
      deps.triggerSaveNotice(notice)
    }

    if (ctx.plugin?.compileCurrentDocument) {
      await ctx.plugin.compileCurrentDocument(ctx.currentDocId?.value)
    }
  }

  async function onUnifyTransitions() {
    const docId = ctx.currentDocId.value || ctx.plugin?.currentDocId
    if (!docId) {
      showMessage("请先在主编辑区打开幻灯片文档")
      return
    }
    if (deps.isBatchProcessing?.value) {
      showMessage("正在批量处理中，请稍候...")
      return
    }

    const extraCandidateIds = (ctx.latestDoc.value?.slides || [])
      .filter(s => Boolean(s?.frontmatter?.transition || s?.frontmatter?.transitionDuration) && Boolean(s?.startBlockId))
      .map(s => s.startBlockId as string)

    if (deps.isBatchProcessing) {
      deps.isBatchProcessing.value = true
    }
    try {
      const res = await unifyTransitionsForDocument(docId, {
        extraCandidateIds,
        onSuccessNotice: deps.triggerSaveNotice,
        compileCurrentDocFn: async () => {
          if (ctx.plugin) {
            await ctx.plugin.compileCurrentDocument(docId)
          }
        },
      })
      if (res.successCount > 0) {
        for (const slide of ctx.latestDoc.value?.slides || []) {
          if (slide?.frontmatter && res.targetIds.includes(slide.startBlockId || "")) {
            delete slide.frontmatter.transition
            delete slide.frontmatter.transitionDuration
          }
        }
        if (ctx.activeBlockId.value && res.targetIds.includes(ctx.activeBlockId.value)) {
          delete ctx.activeBlockAttrs.value[ATTR_PAGE_TRANSITION]
          delete ctx.activeBlockAttrs.value[ATTR_PAGE_TRANSITION_DURATION]
        }
      }
    } finally {
      if (deps.isBatchProcessing) {
        deps.isBatchProcessing.value = false
      }
    }
  }

  return {
    onToggleVideoAutoplay,
    onToggleVideoLoop,
    onToggleVideoMuted,
    onToggleVideoControls,
    ...createElementAttrActions(ctx, deps),
    ...createPageLayoutActions(ctx, deps),
    onInsertDividerBefore,
    onInsertDividerAfter,
    onDeleteCurrentBlock,
    onConvertToSuperBlock,
    onAutoAnimateDocument,
    onClearAnimationsDocument,
    onUnifyTransitions,
  }
}
