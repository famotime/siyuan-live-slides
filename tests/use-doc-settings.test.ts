import { describe, expect, it, vi, beforeEach } from "vitest"

vi.mock("@/main", () => ({
  applyGlobalDisplaySettingImmediate: vi.fn(),
  navigateDockToBlock: vi.fn(),
}))

import * as settingsModule from "../src/settings"
import { applyGlobalDisplaySettingImmediate } from "../src/main"
import { useDocSettings } from "../src/ui/components/useDocSettings"
import {
  resolveFormAiConfig,
  saveAiConfigPatch,
} from "../src/ui/settings/ai-config-actions"

/**
 * RF-038 领域级单测：文档检查器全局配置领域逻辑
 * （AI 配置写入收口 updateAiField、显示开关收口 toggleDisplaySetting、web serve 开关）。
 */
function makePlugin() {
  return {
    name: "siyuan-live-slides",
    currentDocId: "doc-p",
    getActiveDocumentId: vi.fn(() => "doc-a"),
    saveGlobalSettings: vi.fn(async () => ({})),
    compileCurrentDocument: vi.fn(async () => {}),
  }
}

describe("useDocSettings (文档检查器全局配置领域逻辑)", () => {
  let runtimeSpy: any

  beforeEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    runtimeSpy = vi.spyOn(settingsModule, "setRuntimeSettings")
  })

  it("updateAiField 收口字段写入：normalize + 持久化 + 本地 API 配置上报", async () => {
    const plugin = makePlugin()
    vi.stubGlobal("window", {
      siyuanApiSwitch: { updateLocalConfig: vi.fn() },
    })
    const { updateAiField, reportLocalAiConfig } = useDocSettings(plugin, () => "doc-1")

    await updateAiField("model", "glm-flash")

    const savedArg = plugin.saveGlobalSettings.mock.calls[0][0]
    expect(savedArg.aiConfig.model).toBe("glm-flash")
    expect(runtimeSpy).toHaveBeenCalled()
    // reportLocalAiConfig 随写入联动
    const localCfg = (window as any).siyuanApiSwitch.updateLocalConfig.mock.calls[0][1]
    expect(localCfg.model).toBe("glm-flash")
    expect(localCfg.provider).toBe("custom")
  })

  it("updateAiField 各字段（baseUrl / apiKey）均走同一收口", async () => {
    const plugin = makePlugin()
    const { updateAiField } = useDocSettings(plugin)

    await updateAiField("baseUrl", "https://api.example.com")
    await updateAiField("apiKey", "sk-x")

    expect(plugin.saveGlobalSettings).toHaveBeenCalledTimes(2)
    expect(plugin.saveGlobalSettings.mock.calls[0][0].aiConfig.baseUrl).toBe("https://api.example.com")
    expect(plugin.saveGlobalSettings.mock.calls[1][0].aiConfig.apiKey).toBe("sk-x")
  })

  it("toggleDisplaySetting 收口显示开关：运行时 + 立即生效 + 持久化 + 显式重编", async () => {
    const plugin = makePlugin()
    const { toggleDisplaySetting } = useDocSettings(plugin, () => "doc-1")

    await toggleDisplaySetting("normalizeHeadingSizes", true)
    await toggleDisplaySetting("showOrderedListMarkers", false)

    expect(applyGlobalDisplaySettingImmediate).toHaveBeenCalledWith({ normalizeHeadingSizes: true })
    expect(applyGlobalDisplaySettingImmediate).toHaveBeenCalledWith({ showOrderedListMarkers: false })
    expect(plugin.saveGlobalSettings).toHaveBeenCalledWith({ normalizeHeadingSizes: true })
    expect(plugin.saveGlobalSettings).toHaveBeenCalledWith({ showOrderedListMarkers: false })
    expect(plugin.compileCurrentDocument).toHaveBeenCalledWith("doc-1", { reason: "explicit" })
    expect(plugin.compileCurrentDocument).toHaveBeenCalledTimes(2)
  })

  it("toggleDisplaySetting 无目标文档时不触发重编", async () => {
    const plugin = makePlugin()
    plugin.currentDocId = ""
    plugin.getActiveDocumentId = vi.fn(() => "")
    const { toggleDisplaySetting } = useDocSettings(plugin, () => undefined)

    await toggleDisplaySetting("showUnorderedListMarkers", true)

    expect(plugin.compileCurrentDocument).not.toHaveBeenCalled()
  })

  it("toggleDisplaySetting 文档 id 回退链：resolver → plugin.currentDocId → getActiveDocumentId", async () => {
    const plugin = makePlugin()
    plugin.currentDocId = ""
    const { toggleDisplaySetting } = useDocSettings(plugin, () => undefined)

    await toggleDisplaySetting("showUnorderedListMarkers", true)
    expect(plugin.compileCurrentDocument).toHaveBeenCalledWith("doc-a", { reason: "explicit" })
  })

  it("toggleWebServe 仅持久化，不触发立即生效与重编", async () => {
    const plugin = makePlugin()
    const { toggleWebServe } = useDocSettings(plugin, () => "doc-1")

    await toggleWebServe(true)

    expect(runtimeSpy).toHaveBeenCalled()
    expect(plugin.saveGlobalSettings).toHaveBeenCalledWith({ enableWebServeJump: true })
    expect(applyGlobalDisplaySettingImmediate).not.toHaveBeenCalled()
    expect(plugin.compileCurrentDocument).not.toHaveBeenCalled()
  })

  it("updateWebServeUrl 输入态仅写运行时，提交态追加持久化", async () => {
    const plugin = makePlugin()
    const { updateWebServeUrl } = useDocSettings(plugin)

    updateWebServeUrl("http://127.0.0.1:6806", false)
    expect(plugin.saveGlobalSettings).not.toHaveBeenCalled()

    updateWebServeUrl("http://127.0.0.1:6806", true)
    expect(plugin.saveGlobalSettings).toHaveBeenCalledWith({ webServeUrl: "http://127.0.0.1:6806" })
  })

  it("reportLocalAiConfig 在无 siyuanApiSwitch 宿主时静默跳过", () => {
    const plugin = makePlugin()
    const { reportLocalAiConfig } = useDocSettings(plugin)

    expect(() => reportLocalAiConfig({ baseUrl: "", apiKey: "", model: "" })).not.toThrow()
    const pluginWithoutName = makePlugin()
    pluginWithoutName.name = ""
    const { reportLocalAiConfig: report2 } = useDocSettings(pluginWithoutName)
    vi.stubGlobal("window", { siyuanApiSwitch: { updateLocalConfig: vi.fn() } })
    expect(() => report2({ baseUrl: "", apiKey: "", model: "" })).not.toThrow()
    vi.unstubAllGlobals()
  })

  it("RF-045: updateAiField 与 saveAiConfigPatch 应支持 6 字段及数值字段规范化与上报", async () => {
    const plugin = makePlugin()
    const updateLocalConfig = vi.fn()
    vi.stubGlobal("window", { siyuanApiSwitch: { updateLocalConfig } })
    const { updateAiField } = useDocSettings(plugin)

    await updateAiField("requestTimeoutSeconds", 45)
    await updateAiField("temperature", 1.2)
    await updateAiField("maxTokens", 2048)

    expect(plugin.saveGlobalSettings).toHaveBeenCalledTimes(3)
    const lastSaved = plugin.saveGlobalSettings.mock.calls[2][0].aiConfig
    expect(lastSaved.requestTimeoutSeconds).toBe(45)
    expect(lastSaved.temperature).toBe(1.2)
    expect(lastSaved.maxTokens).toBe(2048)
    expect(updateLocalConfig).toHaveBeenLastCalledWith(
      "siyuan-live-slides",
      expect.objectContaining({
        requestTimeoutSeconds: 45,
        temperature: 1.2,
        maxTokens: 2048,
      }),
    )

    const patched = await saveAiConfigPatch(plugin, { requestTimeoutSeconds: -1, temperature: 99, maxTokens: 0 })
    expect(patched.requestTimeoutSeconds).toBe(settingsModule.DEFAULT_AI_CONFIG.requestTimeoutSeconds)
    expect(patched.temperature).toBe(settingsModule.DEFAULT_AI_CONFIG.temperature)
    expect(patched.maxTokens).toBe(settingsModule.DEFAULT_AI_CONFIG.maxTokens)
  })

  it("RF-045: resolveFormAiConfig 应优先受管字段、缺省回退本地（含部分填写的本地配置）", () => {
    const partialLocal = {
      ...settingsModule.DEFAULT_AI_CONFIG,
      baseUrl: "https://partial.local/v1",
      apiKey: "",
      model: "gpt-4o-mini",
      requestTimeoutSeconds: 30,
    }
    const localForm = resolveFormAiConfig(null, partialLocal)
    expect(localForm.baseUrl).toBe("https://partial.local/v1")
    expect(localForm.apiKey).toBe("")
    expect(localForm.model).toBe("gpt-4o-mini")
    expect(localForm.requestTimeoutSeconds).toBe(30)

    const managedForm = resolveFormAiConfig(
      {
        profileId: "p1",
        profileName: "Managed",
        provider: "openai",
        baseUrl: "https://managed.api/v1",
        apiKey: "sk-m",
        model: "gpt-4o",
      },
      partialLocal,
    )
    expect(managedForm.baseUrl).toBe("https://managed.api/v1")
    expect(managedForm.requestTimeoutSeconds).toBe(30)
    expect(managedForm.maxTokens).toBe(settingsModule.DEFAULT_AI_CONFIG.maxTokens)
  })
})
