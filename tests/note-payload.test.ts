import { describe, expect, it } from "vitest"
import {
  NOTE_CALLOUT_HEADER,
  NOTE_IAL_SUFFIX,
  DEFAULT_NOTE_CONTENT,
  prefixNoteLines,
  buildNoteCalloutMarkdown,
} from "../src/ui/dock/actions/note-payload"

/**
 * RF-034 领域级单测：讲稿备注 callout 负载模板（自 notes-actions 5 处内联拼接收口）。
 */
describe("note-payload (讲稿备注负载模板)", () => {
  it("prefixNoteLines 逐行添加引用前缀且兼容 CRLF", () => {
    expect(prefixNoteLines("第一行\n第二行")).toBe("> 第一行\n> 第二行")
    expect(prefixNoteLines("第一行\r\n第二行")).toBe("> 第一行\n> 第二行")
    expect(prefixNoteLines("单行")).toBe("> 单行")
    expect(prefixNoteLines("")).toBe("> ")
  })

  it("buildNoteCalloutMarkdown 组装 callout 头部、引言体与 IAL 标记", () => {
    const md = buildNoteCalloutMarkdown("要点 A\n要点 B")
    expect(md.startsWith(`${NOTE_CALLOUT_HEADER}\n`)).toBe(true)
    expect(md.endsWith(NOTE_IAL_SUFFIX)).toBe(true)
    expect(md).toContain("> 要点 A\n> 要点 B")
    expect(md).toBe('> [!NOTE] 💡 演讲备注\n> 要点 A\n> 要点 B\n{: custom-slides-note="true"}')
  })

  it("与既有 5 处内联模板逐字节一致（回归锚点）", () => {
    const legacy = (content: string) =>
      `> [!NOTE] 💡 演讲备注\n${content.split(/\r?\n/).map(l => `> ${l}`).join("\n")}\n{: custom-slides-note="true"}`
    expect(buildNoteCalloutMarkdown(DEFAULT_NOTE_CONTENT)).toBe(legacy(DEFAULT_NOTE_CONTENT))
    expect(buildNoteCalloutMarkdown("多行\n讲稿")).toBe(legacy("多行\n讲稿"))
    expect(NOTE_IAL_SUFFIX).toBe('\n{: custom-slides-note="true"}')
  })
})
