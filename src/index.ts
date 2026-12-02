import type {
  Protyle,
} from "siyuan"
import {
  getFrontend,
  Plugin as SyPlugin,
} from "siyuan"
import { getBlockAttrs } from "@/api"
import {
  globalSandboxBridge,
  mountInspectorDock,
  mountPresenterTab,
  mountPreviewTab,
  unmountInspectorDock,
  unmountPresenterTab,
  unmountPreviewTab,
  updateInspectorCurrentBlock,
} from "@/main"
import { registerPluginCommands } from "@/plugin/command-registry"
import type { ISlidesPluginHost } from "@/plugin/command-registry"
import { ApiSwitchBridge } from "@/plugin/api-switch-bridge"
import { CompileOrchestrator } from "@/plugin/compile-orchestrator"
import { PreviewWindowManager, TAB_TYPE, PRESENTER_TAB_TYPE } from "@/plugin/preview-window-manager"
import {
  buildPreviewTabTitle as buildTabTitle,
  fetchDocumentTitle as fetchDocTitle,
  updatePreviewTabHeader as updateTabHeader,
} from "@/plugin/preview-tab-title"
import { globalInspectorSyncCoordinator } from "@/sync/inspector-sync-coordinator"
import { globalCompileConsumerGate } from "@/sync/compile-consumer-gate"
import { InspectorSyncThrottle } from "@/sync/inspector-sync-cache"
import { handleEditorClick, handleSelectionChange, type ICursorLinkCtx } from "@/sync/cursor-link"
import type { ISlidesDocument } from "@/types/slides-protocol"
import { setI18nMessages } from "@/utils/i18n"
import "@/index.scss"

// 专属 SVG 幻灯片放映图标
const ICON_SLIDES_SVG = `<symbol id="iconSlides" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="0.833" stroke-linecap="round" stroke-linejoin="round">
  <g fill="none" stroke="currentColor" stroke-width="0.833" stroke-linecap="round" stroke-linejoin="round" style="fill: none !important; stroke: currentColor !important; stroke-width: 0.833 !important; stroke-linecap: round; stroke-linejoin: round;">
    <path d="M5 2.25 L11.75 2.25 C12.855 2.25 13.75 3.145 13.75 4.25 L13.75 11"/>
    <rect x="2.25" y="4.75" width="9" height="9" rx="2"/>
    <path d="M5.75 7.25 L7.75 9.25 L5.75 11.25"/>
  </g>
</symbol>`

import {
  DEFAULT_GLOBAL_SETTINGS,
  getRuntimeSettings,
  normalizeGlobalSettings,
  setRuntimeSettings,
  SETTINGS_STORAGE_NAME,
} from "./settings"
import type { ISlidesGlobalSettings } from "./settings"
import { createSlidesSettings } from "@/ui/settings/slides-settings"

const DOCK_TYPE = "slides-dock"
const STORAGE_NAME = SETTINGS_STORAGE_NAME

export default class SiYuanLiveSlidesPlugin extends SyPlugin implements ISlidesPluginHost {
  public isMobile = false
  public currentDocId = ""
  public previewTab: any = null
  public latestCompiledDoc: ISlidesDocument | null = null
  public setting: any = null
  private activeCursorBlockId = ""
  private cancelledCursorBlockId = ""
  /** P0 优化：编译编排（脏集合 + 消费者门闩 + 单飞代际 + 块索引反查）自 RF-037 起收敛于编排器 */
  private compileOrchestrator = new CompileOrchestrator(this)
  /** 光标联动节流：同一块的重复触发在时间窗内只同步一次 */
  private inspectorSyncThrottle = new InspectorSyncThrottle()
  private startupTimers: Array<ReturnType<typeof setTimeout>> = []
  private apiSwitchBridge: ApiSwitchBridge | null = null
  private previewWindowManager = new PreviewWindowManager(this)

  private onSwitchProtyleBound = this.onSwitchProtyle.bind(this)
  private onWsMainBound = this.onWsMain.bind(this)
  private onBlockClickedBound = this.onBlockClickedFromSlide.bind(this)
  private onEditorClickBound = this.onEditorClick.bind(this)
  private onSelectionChangeBound = this.onSelectionChange.bind(this)
  private onClickEditorContentBound = this.onClickEditorContent.bind(this)
  private onVisibilityChangeBound = this.onVisibilityChange.bind(this)
  private onRequestCompileBound = () => this.compileCurrentDocument()

