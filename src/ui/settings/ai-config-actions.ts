/**
 * AI 服务全局配置共享读写管线（RF-045）
 *
 * 职责：无 `@/main` 与 Vue 视图树依赖，供 Dock 检查器（useDocSettings）与原生设置弹窗（slides-settings）共享：
 * 1. reportLocalAiConfig：向 siyuan-api-switch 上报本地 custom AI 配置；
 * 2. saveAiConfigPatch：基于当前运行时配置合并 → normalizeAiConfig → 更新运行时 → 持久化 → 上报；
 * 3. resolveFormAiConfig：表单读侧回显（受管配置优先，缺省逐字段回退本地与 DEFAULT_AI_CONFIG，允许部分填写回显）。
 */

import {
  DEFAULT_AI_CONFIG,
  getRuntimeSettings,
  normalizeAiConfig,
  setRuntimeSettings,
} from '@/settings'
import type { IAiServiceConfig } from '@/settings'
import type { SharedConfig } from '@/types/api-switch'

export type TAiConfigField = keyof IAiServiceConfig

/**
 * siyuan-api-switch 接管通道存在时，同步上报本地 AI 配置（provider 固定 custom）
 */
export function reportLocalAiConfig(
  plugin: { name?: string } | null | undefined,
  cfg: Partial<IAiServiceConfig>,
): void {
  if (typeof window !== 'undefined' && window.siyuanApiSwitch && plugin?.name) {
    window.siyuanApiSwitch.updateLocalConfig(plugin.name, {
      provider: 'custom',
      baseUrl: cfg.baseUrl ?? '',
      apiKey: cfg.apiKey ?? '',
      model: cfg.model ?? '',
      requestTimeoutSeconds: cfg.requestTimeoutSeconds ?? DEFAULT_AI_CONFIG.requestTimeoutSeconds,
      temperature: cfg.temperature ?? DEFAULT_AI_CONFIG.temperature,
      maxTokens: cfg.maxTokens ?? DEFAULT_AI_CONFIG.maxTokens,
    })
  }
}

/**
 * AI 配置局部写入收口：读取运行时配置合并 → normalizeAiConfig → 运行时 → 持久化 → 本地上报
 */
export async function saveAiConfigPatch(
  plugin: any,
  partial: Partial<IAiServiceConfig>,
): Promise<IAiServiceConfig> {
  const current = getRuntimeSettings().aiConfig
  const updated = normalizeAiConfig({
    ...current,
    ...partial,
  })
  setRuntimeSettings({ aiConfig: updated })
  if (plugin && typeof plugin.saveGlobalSettings === 'function') {
    await plugin.saveGlobalSettings({ aiConfig: updated })
  }
  reportLocalAiConfig(plugin, updated)
  return updated
}

/**
 * 表单读侧回显回退（不要求三要素齐全：保留用户部分填写的本地配置，避免受 getEffectiveAiConfig 完整性门控影响）
 */
export function resolveFormAiConfig(
  managed: SharedConfig | null | undefined,
  local: IAiServiceConfig,
): IAiServiceConfig {
  return {
    baseUrl: managed ? managed.baseUrl : local.baseUrl,
    apiKey: managed ? managed.apiKey : local.apiKey,
    model: managed ? managed.model : local.model,
    requestTimeoutSeconds:
      managed?.requestTimeoutSeconds ?? local.requestTimeoutSeconds ?? DEFAULT_AI_CONFIG.requestTimeoutSeconds,
    temperature:
      managed?.temperature ?? local.temperature ?? DEFAULT_AI_CONFIG.temperature,
    maxTokens:
      managed?.maxTokens ?? local.maxTokens ?? DEFAULT_AI_CONFIG.maxTokens,
  }
}
