/**
 * 命令层当前文档 id 兜底解析（自 command-registry 4 处逐字重复的 DOM 探测收口，RF-035）
 */

import type { ISlidesPluginHost } from "../command-registry"

/**
 * 解析当前文档 id：优先插件缓存，缺失时从编辑器 DOM 探测
 * （.protyle-content[data-doc-id]），探测结果回写插件缓存。
 */
export function resolveCurrentDocId(plugin: ISlidesPluginHost): string {
  if (plugin.currentDocId) {
    return plugin.currentDocId
  }
  const activeEl = document.querySelector(".protyle-content[data-doc-id]")
  plugin.currentDocId = activeEl?.getAttribute("data-doc-id") || ""
  return plugin.currentDocId
}
