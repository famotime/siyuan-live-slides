import { showMessage } from 'siyuan'
import { getRuntimeModule } from '@/engine/runtime-node'
import { fileUrlToPath } from '@/utils/peek-url'
import { mirrorBlockSelection, clearBlockSelectionHighlight } from '@/sync/selection-mirror'
import { detectSiYuanThemeMode, observeSiYuanThemeMode } from '@/utils/color-utils'
import type {
  WebSandboxBridge,
  IOpenPeekDrawerDetail,
  IToggleEditDrawerDetail,
} from '@/engine/web-sandbox-bridge'
import type { ISlidesDocument } from '@/types/slides-protocol'

/**
 * 工作区之外的本地文件无法由思源内核 HTTP 伺服，交由系统默认浏览器打开
 */
export function openLocalFileExternally(rawUrl: string): void {
  const isFileUrl = /^file:/i.test(rawUrl)
  const isFilePath = isFileUrl || /^[a-zA-Z]:[\\/]/.test(rawUrl)
  const electron = getRuntimeModule('electron')

  if (isFilePath && typeof electron?.shell?.openPath === 'function') {
    electron.shell.openPath(isFileUrl ? fileUrlToPath(rawUrl) : rawUrl)
    showMessage('本地文件不在思源工作区内，已交由系统默认浏览器打开')
    return
  }

  if (typeof electron?.shell?.openExternal === 'function') {
    electron.shell.openExternal(rawUrl).catch(() => {
      if (typeof window !== 'undefined') {
        window.open(rawUrl, '_blank')
      }
    })
  } else if (typeof window !== 'undefined') {
    window.open(rawUrl, '_blank')
  }
  showMessage('该地址无法在速览抽屉内加载，已交由系统默认浏览器打开')
}

export interface IPreviewBridgeLifecycleOptions {
  sandboxBridge: WebSandboxBridge
  getIframe: () => HTMLIFrameElement | null
  getLatestDoc: () => ISlidesDocument | null
  plugin?: any
  currentPage: { value: number }
  totalPages: { value: number }
  isFullscreen: { value: boolean }
  cursorTracker: { setActiveBlockId: (id: string) => void; destroy: () => void }
  handleOpenPeekDrawer: (detail: IOpenPeekDrawerDetail) => Promise<void>
  handleToggleEditDrawer?: (detail: IToggleEditDrawerDetail) => void
  onEditBlockClicked?: (blockId: string, page: number) => void
  onToggleFullscreen: () => void
  onOpenPresenter: () => void
}

/**
 * 预览页签与沙箱桥接生命周期接线（RF-052）：
 * 统一挂载 iframe load 握手重置、7 类桥接事件订阅、全屏状态监听与主题模式观测，并返回全量清理函数。
 */
export function bindPreviewBridgeLifecycle(opts: IPreviewBridgeLifecycleOptions): () => void {
  const {
    sandboxBridge,
    getIframe,
    getLatestDoc,
    plugin,
    currentPage,
    totalPages,
    isFullscreen,
    cursorTracker,
    handleOpenPeekDrawer,
    handleToggleEditDrawer,
    onEditBlockClicked,
    onToggleFullscreen,
    onOpenPresenter,
  } = opts

  const unbinders: Array<() => void> = []

  const onSandboxIframeLoad = () => {
    sandboxBridge.resetReady()
    sandboxBridge.ping()
  }

  const onFullscreenChange = () => {
    if (typeof document !== 'undefined') {
      isFullscreen.value = !!document.fullscreenElement
      sandboxBridge.postMessage('FULLSCREEN_CHANGED', { isFullscreen: isFullscreen.value })
    }
  }

  const iframe = getIframe()
  if (iframe) {
    sandboxBridge.attach(iframe)
    iframe.addEventListener('load', onSandboxIframeLoad)
    sandboxBridge.ping()
  }

  unbinders.push(
    sandboxBridge.onSlideChanged((page, total) => {
      currentPage.value = page
      totalPages.value = total
    }),
    sandboxBridge.onClientReady(() => {
      const doc = getLatestDoc()
      if (doc) {
        sandboxBridge.updateSlides(
          doc.slides,
          { ...doc.config, hostThemeMode: detectSiYuanThemeMode() },
          doc.customThemeCss,
        )
      }
    }),
    sandboxBridge.onBlockClicked((blockId, page) => {
      currentPage.value = page
      cursorTracker.setActiveBlockId(blockId)
      if (blockId && onEditBlockClicked) {
        onEditBlockClicked(blockId, page)
      }
      if (!blockId) {
        clearBlockSelectionHighlight()
      }
      if (plugin && typeof plugin.handleBlockClickedFromSlide === 'function') {
        plugin.handleBlockClickedFromSlide(blockId, page)
      } else if (blockId) {
        mirrorBlockSelection(blockId, plugin?.app)
      }
    }),
    sandboxBridge.onOpenInEditor((blockId, page) => {
      currentPage.value = page
      cursorTracker.setActiveBlockId(blockId)
      mirrorBlockSelection(blockId, plugin?.app)
    }),
    sandboxBridge.onOpenPeekDrawer(async (detail) => {
      await handleOpenPeekDrawer(detail)
    }),
    sandboxBridge.onToggleEditDrawer((detail) => {
      handleToggleEditDrawer?.(detail)
    }),
    sandboxBridge.onRequestToggleFullscreen(() => {
      onToggleFullscreen()
    }),
    sandboxBridge.onOpenPresenter(() => {
      onOpenPresenter()
    }),
  )

  if (typeof document !== 'undefined') {
    document.addEventListener('fullscreenchange', onFullscreenChange)
  }

  unbinders.push(
    observeSiYuanThemeMode((mode) => {
      const doc = getLatestDoc()
      if (doc) {
        sandboxBridge.updateSlides(
          doc.slides,
          { ...doc.config, hostThemeMode: mode },
          doc.customThemeCss,
        )
      }
    }),
  )

  return () => {
    if (typeof document !== 'undefined') {
      document.removeEventListener('fullscreenchange', onFullscreenChange)
    }
    const mountedIframe = getIframe()
    if (mountedIframe) {
      mountedIframe.removeEventListener('load', onSandboxIframeLoad)
    }
    for (const unbind of unbinders) {
      unbind()
    }
    sandboxBridge.detach()
    cursorTracker.destroy()
  }
}
