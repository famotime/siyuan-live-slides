/**
 * 元素指令领域动作（自 layout-actions 拆分，RF-036）
 *
 * 职责：块级 v-click / v-motion / 动效 / 插槽 / 对齐 / Shiki 高亮 / 最大高度指令、
 * 双栏对比快捷设置与块属性批量清除（含父列表项级联）。
 */

import { confirm, showMessage } from "siyuan"
import { setBlockAttrs } from "@/api"
import { globalDocumentCompiler } from "@/compiler/document-compiler"
import { syncDomBlockAttrs } from "@/sync/dom-attr-sync"
import {
  ATTR_ELEM_ALIGN,
  ATTR_ELEM_ANIM,
  ATTR_ELEM_ANIM_PROPS,
  ATTR_ELEM_CLICK,
  ATTR_ELEM_LINE_NUMBERS,
  ATTR_ELEM_MAX_HEIGHT,
  ATTR_ELEM_MOTION,
  ATTR_ELEM_NOTE,
  ATTR_ELEM_ROLE,
  ATTR_ELEM_SHIKI_LINES,
  ATTR_ELEM_SLOT,
  ATTR_PAGE_BACKGROUND,
  ATTR_PAGE_IMAGE,
  ATTR_PAGE_LAYOUT,
  ATTR_PAGE_LAYOUT_RATIO,
  ATTR_PAGE_TRANSITION,
  ATTR_VIDEO_AUTOPLAY,
  ATTR_VIDEO_CONTROLS,
  ATTR_VIDEO_LOOP,
  ATTR_VIDEO_MUTED,
} from "@/types/slides-protocol"
import type { IInspectorActionsContext } from "./attr-persistence"
import { findParentListItemId } from "./layout-dom-scope"

/** 元素指令领域动作依赖（结构化子集，门面透传同一 deps 对象） */
export interface IElementAttrActionsDeps {
  saveAttr: (key: string, value: string) => Promise<void>
}