  /** 光标联动上下文：状态仍由插件字段持有，联动管线委托 cursor-link（RF-037） */
  private cursorLinkCtx: ICursorLinkCtx = {
    getActiveCursorBlockId: () => this.activeCursorBlockId,
    setActiveCursorBlockId: (id) => { this.activeCursorBlockId = id },
    getCancelledCursorBlockId: () => this.cancelledCursorBlockId,
    setCancelledCursorBlockId: (id) => { this.cancelledCursorBlockId = id },
    getCurrentDocId: () => this.currentDocId,
    setCurrentDocId: (id) => { this.currentDocId = id },
    hasLatestCompiledDoc: () => Boolean(this.latestCompiledDoc),
    markCompileDirty: (docId) => this.markCompileDirty(docId),
    resolveDocIdFromElement: (el) => this.resolveDocIdFromElement(el),
    switchToDocGlobalInspector: (docId, titleText) => this.switchToDocGlobalInspector(docId, titleText),
    syncInspectorBlock: (blockEl, blockId, blockType) => this.syncInspectorBlock(blockEl, blockId, blockType),
    isLocatingLocked: (blockId) => globalInspectorSyncCoordinator.isLocatingLocked(blockId),
  }

  async onload() {
    const frontEnd = getFrontend()
    this.isMobile = frontEnd === "mobile" || frontEnd === "browser-mobile"

    // 0. 注册内核注入的 i18n 文案（命令面板等入口据此输出当前界面语言）
    setI18nMessages((this as unknown as { i18n?: Record<string, string> }).i18n)

    // 0.5 加载全局持久化配置
    await this.loadGlobalSettings()
    this.apiSwitchBridge = new ApiSwitchBridge({
      pluginName: this.name,
      displayName: this.displayName,
      getSetting: () => this.setting,
    })
    this.apiSwitchBridge.init()

    // 1. 注册图标
    this.addIcons(ICON_SLIDES_SVG)

    // 2. 注册顶栏快捷放映入口 (在文档下方分屏)
    this.addTopBar({
      id: "slides-topbar-play",
      icon: "iconSlides",
      title: "即现",
      position: "right",
      callback: () => {
        this.openBottomPreviewTab()
      },
    })

    // 3. 集中注册 12 项命令
    registerPluginCommands(this)

    // 4. 注册下方分屏预览页签
    // eslint-disable-next-line ts/no-this-alias -- addTab 回调内需同时访问外层插件实例与回调 this
    const self = this
    this.addTab({
      type: TAB_TYPE,
      init(custom) {
        const customObj = this || custom
        self.previewTab = (customObj as any)?.tab || null
        mountPreviewTab((customObj as any).element as HTMLElement, self)
        // 跨窗口恢复：页签被「移动到新窗口」后，新窗口内无编辑器、常规管线不会编译，
        // 依据页签序列化数据携带的 docId 主动编译，为大屏窗口自行喂数据；
        // 主窗口（存在活动编辑文档）仍走常规管线，避免重复编译
        const restoreDocId = (customObj as any)?.data?.docId
        if (restoreDocId && !self.getActiveDocumentId()) {
          void self.compileCurrentDocument(restoreDocId, { reason: "explicit" })
        }
        void self.updatePreviewTabHeader()
      },
      destroy() {
        if (self.previewTab === (this as any)?.tab) {
          self.previewTab = null
        }
        unmountPreviewTab((this as any).element as HTMLElement)
      },
    })

    // 4.5 注册演讲者控制台页签（纯 Vue 控制台，经 usePresenterSync BroadcastChannel 与预览沙箱双屏同步）
    this.addTab({
      type: PRESENTER_TAB_TYPE,
      init(custom) {
        const customObj = this || custom
        mountPresenterTab((customObj as any).element as HTMLElement, self)
      },
      destroy() {
        unmountPresenterTab((this as any).element as HTMLElement)
      },
    })

    // 5. 注册右侧 Dock 演示配置面板
    this.addDock({
      config: {
        position: "RightTop",
        size: { width: 320, height: 0 },
        icon: "iconSlides",
        title: "即现配置",
      },
      data: {},
      type: DOCK_TYPE,
      init() {
        mountInspectorDock(this.element as HTMLElement, self)
      },
      destroy() {
        unmountInspectorDock(this.element as HTMLElement)
      },
    })

    // 6. 监听思源内核与编辑器事件
    if (this.eventBus && typeof (this.eventBus as any).emit !== "function") {
      (this.eventBus as any).emit = (type: string, detail?: any) => {
        try {
          if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent(`siyuan-event-${type}`, { detail }))
          }
        } catch {}
      }
    }
    this.eventBus.on("switch-protyle", this.onSwitchProtyleBound)
    this.eventBus.on("ws-main", this.onWsMainBound)
    this.eventBus.on("slides:request-compile" as any, this.onRequestCompileBound)
    this.eventBus.on("slides:block-clicked" as any, this.onBlockClickedBound)
    this.eventBus.on("click-editorcontent" as any, this.onClickEditorContentBound)

    // 7. 监听编辑器选区变动与点击（双向光标联动中枢）
    if (typeof document !== "undefined") {
      document.addEventListener("click", this.onEditorClickBound, true)
      document.addEventListener("selectionchange", this.onSelectionChangeBound)
      // 宿主窗口重新可见时补跑期间积压的脏文档编译
      document.addEventListener("visibilitychange", this.onVisibilityChangeBound)
    }

    // 8. 插件启动/重启时自动检测当前主编辑区文档并即时编译
    if (typeof document !== "undefined") {
      const detectAndCompile = () => {
        const docId = this.getActiveDocumentId()
        if (docId) {
          if (docId !== this.currentDocId) {
            this.currentDocId = docId
            void this.updatePreviewTabHeader("", docId)
          }
          if (!this.latestCompiledDoc) {
            this.markCompileDirty(docId)
          }
        }
      }
      this.startupTimers.push(setTimeout(detectAndCompile, 300))
      this.startupTimers.push(setTimeout(detectAndCompile, 1000))
    }
  }

  async onDataChanged(_reason?: "sync" | "overwrite") {
    // 跨端同步或外部配置更新时重新载入全局配置
    await this.loadGlobalSettings()
    // 跨端同步或外部文件覆写时轻量重新编译，避免宿主触发全量重载（交由门闩与防抖决定是否真正编译）
    if (this.currentDocId) {
      this.markCompileDirty(this.currentDocId)
    }
  }

  async loadGlobalSettings(): Promise<ISlidesGlobalSettings> {
    try {
      const stored = await this.loadData(STORAGE_NAME)
      const normalized = normalizeGlobalSettings(stored)
      setRuntimeSettings(normalized)
      return normalized
    } catch {
      setRuntimeSettings(DEFAULT_GLOBAL_SETTINGS)
      return DEFAULT_GLOBAL_SETTINGS
    }
  }

  async saveGlobalSettings(nextSettings?: Partial<ISlidesGlobalSettings>): Promise<ISlidesGlobalSettings> {
    const current = getRuntimeSettings()
    const updated = setRuntimeSettings({
      ...current,
      ...(nextSettings || {}),
    })
    try {
      await this.saveData(STORAGE_NAME, updated)
    } catch (err) {
      console.error("保存即现全局配置失败", err)
    }
    const docId = this.currentDocId || this.getActiveDocumentId()
    if (docId) {
      this.markCompileDirty(docId)
    }
    return updated
  }

  private isOpeningSetting = false

  openSetting() {
    if (this.isOpeningSetting) return
    this.isOpeningSetting = true
    try {
      this.setting = createSlidesSettings(this)
      this.setting.open(this.name)
    } finally {
      setTimeout(() => {
        this.isOpeningSetting = false
      }, 500)
    }
  }

  onunload() {
    if (this.apiSwitchBridge) {
      this.apiSwitchBridge.destroy()
      this.apiSwitchBridge = null
    }
    // 启动探测定时器必须随插件卸载回收，防止穿越卸载重排脏编译
    for (const timer of this.startupTimers) {
      clearTimeout(timer)
    }
    this.startupTimers = []
    this.compileOrchestrator.reset()
    this.inspectorSyncThrottle.reset()
    globalCompileConsumerGate.clear()
    // 与 onload 逐一对称注销，杜绝匿名闭包泄漏使旧实例穿越卸载驱动编译
    this.eventBus.off("switch-protyle", this.onSwitchProtyleBound)
    this.eventBus.off("ws-main", this.onWsMainBound)
    this.eventBus.off("slides:request-compile" as any, this.onRequestCompileBound)
    this.eventBus.off("slides:block-clicked" as any, this.onBlockClickedBound)
    this.eventBus.off("click-editorcontent" as any, this.onClickEditorContentBound)
    if (typeof document !== "undefined") {
      document.removeEventListener("click", this.onEditorClickBound, true)
      document.removeEventListener("selectionchange", this.onSelectionChangeBound)
      document.removeEventListener("visibilitychange", this.onVisibilityChangeBound)
    }
    globalSandboxBridge.detach()
    globalSandboxBridge.stopEmbeddedRemoteServer?.()
  }

  /**
   * 宿主窗口可见性变化：重新可见时补跑期间积压的脏文档编译
   */
  private onVisibilityChange() {
    if (typeof document !== "undefined" && document.visibilityState === "visible") {
      this.flushDirtyCompile()
    }
  }

  /**
   * 在当前文档下方开启分屏演示预览
   */
  public async openBottomPreviewTab(): Promise<void> {
    return this.previewWindowManager.openBottomPreviewTab()
  }

  /**
   * 打开演讲者控制台页签（双屏演讲的提词端）
   */
  public async openPresenterTab(): Promise<void> {
    return this.previewWindowManager.openPresenterTab()
  }

  /**
   * 一键将大屏放映页签弹出为 16:9 独立窗口（1280×760）
   */
  public async openStandalonePreviewWindow(): Promise<void> {
    return this.previewWindowManager.openStandalonePreviewWindow()
  }

  /**
   * 文档切换钩子
   */
  private async onSwitchProtyle(event: CustomEvent<{ protyle: Protyle }>) {
    const protyle = event.detail?.protyle
    const docId = (protyle as any)?.block?.rootID
    const docTitle = (protyle as any)?.title?.editElement?.textContent?.trim() || ""
    if (docId && docId !== this.currentDocId) {
      this.cancelledCursorBlockId = ""
      this.currentDocId = docId
      this.activeCursorBlockId = docId
      const attrs = await getBlockAttrs(docId).catch(() => ({}))
      updateInspectorCurrentBlock({
        id: docId,
        rootId: docId,
        type: "doc",
        attrs,
      })
      this.markCompileDirty(docId)
      void this.updatePreviewTabHeader(docTitle, docId)
    }
  }

  /**
   * 监听思源原生 click-editorcontent 事件
   */
  private onClickEditorContent(event: CustomEvent<any>) {
    const detail = event?.detail
    if (!detail) return
    const rootId = detail.protyle?.block?.rootID
    if (rootId && (!this.currentDocId || this.currentDocId !== rootId)) {
      this.currentDocId = rootId
    }
    if (detail.event) {
      this.onEditorClick(detail.event)
    }
  }

  /**
   * 构造预览页签标题（委托 preview-tab-title 服务）
   */
  public buildPreviewTabTitle(docTitle?: string): string {
    return buildTabTitle(docTitle)
  }

  /**
   * 获取指定文档的标题内容（委托 preview-tab-title 服务）
   */
  public async fetchDocumentTitle(docId: string): Promise<string> {
    return fetchDocTitle(this, docId)
  }

  /**
   * 动态更新预览窗口思源 Tab 页签标题（委托 preview-tab-title 服务）
   */
  public async updatePreviewTabHeader(docTitle?: string, targetDocId?: string): Promise<void> {
    return updateTabHeader(this, docTitle, targetDocId)
  }

  public getActiveDocumentId(): string {
    return globalInspectorSyncCoordinator.getActiveDocumentId()
  }

  public resolveDocIdFromElement(el: HTMLElement): string {
    return globalInspectorSyncCoordinator.resolveDocIdFromElement(el, this.currentDocId)
  }

  public async switchToDocGlobalInspector(docId: string, titleText?: string): Promise<void> {
    if (!docId) return
    this.activeCursorBlockId = docId
    this.currentDocId = docId
    await globalInspectorSyncCoordinator.switchToDocGlobalInspector(docId, titleText)
  }

  /**
   * WebSocket 事务流监听（150ms 增量防抖 + 消费者门闩 + 单飞合并）
   *
   * P0 优化：内核会把所有推送（transactions / savedoc / progress / readystate ...）原样转发给插件，
   * 此前任何一条消息都会触发一次全量编译。这里只对携带内容变更的 transactions 事务做处理，
   * 其余高频非内容消息（尤其每次保存后的 savedoc）一律忽略。
   */
  private onWsMain(event: CustomEvent<any>) {
    const data = event.detail
    if (!data) return
    if (data.cmd !== "transactions") return

    globalInspectorSyncCoordinator.patchThematicBreakTransactions(data)
    this.markCompileDirty(this.resolveAffectedDocId(data))
  }

  /** ws 事务归属反查委托（块索引维护在编排器内） */
  private resolveAffectedDocId(data: any): string {
    return this.compileOrchestrator.resolveAffectedDocId(data)
  }

  /**
   * 登记脏文档并排程一次自动编译（委托编译编排器）
   */
  private markCompileDirty(docId?: string) {
    this.compileOrchestrator.markCompileDirty(docId)
  }

  /**
   * 消费者重新可见（预览页签/Dock 挂载、窗口恢复可见）时立即补跑积压编译
   */
  public flushDirtyCompile() {
    this.compileOrchestrator.flushDirtyCompile()
  }

  /**
   * 幻灯片点击回传，反向平滑定位到思源块并同步配置面板
   */
  public handleBlockClickedFromSlide(blockId: string, page?: number): boolean {
    if (!blockId) {
      this.cancelledCursorBlockId = this.activeCursorBlockId
      this.activeCursorBlockId = ""
    } else {
      this.cancelledCursorBlockId = ""
      this.activeCursorBlockId = blockId
    }
    return globalInspectorSyncCoordinator.handleBlockClickedFromSlide(
      blockId,
      this.app,
      this.currentDocId,
      this.latestCompiledDoc,
      page,
    )
  }

  private onBlockClickedFromSlide(eventData: any) {
    const data = eventData?.detail || eventData
    if (!data?.blockId) return
    this.handleBlockClickedFromSlide(data.blockId, data.page)
  }

  /**
   * 监听编辑器点击事件（点击任意块联动光标并更新右侧演示配置面板，管线委托 cursor-link）
   */
  private onEditorClick(e: MouseEvent) {
    void handleEditorClick(this.cursorLinkCtx, e)
  }

  /**
   * 监听选区变化（键盘上下左右移动光标时联动幻灯片与配置面板，管线委托 cursor-link）
   */
  private onSelectionChange() {
    void handleSelectionChange(this.cursorLinkCtx)
  }

  private async syncInspectorBlock(blockEl: HTMLElement, blockId: string, blockType: string) {
    // P1 优化：同一块在短时间窗内的重复联动（敲字时 selectionchange 逐字符触发）只处理一次，
    // 避免每字符都走一轮属性解析与 DOM 同步
    if (this.inspectorSyncThrottle.shouldSkip(blockId)) {
      return
    }
    await globalInspectorSyncCoordinator.syncInspectorBlock(
      blockEl,
      blockId,
      blockType,
      this.currentDocId,
      this.latestCompiledDoc,
    )
  }

  /**
   * 编译指定文档为即现模型，推送给 Dock 与预览页签（管线委托编译编排器）
   *
   * @param targetDocId 目标文档 id，缺省取当前文档
   * @param options.reason "auto" 表示由编辑器事件驱动，需要经过消费者门闩与单飞合并；
   *                       "explicit"（默认）表示用户显式发起（命令、刷新按钮、设置变更），不受门闩限制
   */
  public async compileCurrentDocument(
    targetDocId?: string,
    options?: { reason?: "auto" | "explicit" },
  ): Promise<void> {
    return this.compileOrchestrator.compileDocument(targetDocId, options)
  }

  public purgeStaleDomSlidesAttrs(doc: ISlidesDocument): void {
    globalInspectorSyncCoordinator.purgeStaleDomSlidesAttrs(doc)
  }
}
