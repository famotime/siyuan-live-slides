/**
 * 讲稿备注 callout 负载模板（自 notes-actions 抽离，RF-034）
 *
 * 既往 notes-actions 内 5 处逐字重复的「callout 头部 + 逐行引言 + IAL 标记」拼接收口于此，
 * 输出与既有模板逐字节一致。
 */

/** 讲稿备注提示块的 callout 头部 */
export const NOTE_CALLOUT_HEADER = "> [!NOTE] 💡 演讲备注"

/** 讲稿备注块的思源 IAL 标记后缀 */
export const NOTE_IAL_SUFFIX = '\n{: custom-slides-note="true"}'

/** 新建讲稿块的默认占位内容 */
export const DEFAULT_NOTE_CONTENT = "在此输入本页讲稿提词..."

/** 将任意多行文本逐行添加思源引言前缀 */
export function prefixNoteLines(content: string): string {
  return content.split(/\r?\n/).map(l => `> ${l}`).join("\n")
}

/** 组装讲稿备注 markdown 负载（callout 头部 + 引言体 + IAL 标记） */
export function buildNoteCalloutMarkdown(content: string): string {
  return `${NOTE_CALLOUT_HEADER}\n${prefixNoteLines(content)}${NOTE_IAL_SUFFIX}`
}
