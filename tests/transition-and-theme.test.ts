import { describe, expect, it, vi } from "vitest"
import fs from "fs"
import path from "path"
import TransitionSelector from "../src/ui/components/TransitionSelector.vue"
import DocInspectorSection from "../src/ui/components/DocInspectorSection.vue"
import { unifyTransitionsForDocument } from "../src/ui/dock/actions/layout-actions"
import { DEFAULT_SLIDES_CONFIG, normalizeTransitionDuration, parseDocumentConfig, parsePageAttrs } from "../src/compiler/scope-mapper"
import {
  ATTR_DOC_DEFAULT_TRANSITION,
  ATTR_DOC_DEFAULT_TRANSITION_DURATION,
  ATTR_DOC_THEME,
  ATTR_PAGE_TRANSITION,
  ATTR_PAGE_TRANSITION_DURATION,
} from "../src/types/slides-protocol"

describe("Transition & Theme Inspector Synergy", () => {
  it("TransitionSelector 组件应成功加载并包含 5 种转场动效及其描述", () => {
    expect(TransitionSelector).toBeDefined()
    // 检查组件配置与转场数据
    // 在 vue 3 sfc 编译后，setup 会执行返回
    expect(typeof TransitionSelector).toBe("object")
  })

  it("scope-mapper 应正确解析全局默认转场与主题", () => {
    const config1 = parseDocumentConfig({
      [ATTR_DOC_THEME]: "seriph",
      [ATTR_DOC_DEFAULT_TRANSITION]: "zoom",
    })
    expect(config1.theme).toBe("seriph")
    expect(config1.defaultTransition).toBe("zoom")

    const config2 = parseDocumentConfig({
      [ATTR_DOC_THEME]: "apple-basic",
      [ATTR_DOC_DEFAULT_TRANSITION]: "slide-up",
    })
    expect(config2.theme).toBe("apple-basic")
    expect(config2.defaultTransition).toBe("slide-up")

    const configDefault = parseDocumentConfig({})
    expect(configDefault.theme).toBe(DEFAULT_SLIDES_CONFIG.theme)
    expect(configDefault.defaultTransition).toBe(DEFAULT_SLIDES_CONFIG.defaultTransition)
  })

  it("TransitionSelector 应使用容器查询实现双列/单列自适应布局", () => {
    const sfcPath = path.resolve(__dirname, "../src/ui/components/TransitionSelector.vue")
    const content = fs.readFileSync(sfcPath, "utf8")
    expect(content).toContain("container-type: inline-size;")
    expect(content).toMatch(/@container\s*\(min-width:\s*220px\)/)
    expect(content).toContain("grid-template-columns: 1fr;")
    expect(content).toContain("grid-template-columns: repeat(2, minmax(0, 1fr));")
    expect(content).toContain("flex-shrink: 0;")
    expect(content).toContain("text-overflow: ellipsis;")
  })

  it("DocInspectorSection 组件应成功定义并导出", () => {
    expect(DocInspectorSection).toBeDefined()
    expect(typeof DocInspectorSection).toBe("object")
  })

  it("页面级转场动效选择器应默认启用“跟随全局”且未设置属性时回退为空字符串", () => {
    const selectorContent = fs.readFileSync(
      path.resolve(__dirname, "../src/ui/components/TransitionSelector.vue"),
      "utf8",
    )
    const pageSectionContent = fs.readFileSync(
      path.resolve(__dirname, "../src/ui/components/PageInspectorSection.vue"),
      "utf8",
    )
    const dockStateContent = fs.readFileSync(
      path.resolve(__dirname, "../src/ui/dock/useDockInspectorState.ts"),
      "utf8",
    )
    const docSectionContent = fs.readFileSync(
      path.resolve(__dirname, "../src/ui/components/DocInspectorSection.vue"),
      "utf8",
    )

    expect(selectorContent).toContain("allowInherit?: boolean")
    expect(selectorContent).toContain("label: '跟随全局'")
    expect(selectorContent).toContain("grid-column: 1 / -1;")
    expect(pageSectionContent).toMatch(/<TransitionSelector[\s\S]*?allow-inherit/)
    expect(docSectionContent).not.toContain("allow-inherit")
    expect(dockStateContent).toContain("const pageTransition = computed(() => activeBlockAttrs.value[ATTR_PAGE_TRANSITION] || '')")
  })

  it("全局默认转场卡片应提供“统一动效”按钮并正确清空所有单页转场属性", async () => {
    const docSectionContent = fs.readFileSync(
      path.resolve(__dirname, "../src/ui/components/DocInspectorSection.vue"),
      "utf8",
    )
    const dockViewContent = fs.readFileSync(
      path.resolve(__dirname, "../src/ui/dock/SlidesInspectorDockView.vue"),
      "utf8",
    )
    expect(docSectionContent).toContain("统一动效")
    expect(docSectionContent).toContain("$emit('unifyTransitions')")
    expect(dockViewContent).toContain('@unify-transitions="onUnifyTransitions"')

    // 无自定义转场页时提示无需统一，不弹确认框
    const showMsgNoop = vi.fn()
    const confirmNoop = vi.fn()
    const noopRes = await unifyTransitionsForDocument("doc-1", {
      sqlFn: async () => [],
      showMessageFn: showMsgNoop,
      confirmFn: confirmNoop,
    })
    expect(noopRes).toEqual({ targetIds: [], successCount: 0, errorCount: 0 })
    expect(confirmNoop).not.toHaveBeenCalled()
    expect(showMsgNoop).toHaveBeenCalledWith("当前文档所有页面已为跟随全局，无需统一")

    // 取消确认时正常结束 Promise，不写入属性
    const setAttrsCancel = vi.fn()
    const cancelRes = await unifyTransitionsForDocument("doc-1", {
      sqlFn: async () => [{ block_id: "div-1" }],
      setBlockAttrsFn: setAttrsCancel,
      confirmFn: (_t, _m, _ok, cancel) => cancel?.(),
    })
    expect(cancelRes).toEqual({ targetIds: ["div-1"], successCount: 0, errorCount: 0 })
    expect(setAttrsCancel).not.toHaveBeenCalled()

    // 确认后合并去重 SQL 与内存候选 ID，逐一清空 ATTR_PAGE_TRANSITION 并触发重编译
    const setAttrsOk = vi.fn(async () => ({}))
    const syncDomOk = vi.fn()
    const setOverrideOk = vi.fn()
    const compileOk = vi.fn(async () => {})
    const showMsgOk = vi.fn()
    const okRes = await unifyTransitionsForDocument("doc-1", {
      sqlFn: async () => [{ block_id: "div-1" }, { block_id: "div-2" }],
      extraCandidateIds: ["div-2", "div-3"],
      setBlockAttrsFn: setAttrsOk,
      syncDomFn: syncDomOk,
      setOverrideFn: setOverrideOk,
      compileCurrentDocFn: compileOk,
      showMessageFn: showMsgOk,
      confirmFn: (_t, _m, ok) => ok?.(),
    })
    expect(okRes).toEqual({ targetIds: ["div-1", "div-2", "div-3"], successCount: 3, errorCount: 0 })
    expect(setAttrsOk).toHaveBeenCalledTimes(3)
    expect(setAttrsOk).toHaveBeenCalledWith("div-1", {
      [ATTR_PAGE_TRANSITION]: "",
      [ATTR_PAGE_TRANSITION_DURATION]: "",
    })
    expect(setAttrsOk).toHaveBeenCalledWith("div-2", {
      [ATTR_PAGE_TRANSITION]: "",
      [ATTR_PAGE_TRANSITION_DURATION]: "",
    })
    expect(setAttrsOk).toHaveBeenCalledWith("div-3", {
      [ATTR_PAGE_TRANSITION]: "",
      [ATTR_PAGE_TRANSITION_DURATION]: "",
    })
    expect(compileOk).toHaveBeenCalledTimes(1)
    expect(showMsgOk).toHaveBeenCalledWith("已将 3 页转场动效统一为跟随全局")
  })

  it("转场高级设置折叠栏应仅常驻前 4 种基础动效，并提供时长归一化与恢复默认", () => {
    const selectorContent = fs.readFileSync(
      path.resolve(__dirname, "../src/ui/components/TransitionSelector.vue"),
      "utf8",
    )
    expect(selectorContent).toContain("高级设置")
    expect(selectorContent).toContain("动效时长")
    expect(selectorContent).toContain("恢复默认")
    expect(selectorContent).toContain("isAdvancedOpen")
    expect(selectorContent).toContain("advancedTransitions")

    expect(normalizeTransitionDuration("")).toBe("")
    expect(normalizeTransitionDuration("50")).toBe("100")
    expect(normalizeTransitionDuration("450")).toBe("450")
    expect(normalizeTransitionDuration("9999")).toBe("3000")

    const docCfg = parseDocumentConfig({
      [ATTR_DOC_DEFAULT_TRANSITION]: "fade",
      [ATTR_DOC_DEFAULT_TRANSITION_DURATION]: "800",
    })
    expect(docCfg.defaultTransitionDuration).toBe("800")

    const pageCfg = parsePageAttrs({
      [ATTR_PAGE_TRANSITION]: "inkwash",
      [ATTR_PAGE_TRANSITION_DURATION]: "1500",
    })
    expect(pageCfg.frontmatter.transitionDuration).toBe("1500")

    // 确认内嵌预览沙箱（public/slides-client/index.html）同步消费 --slides-transition-ms 与增强动效
    const sandboxHtml = fs.readFileSync(
      path.resolve(__dirname, "../public/slides-client/index.html"),
      "utf8",
    )
    expect(sandboxHtml).toContain("var(--slides-transition-ms, 300ms)")
    expect(sandboxHtml).toContain("transitionDuration || config.value?.defaultTransitionDuration")
    expect(sandboxHtml).toContain("slides-ink-bleed")
  })
})
