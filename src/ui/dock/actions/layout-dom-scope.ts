/**
 * 版式操作的页面作用域 DOM 搜索助手（自 layout-actions 抽离，RF-036）
 *
 * 收口三处逐字重复的页面作用域枚举/父列表项级联查找逻辑：
 * resetSuperBlockWidth 与 applyCloverLayout 共用的「分页线之后/首页首个分页线之前」
 * 作用域枚举，以及 onImageRoleChange 与 onClearBlockAttrs 共用的父列表项查找。
 */

/** 页面作用域锚点推导所需的上下文片段 */
export interface ILayoutDomScopeCtx {
  currentPageDividerId: { value: string }
  activeBlockType: { value: string }
  activeBlockId: { value: string }
}

/** 判定元素是否为分页线（思源水平分隔线或 hr 样式块） */
function isDividerElement(el: Element): boolean {
  return el.getAttribute("data-type") === "NodeThematicBreak" || Boolean(el.classList?.contains("protyle-wysiwyg__block--hr"))
}

/** Node.DOCUMENT_POSITION_FOLLOWING (4)：比较节点位于参照节点之后（标准 DOM 常量，Node 环境无 Node 全局） */
const DOCUMENT_POSITION_FOLLOWING = 4

/**
 * 推导当前页面作用域锚点 id：优先分页线 id，
 * 活动块本身是分页线（hr / NodeThematicBreak）时取活动块 id；首页返回空串
 */
export function resolvePageScopeAnchorId(ctx: ILayoutDomScopeCtx): string {
  return ctx.currentPageDividerId.value || (ctx.activeBlockType.value === "hr" || ctx.activeBlockType.value === "NodeThematicBreak" ? ctx.activeBlockId.value : "")
}

/**
 * 收集当前页面作用域内的 DOM 元素：
 * - 有分页线锚点：收集分页线之后的全部兄弟元素，遇到下一条分页线即停；
 * - 无锚点（首页）：收集 wysiwyg 直接子元素中位于首个分页线之前的部分。
 */
export function collectPageScopeElements(divId: string): Element[] {
  if (typeof document === "undefined") return []
  const scopeElements: Element[] = []
  if (divId) {
    const divEl = document.querySelector(`.protyle-wysiwyg [data-node-id="${divId}"]`)
    if (divEl) {
      let sibling = divEl.nextElementSibling
      while (sibling) {
        if (isDividerElement(sibling)) {
          break
        }
        scopeElements.push(sibling)
        sibling = sibling.nextElementSibling
      }
    }
  } else {
    // 首页
    const firstDivider = document.querySelector('.protyle-wysiwyg [data-type="NodeThematicBreak"], .protyle-wysiwyg .protyle-wysiwyg__block--hr')
    const allWysiwygChildren = Array.from(document.querySelectorAll('.protyle-wysiwyg > [data-node-id]'))
    for (const el of allWysiwygChildren) {
      if (!firstDivider || (el.compareDocumentPosition(firstDivider) & DOCUMENT_POSITION_FOLLOWING)) {
        scopeElements.push(el)
      } else {
        break
      }
    }
  }
  return scopeElements
}

/** 在页面作用域内按文档序查找首个超级块（元素自身或其子树） */
export function findFirstSuperBlockInScope(elements: Element[]): Element | null {
  for (const el of elements) {
    if (el.getAttribute("data-type") === "NodeSuperBlock") {
      return el
    }
    const found = el.querySelector('[data-type="NodeSuperBlock"]')
    if (found) {
      return found
    }
  }
  return null
}

/**
 * 向上查找列表项父块的 id（块位于列表项内时的级联目标）
 * 自身即列表项、无父列表项或非 DOM 环境均返回 null
 */
export function findParentListItemId(targetId: string): string | null {
  if (typeof document === "undefined") return null
  const activeEl = document.querySelector(`.protyle-wysiwyg [data-node-id="${targetId}"]`) as HTMLElement | null
  const parentLi = activeEl?.closest('[data-type="NodeListItem"]') as HTMLElement | null
  const parentLiId = parentLi?.getAttribute("data-node-id")
  if (parentLiId && parentLiId !== targetId) {
    return parentLiId
  }
  return null
}
