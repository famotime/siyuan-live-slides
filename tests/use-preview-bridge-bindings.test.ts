import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WebSandboxBridge } from '../src/engine/web-sandbox-bridge'

describe('RF-052: usePreviewBridgeBindings 与 WebSandboxBridge 订阅收口', () => {
  let origDocument: any
  let origWindow: any

  beforeEach(() => {
    origDocument = (globalThis as any).document
    origWindow = (globalThis as any).window
  })

  afterEach(() => {
    ;(globalThis as any).document = origDocument
    ;(globalThis as any).window = origWindow
    vi.restoreAllMocks()
  })

  it('WebSandboxBridge 订阅器应支持多监听器注册、精准解绑与幂等清理', () => {
    const bridge = new WebSandboxBridge()
    const callsA: number[] = []
    const callsB: number[] = []

    const unbindA = bridge.onSlideChanged((p) => callsA.push(p))
    const unbindB = bridge.onSlideChanged((p) => callsB.push(p))

    // 直接触发内部消息处理验证分发与精准解绑
    ;(bridge as any).handleWindowMessage({
      data: {
        source: 'siyuan-slides-client',
        action: 'SLIDE_CHANGED',
        payload: { currentPage: 2, totalPages: 5 },
      },
    })
    expect(callsA).toEqual([2])
    expect(callsB).toEqual([2])

    unbindA()
    unbindA() // 二次解绑幂等无副作用
    ;(bridge as any).handleWindowMessage({
      data: {
        source: 'siyuan-slides-client',
        action: 'SLIDE_CHANGED',
        payload: { currentPage: 3, totalPages: 5 },
      },
    })
    expect(callsA).toEqual([2])
    expect(callsB).toEqual([2, 3])
    unbindB()
  })

  it('bindPreviewBridgeLifecycle 应完成桥接挂载、iframe load 重握手与卸载全量清理', async () => {
    const { bindPreviewBridgeLifecycle } = await import('../src/ui/tab/usePreviewBridgeBindings')

    const iframeListeners: Record<string, Function> = {}
    const docListeners: Record<string, Function> = {}
    ;(globalThis as any).document = {
      fullscreenElement: null,
      addEventListener: vi.fn((ev: string, fn: Function) => { docListeners[ev] = fn }),
      removeEventListener: vi.fn((ev: string) => { delete docListeners[ev] }),
      querySelector: vi.fn(() => null),
      querySelectorAll: vi.fn(() => []),
    }
    ;(globalThis as any).window = {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }

    const mockIframe: any = {
      contentWindow: { postMessage: vi.fn() },
      addEventListener: vi.fn((ev: string, fn: Function) => { iframeListeners[ev] = fn }),
      removeEventListener: vi.fn((ev: string) => { delete iframeListeners[ev] }),
    }

    const bridge = new WebSandboxBridge()
    const resetReadySpy = vi.spyOn(bridge, 'resetReady')
    const pingSpy = vi.spyOn(bridge, 'ping')
    const detachSpy = vi.spyOn(bridge, 'detach')
    const updateSlidesSpy = vi.spyOn(bridge, 'updateSlides')
    const postSpy = vi.spyOn(bridge, 'postMessage')

    const currentPage = { value: 1 }
    const totalPages = { value: 1 }
    const isFullscreen = { value: false }
    const latestDoc = {
      docId: 'doc-1',
      config: { theme: 'apple-basic', aspectRatio: '16/9', defaultTransition: 'none', colorSchema: 'auto' } as any,
      slides: [],
      fullMarkdown: '',
    }
    const cursorTracker = { setActiveBlockId: vi.fn(), destroy: vi.fn() }
    const onToggleFullscreen = vi.fn()
    const onOpenPresenter = vi.fn()
    const handleToggleEditDrawer = vi.fn()
    const onEditBlockClicked = vi.fn()

    const cleanup = bindPreviewBridgeLifecycle({
      sandboxBridge: bridge,
      getIframe: () => mockIframe,
      getLatestDoc: () => latestDoc,
      currentPage,
      totalPages,
      isFullscreen,
      cursorTracker,
      handleOpenPeekDrawer: vi.fn(async () => {}),
      handleToggleEditDrawer,
      onEditBlockClicked,
      onToggleFullscreen,
      onOpenPresenter,
    })

    expect(pingSpy).toHaveBeenCalledTimes(1)
    expect(typeof iframeListeners.load).toBe('function')

    // 模拟 iframe 重载
    iframeListeners.load()
    expect(resetReadySpy).toHaveBeenCalledTimes(1)
    expect(pingSpy).toHaveBeenCalledTimes(2)

    // 模拟沙箱就绪
    ;(bridge as any).handleWindowMessage({
      data: { source: 'siyuan-slides-client', action: 'CLIENT_READY', payload: {} },
    })
    expect(updateSlidesSpy).toHaveBeenCalledTimes(1)

    // 模拟沙箱触发原位编辑开关与点击切块
    ;(bridge as any).handleWindowMessage({
      data: {
        source: 'siyuan-slides-client',
        action: 'TOGGLE_EDIT_DRAWER',
        payload: { currentPage: 2, blockId: 'blk-2' },
      },
    })
    expect(handleToggleEditDrawer).toHaveBeenCalledWith({ currentPage: 2, blockId: 'blk-2' })

    ;(bridge as any).handleWindowMessage({
      data: {
        source: 'siyuan-slides-client',
        action: 'BLOCK_CLICKED',
        payload: { currentPage: 2, clickedBlockId: 'blk-3' },
      },
    })
    expect(onEditBlockClicked).toHaveBeenCalledWith('blk-3', 2)

    bridge.notifyEditModeChanged(true)
    expect(postSpy).toHaveBeenCalledWith('EDIT_MODE_CHANGED', { isEditing: true })

    // 模拟全屏变化事件
    ;(globalThis as any).document.fullscreenElement = mockIframe
    docListeners.fullscreenchange()
    expect(isFullscreen.value).toBe(true)
    expect(postSpy).toHaveBeenCalledWith('FULLSCREEN_CHANGED', { isFullscreen: true })

    // 卸载清理（attach 内部首次调用 1 次 + cleanup 调用 1 次 = 2 次）
    detachSpy.mockClear()
    cleanup()
    expect(detachSpy).toHaveBeenCalledTimes(1)
    expect(cursorTracker.destroy).toHaveBeenCalledTimes(1)
    expect(mockIframe.removeEventListener).toHaveBeenCalled()
  })

  it('openLocalFileExternally 应将本地路径交由 window.open 兜底或提示打开', async () => {
    const { openLocalFileExternally } = await import('../src/ui/tab/usePreviewBridgeBindings')
    const openSpy = vi.fn()
    ;(globalThis as any).window = { open: openSpy }

    openLocalFileExternally('https://example.com/demo')
    expect(openSpy).toHaveBeenCalledWith('https://example.com/demo', '_blank')
  })
})
