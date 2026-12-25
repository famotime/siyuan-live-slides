import type {
  IHostToSlidesMessage,
  ISlidesToHostMessage,
  THostToSlidesAction,
} from "../types/ipc-messages"
import type { ISlidesPluginConfig, ISlidesVirtualPage } from "../types/slides-protocol"
import { isFeatureEnabled } from "../feature-flags/feature-flags"
import { detectSiYuanThemeMode } from "../utils/color-utils"
import { detectSiYuanCodeBlockMeta } from "../utils/siyuan-code-highlight"
import { globalSettingsState } from "../settings"
import { hasNodeRemoteHttp, RemoteProxyClient } from "./remote-proxy"
import { EmbeddedRemoteServer } from "./embedded-remote-server"

export type TSlideChangedHandler = (
  currentPage: number,
  totalPages: number,
  currentBlockId: string,
  currentStep?: number,
  maxStep?: number,
) => void
export type TBlockClickedHandler = (clickedBlockId: string, currentPage: number) => void
export type TOpenInEditorHandler = (blockId: string, currentPage: number) => void
export type TClientReadyHandler = () => void
export type TOpenPresenterHandler = () => void
export type TCaptureProgressHandler = (progress: { current: number; total: number; pageIndex: number }) => void
export type TCapturePageDoneHandler = (result: { pageIndex: number; dataUrl: string; total: number; mode?: "current" | "all" }) => void
export type TCaptureCompleteHandler = (result: { total: number }) => void
export type TCaptureErrorHandler = (error: string) => void

export interface IOpenPeekDrawerDetail {
  peekType: "siyuan" | "web"
  target: string
  title?: string
}

export type TOpenPeekDrawerHandler = (detail: IOpenPeekDrawerDetail) => void

export interface IToggleEditDrawerDetail {
  currentPage?: number
  blockId?: string
}

export type TToggleEditDrawerHandler = (detail: IToggleEditDrawerDetail) => void

export class WebSandboxBridge {
  private iframe: HTMLIFrameElement | null = null
  private isReady = false
  private pendingMessages: IHostToSlidesMessage[] = []

  private slideChangedHandlers: TSlideChangedHandler[] = []
  private blockClickedHandlers: TBlockClickedHandler[] = []
  private openInEditorHandlers: TOpenInEditorHandler[] = []
  private clientReadyHandlers: TClientReadyHandler[] = []
  private openPeekDrawerHandlers: TOpenPeekDrawerHandler[] = []
  private toggleEditDrawerHandlers: TToggleEditDrawerHandler[] = []
  private toggleFullscreenHandlers: (() => void)[] = []
  private openPresenterHandlers: TOpenPresenterHandler[] = []
  private captureProgressHandlers: TCaptureProgressHandler[] = []
  private capturePageDoneHandlers: TCapturePageDoneHandler[] = []
  private captureCompleteHandlers: TCaptureCompleteHandler[] = []
  private captureErrorHandlers: TCaptureErrorHandler[] = []
  private remoteProxy: RemoteProxyClient | null = null
  private embeddedServer: EmbeddedRemoteServer | null = null

  constructor() {
    this.handleWindowMessage = this.handleWindowMessage.bind(this)
  }

  private getOrCreateRemoteProxy(): RemoteProxyClient {
    if (!this.remoteProxy) {
      this.remoteProxy = new RemoteProxyClient((ev) => {
        this.postMessage("REMOTE_EVENT", { remoteEvent: ev })
      })
    }
    return this.remoteProxy
  }

  public async startAndConnectEmbeddedRemote(): Promise<void> {
    if (!this.embeddedServer) {
      this.embeddedServer = new EmbeddedRemoteServer()
    }
    try {
      const info = await this.embeddedServer.start(58970)
      this.postMessage("REMOTE_EVENT", {
        remoteEvent: {
          type: "embedded_started",
          embeddedInfo: {
            lanAddr: info.lanAddr,
            code: info.code,
            remoteUrl: info.remoteUrl,
            qrDataUri: info.qrDataUri,
          },
        },
      })
      this.getOrCreateRemoteProxy().connect({
        baseUrl: info.loopbackBaseUrl,
        code: info.code,
        qrUrl: info.remoteUrl,
      })
    } catch (err: any) {
      this.postMessage("REMOTE_EVENT", {
        remoteEvent: {
          type: "error",
          message: err?.message || "启动内置遥控服务失败",
        },
      })
    }
  }

  public stopEmbeddedRemoteServer(): void {
    this.remoteProxy?.disconnect(false)
    this.embeddedServer?.stop()
    this.postMessage("REMOTE_EVENT", {
      remoteEvent: { type: "embedded_stopped" },
    })
  }

