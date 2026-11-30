/**
 * 「即现: 逐页导出幻灯片为高清图片包 (ZIP)」命令动作体（自 command-registry execute 内联体抽离，RF-035）
 */

import { showMessage } from "siyuan"
import { hasAllSlidesHidden } from "@/types/slides-protocol"
import { runHeadlessImageExport, resolveDocumentTitle } from "@/export/image-exporter"
import type { ISlidesPluginHost } from "../command-registry"

/** 导出防重入守卫（命令级单飞） */
let isCommandExportingImages = false

/** 执行逐页图片包导出：TOCTOU 守卫 → 编译就绪校验 → 隐藏页守卫 → 后台沙箱导出 */
export async function executeExportImagesCommand(plugin: ISlidesPluginHost): Promise<void> {
  // P1-B1 修复：置位必须先于任何 await，杜绝"检查→await→置位"窗口内的重入双跑；
  // 编译已就绪时直接同步置位，未就绪路径在编译后于同一持锁区校验文档
  if (isCommandExportingImages) {
    showMessage("正在导出图片中，请稍候...", 2000)
    return
  }
  isCommandExportingImages = true
  try {
    if (!plugin.latestCompiledDoc) {
      await plugin.compileCurrentDocument()
    }
    if (!plugin.latestCompiledDoc) {
      showMessage("请先打开并放映一篇思源笔记文档")
      return
    }
    const doc = plugin.latestCompiledDoc
    if (hasAllSlidesHidden(doc)) {
      showMessage("当前文档所有页面均已隐藏，无可导出的可见幻灯片")
      return
    }
    showMessage("正在启动后台沙箱并逐页导出幻灯片图片...")
    const title = await resolveDocumentTitle(doc, plugin.currentDocId, plugin)
    const res = await runHeadlessImageExport(doc, {
      title,
      onProgress: (current, total) => {
        showMessage(`正在导出幻灯片图片 (${current} / ${total})...`, 2000)
      },
    })
    if (res.success) {
      showMessage(`🎉 成功导出 ${res.total || 0} 张幻灯片高清图片并已保存为 ${title}.zip！`, 4000)
    } else {
      showMessage(`导出图片失败：${res.error || "未知异常"}`)
    }
  } finally {
    isCommandExportingImages = false
  }
}
