import { describe, expect, it, vi, beforeEach } from "vitest"
import * as apiModule from "../src/api"
import * as siyuanModule from "siyuan"
import * as settingsModule from "../src/settings"
import * as aiServiceModule from "../src/ai/ai-service"
import * as notesGeneratorModule from "../src/ai/notes-generator"
import * as imageExporterModule from "../src/export/image-exporter"
import * as selectionMirrorModule from "../src/sync/selection-mirror"
import { globalDocumentCompiler } from "../src/compiler/document-compiler"
import { resolveCurrentDocId } from "../src/plugin/command-actions/doc-id"
import { executeAiNotesCommand } from "../src/plugin/command-actions/ai-notes"
import { executeExportImagesCommand } from "../src/plugin/command-actions/export-images"
import type { ISlidesPluginHost } from "../src/plugin/command-registry"

/**
 * RF-035 领域级单测：命令层当前文档 id 兜底解析、AI 提词动作与图片导出动作
 * （自 command-registry execute 内联体抽离后的编排行为验证）。
 */
function makePlugin(overrides: Partial<ISlidesPluginHost> = {}): ISlidesPluginHost {
  return {
    currentDocId: "",
    latestCompiledDoc: null,
    compileCurrentDocument: vi.fn(async () => {}),
    app: { app: 1 } as any,
    ...overrides,
  } as any
}

describe("resolveCurrentDocId (命令层文档 id 兜底解析)", () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it("优先使用插件缓存的 currentDocId 且不触发 DOM 探测", () => {
    const plugin = makePlugin({ currentDocId: "doc-cached" })
    const querySpy = vi.fn()
    vi.stubGlobal("document", { querySelector: querySpy })

    expect(resolveCurrentDocId(plugin)).toBe("doc-cached")
    expect(querySpy).not.toHaveBeenCalled()
  })

  it("缓存缺失时从编辑器 DOM 探测并回写插件", () => {
    const plugin = makePlugin({ currentDocId: "" })
    vi.stubGlobal("document", {
      querySelector: vi.fn().mockReturnValue({
        getAttribute: (k: string) => (k === "data-doc-id" ? "doc-from-dom" : null),
      }),
    })

    expect(resolveCurrentDocId(plugin)).toBe("doc-from-dom")
    expect(plugin.currentDocId).toBe("doc-from-dom")
  })

  it("完全无文档时回写空串并返回空", () => {
    const plugin = makePlugin({ currentDocId: "" })
    vi.stubGlobal("document", { querySelector: vi.fn().mockReturnValue(null) })

    expect(resolveCurrentDocId(plugin)).toBe("")
    expect(plugin.currentDocId).toBe("")
  })
})

describe("executeAiNotesCommand (AI 提词命令动作)", () => {
  let showMsgSpy: any

  beforeEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    showMsgSpy = vi.spyOn(siyuanModule, "showMessage").mockImplementation(() => {})
    vi.spyOn(apiModule, "setBlockAttrs").mockResolvedValue({} as any)
    vi.spyOn(globalDocumentCompiler, "setBlockAttrOverride").mockImplementation(() => {})
    vi.spyOn(selectionMirrorModule, "mirrorBlockSelection").mockReturnValue(true)
  })

  it("无当前文档时提示并跳过 AI 调用", async () => {
    vi.stubGlobal("document", { querySelector: vi.fn().mockReturnValue(null) })
    const childSpy = vi.spyOn(apiModule, "getChildBlocks").mockResolvedValue([])

    await executeAiNotesCommand(makePlugin())

    expect(showMsgSpy).toHaveBeenCalledWith("请先打开一篇思源笔记文档")
    expect(childSpy).not.toHaveBeenCalled()
  })

  it("未配置 AI 提词服务时提示且不拉取块", async () => {
    vi.spyOn(settingsModule, "getEffectiveAiConfig").mockReturnValue(null as any)
    const childSpy = vi.spyOn(apiModule, "getChildBlocks").mockResolvedValue([])

    await executeAiNotesCommand(makePlugin({ currentDocId: "doc-1" }))

    expect(showMsgSpy).toHaveBeenCalledWith(
      expect.stringContaining("未配置 AI 提词服务"),
      6000,
      "error",
    )
    expect(childSpy).not.toHaveBeenCalled()
  })

  it("AI 返回空内容时提示且不插入", async () => {
    vi.spyOn(settingsModule, "getEffectiveAiConfig").mockReturnValue({ apiKey: "k" } as any)
    vi.spyOn(apiModule, "getChildBlocks").mockResolvedValue([])
    const generateSpy = vi.spyOn(notesGeneratorModule, "generateSpeakerNotesWithAI").mockResolvedValue("" as any)
    const appendSpy = vi.spyOn(apiModule, "appendBlock").mockResolvedValue([] as any)

    await executeAiNotesCommand(makePlugin({ currentDocId: "doc-1" }))

    expect(generateSpy).toHaveBeenCalledTimes(1)
    expect(showMsgSpy).toHaveBeenCalledWith("AI 未返回可用的提词内容", 5000, "error")
    expect(appendSpy).not.toHaveBeenCalled()
  })

  it("正常路径：以讲稿 callout 模板追加正文并标记属性后重编文档", async () => {
    vi.spyOn(settingsModule, "getEffectiveAiConfig").mockReturnValue({ apiKey: "k" } as any)
    vi.spyOn(apiModule, "getChildBlocks").mockResolvedValue([{ id: "b1", type: "p", content: "标题", markdown: "标题" }])
    vi.spyOn(aiServiceModule, "requestAiChat").mockResolvedValue({ content: "口播词" } as any)
    vi.spyOn(notesGeneratorModule, "generateSpeakerNotesWithAI").mockResolvedValue("口播词" as any)
    const appendSpy = vi.spyOn(apiModule, "appendBlock").mockResolvedValue([
      { doOperations: [{ id: "note-1" }] },
    ] as any)
    const setAttrsSpy = vi.spyOn(apiModule, "setBlockAttrs").mockResolvedValue({} as any)
    const plugin = makePlugin({ currentDocId: "doc-1" })

    await executeAiNotesCommand(plugin)

    const [method, payload, docId] = appendSpy.mock.calls[0]
    expect(method).toBe("markdown")
    expect(payload).toContain("> [!NOTE] 💡 演讲备注")
    expect(payload).toContain("> 口播词")
    expect(payload).toContain('{: custom-slides-note="true"}')
    expect(docId).toBe("doc-1")
    expect(setAttrsSpy).toHaveBeenCalledWith("note-1", { "custom-slides-note": "true" })
    expect(plugin.compileCurrentDocument).toHaveBeenCalledWith("doc-1")
  })
})