  /**
   * 绑定 iframe 元素并开启事件监听
   */
  public attach(iframe: HTMLIFrameElement): void {
    this.detach()
    this.iframe = iframe
    this.isReady = false
    if (typeof window !== "undefined") {
      window.addEventListener("message", this.handleWindowMessage)
    }
  }

  /**
   * 解绑与清理
   *
   * 注意：pendingMessages 保留不清空——预览页签关闭期间经 main.ts 入队的
   * UPDATE_SLIDES 正是"沙箱桥接器自动缓存当前文档数据"的载体，
   * 页签重新挂载 attach() + CLIENT_READY 后继续冲刷（P1-A：detach 保留队列语义）
   */
  public detach(): void {
    if (typeof window !== "undefined") {
      window.removeEventListener("message", this.handleWindowMessage)
    }
    this.remoteProxy?.disconnect(false)
    this.iframe = null
    this.isReady = false
  }

  /**
   * 重置就绪状态（iframe 刷新或异常重载时调用）
   */
  public resetReady(): void {
    this.isReady = false
  }

  /**
   * 主动向沙箱发送探活心跳，唤醒处于就绪状态的 iframe 并触发即时握手回执
   */
  public ping(): void {
    if (this.iframe?.contentWindow) {
      try {
        this.iframe.contentWindow.postMessage({
          source: "siyuan-slides-host",
          action: "HOST_PING",
          timestamp: Date.now(),
        }, "*")
      } catch (e) {
        console.warn("[WebSandboxBridge] ping error:", e)
      }
    }
  }

  /**
   * 宿主向沙箱发送消息
   * FSM-6 优化：未就绪阶段采用 Last-Write-Wins (LWW) 对状态类消息就地覆盖合并，杜绝握手瞬间消息风暴与连续重绘
   */
  public postMessage(action: THostToSlidesAction, payload: IHostToSlidesMessage["payload"]): void {
    const message: IHostToSlidesMessage = {
      source: "siyuan-slides-host",
      action,
      payload,
    }

    if (!this.iframe?.contentWindow || !this.isReady) {
      if (
        action === "UPDATE_SLIDES"
        || action === "NAVIGATE_PAGE"
        || action === "CONFIG_UPDATE"
        || action === "SHOW_HIDDEN_PLACEHOLDER"
      ) {
        const existingIdx = this.pendingMessages.findIndex(m => m.action === action)
        if (existingIdx !== -1) {
          this.pendingMessages[existingIdx] = message
        } else {
          this.pendingMessages.push(message)
        }
      } else {
        if (this.pendingMessages.length >= 50) {
          this.pendingMessages.shift()
        }
        this.pendingMessages.push(message)
      }
      return
    }

    try {
      this.iframe.contentWindow.postMessage(message, "*")
    } catch (e) {
      console.warn("[WebSandboxBridge] postMessage error:", e)
    }
  }

  /**
   * 推送最新幻灯片集合与全局配置
   */
  public updateSlides(
    slides: ISlidesVirtualPage[],
    config?: ISlidesPluginConfig,
    customThemeCss?: string,
  ): void {
    const codeMeta = detectSiYuanCodeBlockMeta()
    const resolvedConfig = config
      ? {
          ...config,
          hostThemeMode: config.hostThemeMode || detectSiYuanThemeMode(),
          codeBlockThemeLight: config.codeBlockThemeLight || codeMeta.codeBlockThemeLight,
          codeBlockThemeDark: config.codeBlockThemeDark || codeMeta.codeBlockThemeDark,
          codeBlockFontFamily: config.codeBlockFontFamily || codeMeta.codeBlockFontFamily,
          protyleCdn: config.protyleCdn || codeMeta.protyleCdn,
          annotationEnabled: isFeatureEnabled("annotation"),
          remoteEnabled: isFeatureEnabled("remote"),
          remoteProxyEnabled: hasNodeRemoteHttp(),
          pauseBgMotionOnEdit: config.pauseBgMotionOnEdit ?? globalSettingsState.pauseBgMotionOnEdit,
        }
      : undefined
    this.postMessage("UPDATE_SLIDES", {
      slides,
      config: resolvedConfig,
      customThemeCss,
    })
  }

  /**
   * 增量推送全局演示配置（固定标题大小、列表标记显示等）
   */
  public updateConfig(config: Partial<ISlidesPluginConfig>): void {
    this.postMessage("CONFIG_UPDATE", {
      config: config as any,
    })
  }

  /**
   * 请求跳转至指定页码（可选指定页内步进 step）
   */
  public navigatePage(pageIndex: number, step?: number): void {
    const payload: IHostToSlidesMessage["payload"] = { pageIndex }
    if (typeof step === "number") {
      payload.step = step
    }
    this.postMessage("NAVIGATE_PAGE", payload)
  }

