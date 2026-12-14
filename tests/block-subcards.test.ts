import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

describe('RF-053: BlockMediaLayoutCards 与 BlockCodeOptionsCards 子卡拆分契约', () => {
  it('BlockMediaLayoutCards.vue 应成功导出且包含超级块/图片角色/视频播放三张卡片及规范 Tooltip', async () => {
    const mod = await import('../src/ui/components/BlockMediaLayoutCards.vue')
    expect(mod.default).toBeDefined()
    expect(typeof mod.default).toBe('object')

    const code = fs.readFileSync(
      path.resolve(__dirname, '../src/ui/components/BlockMediaLayoutCards.vue'),
      'utf-8',
    )
    expect(code).toContain('超级块列宽与布局')
    expect(code).toContain('图片角色与分栏')
    expect(code).toContain('视频播放设置')
    expect(code).not.toMatch(/class="spm-card-control[^"]*b3-tooltips/)
    expect(code).not.toMatch(/class="spm-control-header[^"]*b3-tooltips/)
    expect(code).not.toContain('class="spm-control-desc"')
  })

  it('BlockCodeOptionsCards.vue 应成功导出且合并为单张「代码块配置」分列卡片（含显示行号开关）', async () => {
    const mod = await import('../src/ui/components/BlockCodeOptionsCards.vue')
    expect(mod.default).toBeDefined()
    expect(typeof mod.default).toBe('object')

    const code = fs.readFileSync(
      path.resolve(__dirname, '../src/ui/components/BlockCodeOptionsCards.vue'),
      'utf-8',
    )
    expect(code).toContain('代码块配置')
    expect(code).toContain('显示行号')
    expect(code).toContain('spm-code-options-grid')
    expect(code).toContain('代码块限高')
    expect(code).toContain('代码逐行聚光')
    expect((code.match(/class="spm-card-control/g) || []).length).toBe(1)
    expect(code).not.toMatch(/class="spm-card-control[^"]*b3-tooltips/)
    expect(code).not.toMatch(/class="spm-control-header[^"]*b3-tooltips/)
    expect(code).not.toContain('class="spm-control-desc"')
  })
})
