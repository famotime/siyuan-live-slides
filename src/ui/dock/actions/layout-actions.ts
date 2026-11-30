import { showMessage } from "siyuan"
import { deleteBlock, insertBlock } from "@/api"
import {
  ATTR_ELEM_CLICK,
  ATTR_ELEM_MOTION,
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
  }
}