  /**
   * 请求高亮指定思源块
   */
  public highlightElement(targetBlockId: string): void {
    this.postMessage("HIGHLIGHT_ELEMENT", { targetBlockId })
  }

  /**
   * 在预览光标跟随命中隐藏页时展示占位提示（传 null 清除占位提示）
   */
  public showHiddenPlaceholder(hiddenPageInfo: { pageIndex: number; startBlockId?: string } | null): void {
    this.postMessage("SHOW_HIDDEN_PLACEHOLDER", { hiddenPageInfo })
  }

  /**
   * 请求下一步进或下一页 (v-click Step / Slide)
   */
  public nextStep(): void {
    this.postMessage("NEXT_STEP", {})
  }

  /**
   * 请求上一步进或上一页 (v-click Step / Slide)
   */
  public prevStep(): void {
    this.postMessage("PREV_STEP", {})
  }

  /**
   * 冻结或解冻幻灯片沙箱键盘翻页导航
   */
  public freezeKeyboardNav(frozen: boolean): void {
    this.postMessage("FREEZE_KEYBOARD_NAV", { frozen })
  }

  /**
   * 通知沙箱当前放映原位编辑模式开关状态
   */
  public notifyEditModeChanged(isEditing: boolean): void {
    this.postMessage("EDIT_MODE_CHANGED", { isEditing })
  }

  /**
   * 切换缩略图总览层显隐（o 键 / 工具栏按钮入口）
   */
  public toggleOverview(): void {
    this.postMessage("TOGGLE_OVERVIEW", {})
  }

  /**
   * 切换手机遥控配对浮层显隐（M 键 / 预览顶栏按钮入口）
   */
  public toggleRemoteOverlay(): void {
    this.postMessage("TOGGLE_REMOTE_OVERLAY", {})
  }

  /**
   * 启动图片导出（逐页或当前页）
   */
  public startImageExport(options: { mode: "current" | "all"; scale?: number; format?: "png" | "jpeg" }): void {
    this.postMessage("START_IMAGE_EXPORT", { captureOptions: options })
  }

  /**
   * 取消进行中的图片导出
   */
  public cancelImageExport(): void {
    this.postMessage("CANCEL_IMAGE_EXPORT", {})
  }

  private subscribeHandler<T>(list: T[], handler: T): () => void {
    list.push(handler)
    return () => {
      const idx = list.indexOf(handler)
      if (idx !== -1) {
        list.splice(idx, 1)
      }
    }
  }

  public onCaptureProgress(handler: TCaptureProgressHandler): () => void {
    return this.subscribeHandler(this.captureProgressHandlers, handler)
  }

  public onCapturePageDone(handler: TCapturePageDoneHandler): () => void {
    return this.subscribeHandler(this.capturePageDoneHandlers, handler)
  }

  public onCaptureComplete(handler: TCaptureCompleteHandler): () => void {
    return this.subscribeHandler(this.captureCompleteHandlers, handler)
  }

  public onCaptureError(handler: TCaptureErrorHandler): () => void {
    return this.subscribeHandler(this.captureErrorHandlers, handler)
  }

  public onSlideChanged(handler: TSlideChangedHandler): () => void {
    return this.subscribeHandler(this.slideChangedHandlers, handler)
  }

  public onBlockClicked(handler: TBlockClickedHandler): () => void {
    return this.subscribeHandler(this.blockClickedHandlers, handler)
  }

  public onOpenInEditor(handler: TOpenInEditorHandler): () => void {
    return this.subscribeHandler(this.openInEditorHandlers, handler)
  }

  public onOpenPeekDrawer(handler: TOpenPeekDrawerHandler): () => void {
    return this.subscribeHandler(this.openPeekDrawerHandlers, handler)
  }

  public onToggleEditDrawer(handler: TToggleEditDrawerHandler): () => void {
    return this.subscribeHandler(this.toggleEditDrawerHandlers, handler)
  }

  public onRequestToggleFullscreen(handler: () => void): () => void {
    return this.subscribeHandler(this.toggleFullscreenHandlers, handler)
  }

  public onOpenPresenter(handler: TOpenPresenterHandler): () => void {
    return this.subscribeHandler(this.openPresenterHandlers, handler)
  }

  public onClientReady(handler: TClientReadyHandler): () => void {
    return this.subscribeHandler(this.clientReadyHandlers, handler)
  }

