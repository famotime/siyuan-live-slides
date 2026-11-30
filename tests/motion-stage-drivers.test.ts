import { describe, expect, it } from "vitest"
import {
  computeCountUpFrame,
  resolveTypewriterSourceText,
  computeTypewriterStepMs,
} from "../src/ui/components/motion-stage-drivers"

/**
 * RF-040 领域级单测：试播舞台纯函数驱动器
 * （自 useBlockMotionSection 的 countup 缓动与 typewriter 文本预处理抽离，可脱离 Vue 单测）。
 */
describe("motion-stage-drivers (试播舞台纯函数驱动器)", () => {
  describe("computeCountUpFrame (easeOutExpo 数值滚动)", () => {
    it("起点、终点与中途帧数值正确", () => {
      expect(computeCountUpFrame(0, 100, 0, 0)).toBe("0")
      expect(computeCountUpFrame(0, 100, 1, 0)).toBe("100")
      const mid = Number(computeCountUpFrame(0, 100, 0.5, 2))
      // easeOutExpo(0.5) = 1 - 2^-5 ≈ 0.969
      expect(mid).toBeGreaterThan(90)
      expect(mid).toBeLessThan(100)
    })

    it("负向滚动与小数位保留", () => {
      expect(computeCountUpFrame(50, -50, 1, 1)).toBe("-50.0")
      expect(computeCountUpFrame(0, 1.5, 1, 2)).toBe("1.50")
    })

    it("progress 越界被收敛到 [0,1]", () => {
      expect(computeCountUpFrame(0, 10, -0.5, 0)).toBe("0")
      expect(computeCountUpFrame(0, 10, 2, 0)).toBe("10")
    })
  })

  describe("resolveTypewriterSourceText (打字机文本预处理)", () => {
    it("剥离 markdown 前缀并截取首行", () => {
      expect(resolveTypewriterSourceText("# 短标题文本")).toBe("短标题文本")
      expect(resolveTypewriterSourceText("> 引用行\n第二行")).toBe("引用行")
      expect(resolveTypewriterSourceText("- 列表项文本")).toBe("列表项文本")
    })

    it("空内容回退默认演示文案", () => {
      expect(resolveTypewriterSourceText("")).toBe("Slidev 演示微动效系统")
      expect(resolveTypewriterSourceText(undefined)).toBe("Slidev 演示微动效系统")
      expect(resolveTypewriterSourceText("```\n```")).toBe("Slidev 演示微动效系统")
    })

    it("超长文本截断至 24 字符并带省略号", () => {
      const long = "一".repeat(30)
      expect(resolveTypewriterSourceText(long)).toBe("一".repeat(24) + "...")
      expect(resolveTypewriterSourceText("一".repeat(24)).length).toBe(24)
    })
  })

  describe("computeTypewriterStepMs (步进间隔)", () => {
    it("按时长与文本长度均分，且下限 25ms", () => {
      expect(computeTypewriterStepMs("一二三四", 800)).toBe(200)
      expect(computeTypewriterStepMs("一二三", 300)).toBe(100)
      expect(computeTypewriterStepMs("一二三四五", 50)).toBe(25)
    })

    it("时长缺省回退 1500ms", () => {
      expect(computeTypewriterStepMs("一二三四五", 0)).toBe(300)
    })
  })
})
