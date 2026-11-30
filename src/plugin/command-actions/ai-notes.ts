/**
 * 「即现 AI: 自动为当前文档生成演讲者提词卡」命令动作体（自 command-registry execute 内联体抽离，RF-035）
 */

import { showMessage } from "siyuan"
import { appendBlock, getChildBlocks, setBlockAttrs } from "@/api"
import { requestAiChat } from "@/ai/ai-service"
import { generateSpeakerNotesWithAI } from "@/ai/notes-generator"
import { getEffectiveAiConfig } from "@/settings"
import { globalDocumentCompiler } from "@/compiler/document-compiler"
import { mirrorBlockSelection } from "@/sync/selection-mirror"
import { buildNoteCalloutMarkdown } from "@/ui/dock/actions/note-payload"
import { resolveCurrentDocId } from "./doc-id"
import type { ISlidesPluginHost } from "../command-registry"

/** 执行 AI 提词卡生成：整篇文档口播稿 → 讲稿备注块追加正文 → 标记属性 → 重编文档 */
export async function executeAiNotesCommand(plugin: ISlidesPluginHost): Promise<void> {
  const docId = resolveCurrentDocId(plugin)
  if (!docId) {
    showMessage("请先打开一篇思源笔记文档")
    return
  }

  const effective = getEffectiveAiConfig()
  if (!effective) {
    showMessage("未配置 AI 提词服务，请前往设置填写 API 配置或通过「API 旋钮 (siyuan-api-switch)」接管", 6000, "error")
    return
  }

  showMessage("正在调用 AI 提炼演讲者口播提词...")
  const rawBlocks: any[] = await getChildBlocks(docId).catch(() => [])
  const dummySlide = {
    pageIndex: 1,
    startBlockId: docId,
    frontmatter: {},
    notes: "",
    blocks: rawBlocks.map((r: any) => ({
      id: r.id,
      type: r.type,
      content: r.content || "",
      rawMarkdown: r.markdown || "",
    })),
    rawMarkdown: "",
  }

  try {
    const notes = await generateSpeakerNotesWithAI(dummySlide, requestAiChat)
    if (!notes) {
      showMessage("AI 未返回可用的提词内容", 5000, "error")
      return
    }
    const noteMd = buildNoteCalloutMarkdown(notes)
    const appendRes: any = await appendBlock("markdown", noteMd, docId).catch(() => null)
    const newBlockId = appendRes?.[0]?.doOperations?.[0]?.id || appendRes?.[0]?.id
    if (newBlockId) {
      await setBlockAttrs(newBlockId, { "custom-slides-note": "true" })
      globalDocumentCompiler.setBlockAttrOverride(newBlockId, { "custom-slides-note": "true" })
      mirrorBlockSelection(newBlockId, plugin.app)
    }
    showMessage("已成功生成口播提词卡并插入为正文讲稿备注块")
    plugin.compileCurrentDocument(docId)
  } catch (err: any) {
    showMessage(`AI 提词生成失败: ${err?.message || err}`, 6000, "error")
  }
}
