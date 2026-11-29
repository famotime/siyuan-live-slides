import { describe, expect, it } from "vitest"
import fs from "node:fs"
import path from "node:path"
import { MOTION_PRESETS } from "../src/ui/components/motion-presets"

// 即时试播舞台（BlockInspectorSection 实际渲染，依赖全局 index.scss 的 stage-motion-* 类）
// 必须覆盖全部入场预设，防止扩充词表时漏改舞台 CSS 导致试播静止（回归 c61798b 漏改问题）
describe("即时试播舞台 stage-motion 样式覆盖测试", () => {
  const indexScssPath = path.resolve(__dirname, "../src/index.scss")
  const content = fs.readFileSync(indexScssPath, "utf-8")

  const toPascalCase = (name: string) =>
    name
      .split("-")
      .map(part => part.charAt(0).toUpperCase() + part.slice(1))
      .join("")

  it("index.scss 应为全部入场预设定义 stage-motion-<preset> 舞台类", () => {
    // 词表可能随批次扩充（如 P2 新增 draw 描线），覆盖测试跟随注册表动态断言
    expect(MOTION_PRESETS.length).toBeGreaterThanOrEqual(12)
    for (const preset of MOTION_PRESETS) {
      expect(content).toContain(`.stage-motion-${preset.name} {`)
    }
  })

  it("index.scss 应为全部入场预设定义对应 stageMotion<Pascal> keyframes", () => {
    for (const preset of MOTION_PRESETS) {
      expect(content).toContain(`@keyframes stageMotion${toPascalCase(preset.name)}`)
    }
  })

  it("失焦与四向擦除关键帧应与放映端参数一致 (blur 18px / clip-path inset)", () => {
    expect(content).toContain("filter: blur(18px)")
    expect(content).toContain("clip-path: inset(100% 0 0 0)") // wipe-up 自下向上擦入
    expect(content).toContain("clip-path: inset(0 0 100% 0)") // wipe-down 自上向下擦入
    expect(content).toContain("clip-path: inset(0 0 0 100%)") // wipe-left 自右向左擦入
    expect(content).toContain("clip-path: inset(0 100% 0 0)") // wipe-right 自左向右擦入
  })

  it("全部舞台类应遵循 --motion-duration / --motion-delay 试播时序变量", () => {
    for (const preset of MOTION_PRESETS) {
      const classIndex = content.indexOf(`.stage-motion-${preset.name} {`)
      expect(classIndex).toBeGreaterThanOrEqual(0)
      const segment = content.slice(classIndex, classIndex + 220)
      expect(segment).toContain("var(--motion-duration")
      expect(segment).toContain("var(--motion-delay")
    }
  })
})