export function createElementAttrActions(ctx: IInspectorActionsContext, deps: IElementAttrActionsDeps) {
  const { saveAttr } = deps

  function toggleElemClick() {
    if (ctx.elemClick.value) {
      saveAttr(ATTR_ELEM_CLICK, "")
    } else {
      saveAttr(ATTR_ELEM_CLICK, "+1")
    }
  }

  function onElemClickStepChange(step: string) {
    saveAttr(ATTR_ELEM_CLICK, step)
  }

  function onElemMotionChange(val: string) {
    if (val) {
      saveAttr(ATTR_ELEM_MOTION, val)
      saveAttr(ATTR_ELEM_ANIM, "")
      saveAttr(ATTR_ELEM_ANIM_PROPS, "")
    } else {
      saveAttr(ATTR_ELEM_MOTION, "")
    }
  }

  function onElemAnimChange(type: string, propsJson?: string) {
    if (type) {
      saveAttr(ATTR_ELEM_ANIM, type)
      saveAttr(ATTR_ELEM_ANIM_PROPS, propsJson || "")
      saveAttr(ATTR_ELEM_MOTION, "")
    } else {
      saveAttr(ATTR_ELEM_ANIM, "")
      saveAttr(ATTR_ELEM_ANIM_PROPS, "")
    }
  }

  function onElemSlotChange(slot: string) {
    const currentSlot = ctx.activeBlockAttrs.value[ATTR_ELEM_SLOT] || ""
    if (currentSlot === slot) {
      saveAttr(ATTR_ELEM_SLOT, "")
    } else {
      saveAttr(ATTR_ELEM_SLOT, slot)
    }
  }

  function onElemAlignChange(align: string) {
    const norm = (align || "").trim().toLowerCase()
    const currentAlign = (ctx.activeBlockAttrs.value[ATTR_ELEM_ALIGN] || "").trim().toLowerCase()
    if (!norm || currentAlign === norm) {
      saveAttr(ATTR_ELEM_ALIGN, "")
    } else if (norm === "left" || norm === "center" || norm === "right") {
      saveAttr(ATTR_ELEM_ALIGN, norm)
    }
  }

  function onElemShikiLinesChange(val: string) {
    ctx.elemShikiLines.value = val
    saveAttr(ATTR_ELEM_SHIKI_LINES, val)
  }

  function onElemMaxHeightChange(val: string) {
    const trimmed = val ? val.trim() : ""
    const normalized = /^\d+$/.test(trimmed) ? `${trimmed}px` : trimmed
    ctx.elemMaxHeight.value = normalized
    saveAttr(ATTR_ELEM_MAX_HEIGHT, normalized)
  }

  function toggleCodeLineNumbers() {
    const currentlyShown = ctx.codeLineNumbers
      ? ctx.codeLineNumbers.value
      : ctx.activeBlockAttrs.value[ATTR_ELEM_LINE_NUMBERS] !== "false"
    // 默认开启；关闭时写入 "false"，重新开启时清除属性保持文档整洁
    saveAttr(ATTR_ELEM_LINE_NUMBERS, currentlyShown ? "false" : "")
  }

  async function onSetTwoColsContrast() {
    const isThreeCols = ctx.currentSlideLayout.value === "three-cols-header"
    const slotVal = isThreeCols ? "col-1" : "left"
    await saveAttr(ATTR_ELEM_SLOT, slotVal)
    showMessage(isThreeCols ? "已将当前块设置为第 1 栏" : "已将当前块设置为双栏左栏")
  }

  async function onClearBlockAttrs() {
    const targetId = ctx.activeBlockId.value
    if (!targetId) return

    confirm(
      "清除块演示属性",
      "确定要清除当前块的所有演示属性（包含动画、插槽、备注等）吗？此操作无法撤销。",
      async () => {
        const clearMap = {
          [ATTR_ELEM_CLICK]: "",
          [ATTR_ELEM_MOTION]: "",
          [ATTR_ELEM_ANIM]: "",
          [ATTR_ELEM_ANIM_PROPS]: "",
          [ATTR_ELEM_SLOT]: "",
          [ATTR_ELEM_ALIGN]: "",
          [ATTR_ELEM_SHIKI_LINES]: "",
          [ATTR_ELEM_MAX_HEIGHT]: "",
          [ATTR_ELEM_LINE_NUMBERS]: "",
          [ATTR_ELEM_NOTE]: "",
          [ATTR_PAGE_LAYOUT]: "",
          [ATTR_PAGE_LAYOUT_RATIO]: "",
          [ATTR_ELEM_ROLE]: "",
          [ATTR_PAGE_TRANSITION]: "",
          [ATTR_PAGE_BACKGROUND]: "",
          [ATTR_PAGE_IMAGE]: "",
          [ATTR_VIDEO_AUTOPLAY]: "",
          [ATTR_VIDEO_LOOP]: "",
          [ATTR_VIDEO_MUTED]: "",
          [ATTR_VIDEO_CONTROLS]: "",
        }
        syncDomBlockAttrs(targetId, clearMap)
        await setBlockAttrs(targetId, clearMap)
        globalDocumentCompiler.clearBlockAttrOverride(targetId)

        const parentLiId = findParentListItemId(targetId)
        if (parentLiId) {
          syncDomBlockAttrs(parentLiId, clearMap)
          await setBlockAttrs(parentLiId, clearMap).catch(() => {})
          globalDocumentCompiler.clearBlockAttrOverride(parentLiId)
        }

        ctx.activeBlockAttrs.value = {}
        ctx.elemShikiLines.value = ""
        ctx.elemMaxHeight.value = ""
        if (ctx.pageBackground) ctx.pageBackground.value = ""
        ctx.pageImage.value = ""
        showMessage("已清除本块演示属性")
        if (ctx.plugin) {
          await ctx.plugin.compileCurrentDocument()
        }
      }
    )
  }

  return {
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
  }
}
