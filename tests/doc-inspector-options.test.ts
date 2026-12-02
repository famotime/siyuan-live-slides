import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { isLightColor } from '../src/utils/color-utils'

describe('RF-048: doc-inspector-options 与 DocAdvancedSettingsCard 拆分契约', () => {
  it('doc-inspector-options 应集中导出五组分段选项常量', async () => {
    const mod: any = await import('../src/ui/components/doc-inspector-options')
    expect(mod.aspectRatioOptions.map((o: any) => o.value)).toEqual(['16/9', '4/3', '16/10'])
    expect(mod.spacingOptions.map((o: any) => o.value)).toEqual(['compact', 'normal', 'loose'])
    expect(mod.docStaggerOptions.map((o: any) => o.value)).toEqual(['', 'auto', '150', '200', '300'])
    expect(mod.docBgMotionOptions.map((o: any) => o.value)).toEqual(['', 'aurora', 'grain', 'snow', 'grid-flow'])
    expect(mod.docCardStyleOptions.map((o: any) => o.value)).toEqual(['', 'glass', 'none'])
  })

  it('全部 9 套主题均有对应推荐背景且在 presetBackgrounds 中可选到', async () => {
    const mod = await import('../src/ui/components/doc-inspector-options')
    const presetValues = new Set(mod.presetBackgrounds.map((bg) => bg.value))
    expect(mod.presetBackgrounds).toHaveLength(18)

    for (const theme of mod.themeOptions) {
      const mapped = mod.getThemeDefaultBackground(theme.value)
      expect(mapped).toBeTruthy()
      expect(presetValues.has(mapped)).toBe(true)
    }
    expect(mod.getThemeDefaultBackground('unknown-theme')).toBe('')

    for (const bg of mod.presetBackgrounds) {
      if (!bg.value) {
        expect(bg.mode).toBe('auto')
      } else {
        expect(isLightColor(bg.value)).toBe(bg.mode === 'light')
      }
    }
  })

  it('DocAdvancedSettingsCard.vue 应独立存在、成功导出且严禁卡片容器外裹 b3-tooltips', async () => {
    const mod = await import('../src/ui/components/DocAdvancedSettingsCard.vue')
    expect(mod.default).toBeDefined()
    expect(typeof mod.default).toBe('object')

    const cardCode = fs.readFileSync(
      path.resolve(__dirname, '../src/ui/components/DocAdvancedSettingsCard.vue'),
      'utf-8',
    )
    expect(cardCode).not.toMatch(/class="spm-card-control[^"]*b3-tooltips/)
    expect(cardCode).not.toMatch(/class="spm-control-header[^"]*b3-tooltips/)
    expect(cardCode).not.toContain('class="spm-control-desc"')
  })
})
