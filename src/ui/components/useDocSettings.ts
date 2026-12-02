/**
 * 文档检查器全局配置领域逻辑（自 DocInspectorSection 脚本抽离，RF-038 / RF-045）
 *
 * 职责：AI 配置字段写入委托共享 ai-config-actions（normalize + 持久化 + siyuan-api-switch 本地上报）、
 * 显示开关收口（运行时 + 立即生效 + 持久化 + 显式重编）与 web serve 开关。
 */

import { setRuntimeSettings } from '@/settings'
import { applyGlobalDisplaySettingImmediate } from '@/main'
import {
  reportLocalAiConfig as reportLocalAiConfigShared,
  saveAiConfigPatch,
  type TAiConfigField,
} from '@/ui/settings/ai-config-actions'

/** 显示开关 settings key 词表 */
export type TDocDisplaySettingKey =
  | 'normalizeHeadingSizes'
  | 'showUnorderedListMarkers'
  | 'showOrderedListMarkers'
  | 'pauseBgMotionOnEdit'

/** AI 配置可收口写入的字段（覆盖全部 6 字段，RF-045） */
export type TDocAiField = TAiConfigField

export function useDocSettings(plugin: any, resolveCurrentDocId?: () => string | undefined) {
  /**
   * siyuan-api-switch 接管通道存在时，同步上报本地 AI 配置（provider 固定 custom）
   */
  function reportLocalAiConfig(cfg: any) {
    reportLocalAiConfigShared(plugin, cfg)
  }

  /**
   * AI 单字段写入收口：支持字符串与数值字段，统一委托共享管线 saveAiConfigPatch
   */
  async function updateAiField(field: TDocAiField, val: string | number) {
    const parsedVal =
      field === 'requestTimeoutSeconds' || field === 'maxTokens'
        ? (typeof val === 'number' ? val : Number.parseInt(String(val), 10))
        : field === 'temperature'
          ? (typeof val === 'number' ? val : Number.parseFloat(String(val)))
          : val
    await saveAiConfigPatch(plugin, { [field]: parsedVal } as any)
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

  /** 离线 HTML 导出内嵌手机遥控客户端开关：仅运行时 + 持久化（无重编） */
  function toggleRemoteHtmlExport(enabled: boolean) {
    setRuntimeSettings({ enableRemoteInHtmlExport: enabled })
    if (plugin && typeof plugin.saveGlobalSettings === 'function') {
      plugin.saveGlobalSettings({ enableRemoteInHtmlExport: enabled })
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
    toggleRemoteHtmlExport,
    updateWebServeUrl,
  }
}