  /**
   * 监听并处理沙箱返回的 postMessage 消息
   */
  private handleWindowMessage(event: MessageEvent): void {
    const data = event.data as ISlidesToHostMessage
    if (!data || data.source !== "siyuan-slides-client") {
      return
    }

    // 若当前 Bridge 实例已绑定具体 iframe，且事件携带了非空的 source 引用，要求来源与当前 iframe 严格匹配
    // 杜绝前台预览沙箱与后台无头导出沙箱的 postMessage 交叉感染
    if (this.iframe?.contentWindow && event.source && event.source !== this.iframe.contentWindow) {
      return
    }

    switch (data.action) {
      case "CLIENT_READY":
        this.isReady = true
        // 冲刷积压的消息队列；冲刷途中 contentWindow 消失（页签卸载竞态）时
        // 保留剩余消息待下次握手，不得静默丢弃
        while (this.pendingMessages.length > 0) {
          if (!this.iframe?.contentWindow) {
            break
          }
          const msg = this.pendingMessages.shift()
          if (msg) {
            try {
              this.iframe.contentWindow.postMessage(msg, "*")
            } catch (e) {
              console.warn("[WebSandboxBridge] flush postMessage error:", e)
              // 投递失败回队首，等待下一次 CLIENT_READY 重试
              this.pendingMessages.unshift(msg)
              break
            }
          }
        }
        for (const handler of this.clientReadyHandlers) {
          handler()
        }
        break

      case "SLIDE_CHANGED":
        if (data.payload.currentPage !== undefined) {
          for (const handler of this.slideChangedHandlers) {
            if (data.payload.currentStep !== undefined || data.payload.maxStep !== undefined) {
              handler(
                data.payload.currentPage,
                data.payload.totalPages || 1,
                data.payload.currentBlockId || "",
                data.payload.currentStep,
                data.payload.maxStep,
              )
            } else {
              handler(
                data.payload.currentPage,
                data.payload.totalPages || 1,
                data.payload.currentBlockId || "",
              )
            }
          }
        }
        break

      case "BLOCK_CLICKED":
        if (data.payload.clickedBlockId) {
          for (const handler of this.blockClickedHandlers) {
            handler(data.payload.clickedBlockId, data.payload.currentPage || 1)
          }
        }
        break

      case "OPEN_IN_EDITOR":
        if (data.payload.blockId || data.payload.clickedBlockId) {
          const targetBlockId = data.payload.blockId || data.payload.clickedBlockId || ""
          for (const handler of this.openInEditorHandlers) {
            handler(targetBlockId, data.payload.currentPage || 1)
          }
        }
        break

      case "OPEN_PEEK_DRAWER":
        if (data.payload.peekType) {
          const target = data.payload.blockId || data.payload.url || ""
          const detail: IOpenPeekDrawerDetail = {
            peekType: data.payload.peekType,
            target,
            title: data.payload.title,
          }
          for (const handler of this.openPeekDrawerHandlers) {
            handler(detail)
          }
        }
        break

      case "TOGGLE_EDIT_DRAWER": {
        const detail: IToggleEditDrawerDetail = {
          currentPage: data.payload.currentPage,
          blockId: data.payload.blockId || data.payload.clickedBlockId || "",
        }
        for (const handler of this.toggleEditDrawerHandlers) {
          handler(detail)
        }
        break
      }

      case "REQUEST_TOGGLE_FULLSCREEN":
        for (const handler of this.toggleFullscreenHandlers) {
          handler()
        }
        break

      case "OPEN_PRESENTER":
        for (const handler of this.openPresenterHandlers) {
          handler()
        }
        break

      case "CAPTURE_PROGRESS":
        if (data.payload.captureProgress) {
          for (const handler of this.captureProgressHandlers) {
            handler(data.payload.captureProgress)
          }
        }
        break

      case "CAPTURE_PAGE_DONE":
        if (data.payload.captureResult) {
          for (const handler of this.capturePageDoneHandlers) {
            handler(data.payload.captureResult)
          }
        }
        break

      case "CAPTURE_COMPLETE":
        for (const handler of this.captureCompleteHandlers) {
          handler({ total: data.payload.totalPages || 0 })
        }
        break

      case "CAPTURE_ERROR":
        for (const handler of this.captureErrorHandlers) {
          handler(data.payload.captureError || "未知沙箱截图异常")
        }
        break

      case "REMOTE_CONNECT":
        if (data.payload.remoteConnect) {
          this.getOrCreateRemoteProxy().connect(data.payload.remoteConnect)
        }
        break

      case "REMOTE_DISCONNECT":
        this.remoteProxy?.disconnect(false)
        break

      case "REMOTE_STATE":
        if (data.payload.remoteState) {
          this.remoteProxy?.sendState(
            data.payload.remoteState.pageIndex,
            data.payload.remoteState.totalPages,
          )
        }
        break

      case "REMOTE_START_EMBEDDED":
        void this.startAndConnectEmbeddedRemote()
        break

      case "REMOTE_STOP_EMBEDDED":
        this.stopEmbeddedRemoteServer()
        break
    }
  }
}
