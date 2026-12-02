/**
 * 生成离线单文件独立 HTML 演示包内置的原生客户端播放器运行时脚本
 *
 * 运行时按功能分节维护（standalone-runtime-sections/），此处仅负责按序拼装。
 * 输出与分节拆分前字节级一致，由 tests/standalone-runtime-sections.test.ts 快照基线保障。
 * P1-4 放映批注分节受构建期 annotation 开关控制：关闭时整节不拼装（键位与 canvas 不注册）。
 * P2-1 3D 视差分节受构建期 parallax 开关控制：关闭时整节不拼装（renderSlide 钩子 typeof 守卫降级）。
 * P2-5 遥控客户端分节受构建期 remote 开关控制：关闭时整节不拼装（M 键配对与 SSE 客户端不注册）。
 */
import { isFeatureEnabled } from "../feature-flags/feature-flags"
import { getCoreStateSection } from "./standalone-runtime-sections/core-state"
import { getOverviewDomSection } from "./standalone-runtime-sections/overview-dom"
import { getNavigationHelpersSection } from "./standalone-runtime-sections/navigation-helpers"
import { getBlockRenderingSection } from "./standalone-runtime-sections/block-rendering"
import { getSlideAnimationsSection } from "./standalone-runtime-sections/slide-animations"
import { getSlideRenderingSection } from "./standalone-runtime-sections/slide-rendering"
import { getAnnotationSection } from "./standalone-runtime-sections/annotation"
import { getParallaxSection } from "./standalone-runtime-sections/parallax"
import { getRemoteSection } from "./standalone-runtime-sections/remote"
import { getLightboxSection } from "./standalone-runtime-sections/lightbox"
import { getJumpBadgeSection } from "./standalone-runtime-sections/jump-badge"
import { getOverviewLayerSection } from "./standalone-runtime-sections/overview-layer"
import { getKeyboardScrollInitSection } from "./standalone-runtime-sections/keyboard-scroll-init"

/** 运行时分节清单（annotation / parallax 分节受构建期开关条件拼装），供拼装与测试共用 */
export interface IStandaloneRuntimeOptions {
  /** 是否拼装手机遥控客户端分节（仅当 remote 构建期开关开启时生效；默认 true） */
  enableRemote?: boolean
}

export function getStandaloneClientRuntimeSectionList(options?: IStandaloneRuntimeOptions): string[] {
  const includeRemote = isFeatureEnabled("remote") && options?.enableRemote !== false
  return [
    getCoreStateSection(),
    getOverviewDomSection(),
    getNavigationHelpersSection(),
    getBlockRenderingSection(),
    getSlideAnimationsSection(),
    getSlideRenderingSection(),
    ...(isFeatureEnabled("annotation") ? [getAnnotationSection()] : []),
    ...(isFeatureEnabled("parallax") ? [getParallaxSection()] : []),
    ...(includeRemote ? [getRemoteSection()] : []),
    getLightboxSection(),
    getJumpBadgeSection(),
    getOverviewLayerSection(),
    getKeyboardScrollInitSection(),
  ]
}

export function getStandaloneClientRuntimeScript(options?: IStandaloneRuntimeOptions): string {
  return getStandaloneClientRuntimeSectionList(options).join("")
}
