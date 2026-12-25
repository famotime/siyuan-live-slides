/**
 * 沉浸式速览抽屉状态机领域逻辑（自 SlidesPreviewTab 抽离）
 *
 * 职责：统一管理速览抽屉双通道（思源块 Protyle / 内嵌网页 Webview）的
 * 打开状态迁移、思源工作区跳转设置分支、文档块/页内块判定与标题派生，
 * 以及关闭抽屉时的键盘冻结解除。
 * 外部探测与外跳能力以注入形式传入，便于脱离宿主环境单测。
 */

import { ref } from 'vue'
import type { WebSandboxBridge, IOpenPeekDrawerDetail, IToggleEditDrawerDetail } from '@/engine/web-sandbox-bridge'
import type { ISlidesDocument } from '@/types/slides-protocol'
import { resolveEditTarget } from './edit-target-resolver'

/** 速览抽屉状态机的宿主上下文与底层服务（注入以便单测） */
export interface IPeekDrawerOptions {
  sandboxBridge: Pick<WebSandboxBridge, 'freezeKeyboardNav'> & Partial<Pick<WebSandboxBridge, 'notifyEditModeChanged'>>
  getLatestDoc: () => ISlidesDocument | null
  getSettings: () => { enableWebServeJump: boolean; webServeUrl: string }
  buildWebUrl: (base: string, target: string, opts: { focus: boolean }) => string
  resolveUrl: (target: string) => { url: string; external: boolean }
  /** 目标 id 是否为思源文档块（SQL 探测，由宿主注入） */
  detectDocBlock: (targetId: string) => Promise<boolean>
  /** 工作区外地址外跳系统浏览器（electron shell 交由宿主实现） */
  openExternalUrl: (rawUrl: string) => void
}

export function usePeekDrawerState(options: IPeekDrawerOptions) {
  const { sandboxBridge, getLatestDoc, getSettings, buildWebUrl, resolveUrl, detectDocBlock, openExternalUrl } = options

  // 沉浸式速览 / 放映编辑抽屉状态
  const isDrawerOpen = ref(false)
  const isDrawerMaximized = ref(false)
  const drawerMode = ref<'peek' | 'edit'>('peek')
  const peekType = ref<'siyuan' | 'web'>('siyuan')
  const peekBlockId = ref('')
  const peekUrl = ref('')
  const drawerTitle = ref('')
  const hasOpenedWeb = ref(false)
  const peekInitialEditable = ref(false)
  const peekInitialFocusMode = ref<boolean | undefined>(undefined)

  /** 打开请求代际号：SQL 探测期间有更新请求发起时，先发起请求的陈旧完成不得覆写状态（P1-E2） */
  let openDrawerSeq = 0

  function openDrawer() {
    isDrawerOpen.value = true
    sandboxBridge.freezeKeyboardNav(true)
  }

  function closeDrawer() {
    const wasEdit = drawerMode.value === 'edit'
    isDrawerOpen.value = false
    isDrawerMaximized.value = false
    drawerMode.value = 'peek'
    peekInitialEditable.value = false
    peekInitialFocusMode.value = undefined
    sandboxBridge.freezeKeyboardNav(false)
    if (wasEdit) {
      sandboxBridge.notifyEditModeChanged?.(false)
    }
  }

  async function handleOpenPeekDrawer(detail: IOpenPeekDrawerDetail) {
    const mySeq = ++openDrawerSeq
    const wasEdit = drawerMode.value === 'edit'
    drawerMode.value = 'peek'
    peekInitialEditable.value = false
    peekInitialFocusMode.value = undefined
    if (wasEdit) {
      sandboxBridge.notifyEditModeChanged?.(false)
    }

    const settings = getSettings()
    if (detail.peekType === 'siyuan' && settings.enableWebServeJump) {
      // 检测目标是否为文档块（非文档块需要追加 &focus=1 参数）
      let isDoc = false
      const latestDoc = getLatestDoc()
      if (latestDoc && latestDoc.docId === detail.target) {
        isDoc = true
      } else if (latestDoc && latestDoc.slides && latestDoc.slides.some(s => s.blocks?.some(b => b.id === detail.target))) {
        isDoc = false
      } else {
        try {
          isDoc = await detectDocBlock(detail.target)
        } catch (err) {
          console.warn('[usePeekDrawerState] detect block type failed:', err)
        }
        // 探测期间有更新的打开请求发起：丢弃本次陈旧完成，杜绝先点链接的 SQL 晚返回覆写后点链接
        if (mySeq !== openDrawerSeq) {
          return
        }
      }

      peekType.value = 'web'
      hasOpenedWeb.value = true
      peekUrl.value = buildWebUrl(settings.webServeUrl, detail.target, {
        focus: !isDoc,
      })
      drawerTitle.value = detail.title || `${isDoc ? '思源文档' : '思源块'}: ${detail.target.slice(0, 8)}`
      openDrawer()
    } else {
      peekType.value = detail.peekType
      if (detail.peekType === 'siyuan') {
        peekBlockId.value = detail.target
        drawerTitle.value = detail.title || `块速览: ${detail.target.slice(0, 8)}`
      } else {
        // 本地 HTML 链接归一化：工作区内的文件交由内核 HTTP 伺服，工作区外的文件则外跳系统浏览器
        const resolution = resolveUrl(detail.target)
        if (resolution.external) {
          openExternalUrl(detail.target)
          return
        }
        hasOpenedWeb.value = true
        peekUrl.value = resolution.url
        drawerTitle.value = detail.title || resolution.url
      }
      openDrawer()
    }
  }

  /**
   * 切换放映原位编辑抽屉：
   * - 已在编辑态时关闭抽屉回到放映
   * - 未在编辑态时解析目标块并以原生 Protyle 可编辑分屏打开（绕过 enableWebServeJump）
   */
  function handleToggleEditDrawer(detail: IToggleEditDrawerDetail = {}) {
    if (isDrawerOpen.value && drawerMode.value === 'edit') {
      closeDrawer()
      return
    }
    const target = resolveEditTarget(getLatestDoc(), detail.currentPage || 1, detail.blockId)
    if (!target) {
      return
    }
    // 递增代际号，作废此前飞行中的速览 SQL 探测
    ++openDrawerSeq
    drawerMode.value = 'edit'
    isDrawerMaximized.value = false
    peekType.value = 'siyuan'
    peekInitialEditable.value = true
    peekInitialFocusMode.value = target.initialFocusMode
    peekBlockId.value = target.blockId
    drawerTitle.value = target.title
    openDrawer()
    sandboxBridge.notifyEditModeChanged?.(true)
  }

  /**
   * 分屏编辑态下点击左侧幻灯片其他块时，右侧 Protyle 跟随切换目标块
   */
  function syncEditBlock(blockId: string, currentPage?: number) {
    if (!isDrawerOpen.value || drawerMode.value !== 'edit' || !blockId) {
      return
    }
    const target = resolveEditTarget(getLatestDoc(), currentPage || 1, blockId)
    if (!target) {
      return
    }
    peekInitialEditable.value = true
    peekInitialFocusMode.value = target.initialFocusMode
    peekBlockId.value = target.blockId
    drawerTitle.value = target.title
  }

  return {
    isDrawerOpen,
    isDrawerMaximized,
    drawerMode,
    peekType,
    peekBlockId,
    peekUrl,
    drawerTitle,
    hasOpenedWeb,
    peekInitialEditable,
    peekInitialFocusMode,
    handleOpenPeekDrawer,
    handleToggleEditDrawer,
    syncEditBlock,
    closeDrawer,
  }
}
