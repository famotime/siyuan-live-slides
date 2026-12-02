import { describe, expect, it } from "vitest"
import fs from "node:fs"
import path from "node:path"

describe("DocInspectorSection Feature Flags 全局配置操作开关测试", () => {
  const docInspectorPath = path.resolve(__dirname, "../src/ui/components/DocInspectorSection.vue")
  const content = fs.readFileSync(docInspectorPath, "utf-8")

  it("智能分页与清除分页应通过 smartSplit 与 aiScript 门控", () => {
    expect(content).toMatch(/v-if="isFeatureEnabled\('smartSplit'\)\s*&&\s*isFeatureEnabled\('aiScript'\)"[\s\S]*?<span>智能分页<\/span>/)
    expect(content).toMatch(/v-if="isFeatureEnabled\('smartSplit'\)\s*&&\s*isFeatureEnabled\('aiScript'\)"[\s\S]*?<span>清除分页<\/span>/)
  })

  it("智能动效与清除动效应通过 smartAnimation 门控", () => {
    expect(content).toMatch(/v-if="isFeatureEnabled\('smartAnimation'\)"[\s\S]*?<span>智能动效<\/span>/)
    expect(content).toMatch(/v-if="isFeatureEnabled\('smartAnimation'\)"[\s\S]*?<span>清除动效<\/span>/)
  })

  it("增加讲稿块与清除讲稿块应通过 speakerNotesBlocks 门控", () => {
    expect(content).toMatch(/v-if="isFeatureEnabled\('speakerNotesBlocks'\)"[\s\S]*?<span>增加讲稿块<\/span>/)
    expect(content).toMatch(/v-if="isFeatureEnabled\('speakerNotesBlocks'\)"[\s\S]*?<span>清除讲稿块<\/span>/)
  })

  it("文档级默认交错入场 / 动态背景 / 卡片风格应受对应开关门控并发射更新事件", async () => {
    const { docStaggerOptions, docBgMotionOptions, docCardStyleOptions } = await import("../src/ui/components/doc-inspector-options")
    expect(content).toMatch(/v-if="isFeatureEnabled\('motionStagger'\)"[\s\S]*?<span>默认交错入场<\/span>/)
    expect(content).toMatch(/v-if="isFeatureEnabled\('bgMotion'\)"[\s\S]*?<span>默认动态背景<\/span>/)
    expect(content).toMatch(/v-if="isFeatureEnabled\('cardStyle'\)"[\s\S]*?<span>默认卡片风格<\/span>/)
    expect(content).toContain("@click=\"$emit('update:docStagger', opt.value)\"")
    expect(content).toContain("@click=\"$emit('update:docBgMotion', opt.value)\"")
    expect(content).toContain("@click=\"$emit('update:docCardStyle', opt.value)\"")
    expect(docStaggerOptions.some(o => o.value === "auto")).toBe(true)
    expect(docBgMotionOptions.some(o => o.value === "aurora")).toBe(true)
    expect(docCardStyleOptions.some(o => o.value === "glass")).toBe(true)
  })
})
