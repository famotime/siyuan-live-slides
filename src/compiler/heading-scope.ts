/**
 * 标题大纲作用域栈解析（自 slides-ast-builder 抽离，RF-043）
 *
 * 职责：维护单页内的标题层级作用域栈（同级/更高级标题弹出，子内容自动继承 slot/clicks/motion/custom-slides-*），
 * 栈实例由调用方（buildSlidesDocument）持有并在分页符处清零。
 */

import type { ISiYuanBlockNode, ISlidesMotionConfig } from "../types/slides-protocol"
import { getBlockHeadingLevel } from "./directive-wrapper"

export interface IHeadingScope {
  level: number
  slot?: string
  clicks?: string
  motion?: ISlidesMotionConfig
  customAttrs?: Record<string, string>
}

export interface IResolvedHeadingScope {
  slot?: string
  clicks?: string
  motion?: ISlidesMotionConfig
  attrs: Record<string, string>
}

/**
 * 解析当前块在标题作用域栈中的有效继承属性，并在全局标题时维护作用域栈
 */
export function resolveHeadingScope(
  headingStack: IHeadingScope[],
  itemNode: ISiYuanBlockNode,
  elemAttrs: {
    slot?: string
    clicks?: string
    motion?: ISlidesMotionConfig
  },
  inheritedContext?: {
    parentContainerId?: string
  },
): IResolvedHeadingScope {
  const headingLevel = getBlockHeadingLevel(itemNode)

  let effectiveSlot: string | undefined = elemAttrs.slot
  let effectiveClicks: string | undefined = elemAttrs.clicks || undefined
  let effectiveMotion: ISlidesMotionConfig | undefined = elemAttrs.motion
  let effectiveAttrs: Record<string, string> = { ...(itemNode.ial || {}) }

  if (headingLevel !== null) {
    // 遇到同级或更高级标题行时，栈中同级或低级标题退出作用域 (直到遇到另一个同级或高一级标题行)
    while (headingStack.length > 0 && headingStack[headingStack.length - 1].level >= headingLevel) {
      headingStack.pop()
    }

    // 获取当前标题的父级标题作用域 (若有)
    const parentScope = headingStack.length > 0 ? headingStack[headingStack.length - 1] : undefined

    // 未显式指定的属性向父级继承
    if (!effectiveSlot && parentScope?.slot) {
      effectiveSlot = parentScope.slot
    }
    if (!effectiveClicks && parentScope?.clicks && !inheritedContext?.parentContainerId) {
      effectiveClicks = parentScope.clicks
    }
    if (!effectiveMotion && parentScope?.motion) {
      effectiveMotion = parentScope.motion
    }

    // 合并自定义扩展属性 (custom-slides-*)
    const headingCustomAttrs: Record<string, string> = {
      ...(parentScope?.customAttrs || {}),
    }
    if (itemNode.ial) {
      for (const [k, v] of Object.entries(itemNode.ial)) {
        if (k.startsWith("custom-slides-") && !k.startsWith("custom-slides-slide")) {
          headingCustomAttrs[k] = v
        }
      }
    }

    // 仅全局大纲标题压入作用域栈；分栏容器内部子标题不污染全局大纲栈
    if (!inheritedContext?.parentContainerId) {
      headingStack.push({
        level: headingLevel,
        slot: effectiveSlot,
        clicks: effectiveClicks,
        motion: effectiveMotion,
        customAttrs: headingCustomAttrs,
      })
    }
  } else {
    // 普通非标题内容块：若自身未显式指定，自动继承最近标题行的属性
    const currentScope = headingStack.length > 0 ? headingStack[headingStack.length - 1] : undefined
    if (currentScope) {
      if (!effectiveSlot && currentScope.slot && currentScope.slot !== "header") {
        effectiveSlot = currentScope.slot
      }
      if (!effectiveClicks && currentScope.clicks && !inheritedContext?.parentContainerId) {
        effectiveClicks = currentScope.clicks
      }
      if (!effectiveMotion && currentScope.motion) {
        effectiveMotion = currentScope.motion
      }
      // 合并来自标题的扩展属性
      if (currentScope.customAttrs) {
        effectiveAttrs = {
          ...currentScope.customAttrs,
          ...effectiveAttrs,
        }
      }
    }
  }

  return {
    slot: effectiveSlot,
    clicks: effectiveClicks,
    motion: effectiveMotion,
    attrs: effectiveAttrs,
  }
}