describe("executeExportImagesCommand (图片导出命令动作)", () => {
  let showMsgSpy: any

  beforeEach(() => {
    vi.restoreAllMocks()
    showMsgSpy = vi.spyOn(siyuanModule, "showMessage").mockImplementation(() => {})
    vi.spyOn(imageExporterModule, "resolveDocumentTitle").mockResolvedValue("测试文档" as any)
  })

  it("无已编译文档时先编译，编译后仍无文档则提示且不导出", async () => {
    const exportSpy = vi.spyOn(imageExporterModule, "runHeadlessImageExport").mockResolvedValue({
      success: true,
      total: 3,
    } as any)
    const plugin = makePlugin({ latestCompiledDoc: null })

    await executeExportImagesCommand(plugin)

    expect(plugin.compileCurrentDocument).toHaveBeenCalledTimes(1)
    expect(showMsgSpy).toHaveBeenCalledWith("请先打开并放映一篇思源笔记文档")
    expect(exportSpy).not.toHaveBeenCalled()
  })

  it("已编译文档直接导出并汇报成功数量", async () => {
    const exportSpy = vi.spyOn(imageExporterModule, "runHeadlessImageExport").mockResolvedValue({
      success: true,
      total: 3,
    } as any)
    const plugin = makePlugin({ latestCompiledDoc: { slides: [{}] } as any })

    await executeExportImagesCommand(plugin)

    expect(plugin.compileCurrentDocument).not.toHaveBeenCalled()
    expect(exportSpy).toHaveBeenCalledTimes(1)
    expect(showMsgSpy).toHaveBeenCalledWith(expect.stringContaining("成功导出 3 张"), 4000)
  })

  it("全页隐藏时提示无可导出页面且不启动导出", async () => {
    const exportSpy = vi.spyOn(imageExporterModule, "runHeadlessImageExport").mockResolvedValue({} as any)
    const plugin = makePlugin({
      latestCompiledDoc: {
        slides: [
          { frontmatter: { hide: true }, blocks: [] },
        ],
      } as any,
    })

    await executeExportImagesCommand(plugin)

    expect(showMsgSpy).toHaveBeenCalledWith(expect.stringContaining("均已隐藏"))
    expect(exportSpy).not.toHaveBeenCalled()
  })

  it("导出中重入被守卫拦截，完成后守卫释放", async () => {
    let resolveExport: (v: any) => void = () => {}
    const exportSpy = vi.spyOn(imageExporterModule, "runHeadlessImageExport").mockImplementation(
      () => new Promise((resolve) => { resolveExport = resolve }) as any,
    )
    const plugin = makePlugin({ latestCompiledDoc: { slides: [{}] } as any })

    const first = executeExportImagesCommand(plugin)
    const second = executeExportImagesCommand(plugin)

    expect(showMsgSpy).toHaveBeenCalledWith("正在导出图片中，请稍候...", 2000)
    // 等待首次调用进入 runHeadlessImageExport 挂起区后再放行
    await vi.waitFor(() => expect(exportSpy).toHaveBeenCalledTimes(1))
    resolveExport({ success: true, total: 1 })
    await Promise.all([first, second])

    // 守卫释放后可再次发起
    vi.spyOn(imageExporterModule, "runHeadlessImageExport").mockResolvedValue({ success: true, total: 1 } as any)
    await executeExportImagesCommand(plugin)
    expect(showMsgSpy).toHaveBeenCalledWith(expect.stringContaining("成功导出 1 张"), 4000)
  })
})
