/**
 * 文档检查器全局配置领域逻辑（自 DocInspectorSection 脚本抽离，RF-038）
 *
 * 职责：AI 配置字段写入收口（normalize + 持久化 + siyuan-api-switch 本地上报）、
 * 显示开关收口（运行时 + 立即生效 + 持久化 + 显式重编）与 web serve 开关。
 * 设置弹窗（slides-settings.ts）维护同一配置通道的第二套 UI，后续可共享下沉本模块。
 */

import { globalSettingsState, normalizeAiConfig, setRuntimeSettings } from '@/settings'
import { applyGlobalDisplaySettingImmediate } from '@/main'

/** 显示开关 settings key 词表 */
export type TDocDisplaySettingKey =
  | 'normalizeHeadingSizes'
  | 'showUnorderedListMarkers'
  | 'showOrderedListMarkers'

/** AI 配置可收口写入的字段 */
export type TDocAiField = 'model' | 'baseUrl' | 'apiKey'

export function useDocSettings(plugin: any, resolveCurrentDocId?: () => string | undefined) {
  /**
   * siyuan-api-switch 接管通道存在时，同步上报本地 AI 配置（provider 固定 custom）
   */
  function reportLocalAiConfig(cfg: any) {
    if (typeof window !== 'undefined' && window.siyuanApiSwitch && plugin?.name) {
      window.siyuanApiSwitch.updateLocalConfig(plugin.name, {
        provider: 'custom',
        baseUrl: cfg.baseUrl,
        apiKey: cfg.apiKey,
        model: cfg.model,
        requestTimeoutSeconds: cfg.requestTimeoutSeconds,
        temperature: cfg.temperature,
        maxTokens: cfg.maxTokens,
      })
    }
  }

  /**
   * AI 单字段写入收口：基于当前全局配置合并 → normalize → 运行时 → 持久化 → 本地上报
   */
  async function updateAiField(field: TDocAiField, val: string) {
    const current = globalSettingsState.aiConfig
    const updated = normalizeAiConfig({ ...current, [field]: val })
    setRuntimeSettings({ aiConfig: updated })
    if (plugin && typeof plugin.saveGlobalSettings === 'function') {
      await plugin.saveGlobalSettings({ aiConfig: updated })
    }
    reportLocalAiConfig(updated)
  }

  /**
   * 显示开关收口：运行时生效 + 编辑区立即生效 + 持久化 + 显式重编当前文档
   * （与 web serve 开关不同：显示开关需要 immediate 应用与文档重编）
   */
  async function toggleDisplaySetting(key: TDocDisplaySettingKey, enabled: boolean) {
    setRuntimeSettings({ [key]: enabled } as any)
    applyGlobalDisplaySettingImmediate({ [key]: enabled } as any)
    if (plugin && typeof plugin.saveGlobalSettings === 'function') {
      await plugin.saveGlobalSettings({ [key]: enabled } as any)
    }
    const targetDocId = resolveCurrentDocId?.() || plugin?.currentDocId || plugin?.getActiveDocumentId?.()
    if (plugin && typeof plugin.compileCurrentDocument === 'function' && targetDocId) {
      plugin.compileCurrentDocument(targetDocId, { reason: 'explicit' })
    }
  }

  /** web serve 开关：仅运行时 + 持久化（无立即生效与重编） */
  function toggleWebServe(enabled: boolean) {
    setRuntimeSettings({ enableWebServeJump: enabled })
    if (plugin && typeof plugin.saveGlobalSettings === 'function') {
      plugin.saveGlobalSettings({ enableWebServeJump: enabled })
    }
  }

  /** web serve 地址：输入态仅写运行时（防抖语义），提交态追加持久化 */
  function updateWebServeUrl(val: string, persist: boolean) {
    setRuntimeSettings({ webServeUrl: val })
    if (persist && plugin && typeof plugin.saveGlobalSettings === 'function') {
      plugin.saveGlobalSettings({ webServeUrl: val })
    }
  }

  return {
    updateAiField,
    reportLocalAiConfig,
    toggleDisplaySetting,
    toggleWebServe,
    updateWebServeUrl,
  }
}
