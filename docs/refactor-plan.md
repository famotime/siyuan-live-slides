# 重构计划

## 1. 项目快照

- 生成日期：2026-12-02（Phase 8）
- 范围：`siyuan-live-slides` 全仓库（`d:\MyCodingProjects\siyuan-live-slides`）
- 当前工程规模：155 个源码/脚本文件（`src/`、`public/`、`scripts/`）合计约 51,056 行；`tests/` 共 **149 个测试文件**
- 基线验证（2026-12-02）：
  - `pnpm test` → **149 passed (149 文件)，1484 passed (1484 测试)，0 失败**，基线全绿，无需隔离修复
- 背景与演进：
  - Phase 1~7（RF-001~RF-046）已全部交付完成；随后完成了演示效果增强与手机遥控一键开服（`d604845`、`5cda06c`、`f5d3925`、`f3d0204`）及离线播放器 `slide-animations.ts` 拆节（`ca272f7`）。
  - 本轮全仓模块扫描识别出 6 项核心重构债务 + 1 项备选组件拆解项：
    1. **内置手机遥控服务职责混杂与跨端重复**：`src/engine/embedded-remote-server.ts`（696 行）把 280 行 QR 编码器、42 行 LAN IP 评分、86 行手机遥控 HTML 与 275 行 HTTP/SSE 服务混装一体，并与 `public/scripts/remote-server.mjs`（749 行）存在大段双份实现却无跨端一致性测试守护。
    2. **全局检查器面板再次膨胀**：`src/ui/components/DocInspectorSection.vue` 在 RF-038 瘦身后因新增全篇默认动效/背景/卡片风格与高级开关回涨至 852 行（模板 726 行），选项按钮硬编码且高级设置卡片占模板 258 行。
    3. **Dock 主容器脚本过厚**：`src/ui/dock/SlidesInspectorDockView.vue`（907 行）`<script setup>` 占 693 行，聚集 18 个派生计算属性（含 45 行 `currentSlideLayout` 回退链）与 20 个事件委托（含 8 组重复 `saveDocAttr` 包装）。
    4. **同步协调器超长方法与 DOM 自愈重复**：`src/sync/inspector-sync-coordinator.ts`（612 行）中 `syncInspectorBlock` 单函数 210 行，且 `ATTR_PAGE_LAYOUT`/`ATTR_ELEM_ROLE` 幽灵属性自愈逻辑重复 4 处。
    5. **即现文档导入器重复运行时适配与巨型解析函数**：`src/compiler/live-slides-importer.ts`（703 行）内含重复的 `getLocalNodeModule`（已有 `runtime-node.ts#getRuntimeModule`）、333 行 `parseLiveSlidesMarkdown` 与双份分割线回填循环。
    6. **沙箱桥接样板订阅与预览页签接线耦合**：`src/engine/web-sandbox-bridge.ts`（549 行）含 11 组同构订阅注册/解绑方法；`src/ui/tab/SlidesPreviewTab.vue`（855 行，脚本 443 行）手动维护 8 个 `unbind*` 与清理逻辑。
- 目标：
  1. 拆解 `embedded-remote-server.ts` 并建立与 `remote-server.mjs` 的跨端契约测试守护；
  2. 将 `DocInspectorSection.vue` 选项数据驱动化并拆出 `DocAdvancedSettingsCard.vue`；
  3. 抽离 `SlidesInspectorDockView.vue` 状态派生为 `useDockInspectorState.ts` 并收敛重复事件包装；
  4. 消除 `inspector-sync-coordinator.ts` DOM 自愈重复并拆解 `syncInspectorBlock`；
  5. 清理 `live-slides-importer.ts` 重复适配器并拆分解析/回填职责；
  6. 收口 `web-sandbox-bridge.ts` 订阅样板与 `SlidesPreviewTab.vue` 桥梁生命周期接线；
  7. 完成后统一刷新 `docs/project-structure.md`、`README.md` 与 `AGENTS.md`。
- 文档刷新目标：`docs/project-structure.md`、`README.md`、`AGENTS.md`

## 2. 架构与模块分析

| 模块 | 关键文件 | 当前职责 | 主要痛点 | 测试覆盖情况 |
| --- | --- | --- | --- | --- |
| 内置手机遥控服务 | `src/engine/embedded-remote-server.ts` (696)、`public/scripts/remote-server.mjs` (749) | 桌面端一键开服 HTTP+SSE+QR 服务 / 独立 CLI 脚本 | `embedded-remote-server.ts` 混装 QR 编码(~280 行)、LAN IP 评分(~42 行)、手机端 HTML(~86 行)与 HTTP/SSE 服务；与 `remote-server.mjs` 大段实现双份复制，缺少跨端同步守护 | `tests/remote-control.test.ts` (365 行)：测 `remote-server.mjs` 进程与 `EmbeddedRemoteServer` 启动，未直接校验两者 QR/IP/指令白名单一致 |
| 文档全局配置面板 | `src/ui/components/DocInspectorSection.vue` (852)、`doc-inspector-options.ts`、`useDocSettings.ts` | 主题/背景/画幅/间距/默认动效/全局操作/高级设置 | 模板 726 行：五组分段按钮手写重复 HTML；高级设置折叠区(258 行)内嵌主模板；脚本保留 11 个单行薄委托 | `doc-advanced-settings.test.ts`、`doc-inspector-feature-flags.test.ts`、`doc-global-actions-ui.test.ts`（含 `readFileSync` 源码断言）；`use-doc-settings.test.ts` |
| Dock 检查器主视图 | `src/ui/dock/SlidesInspectorDockView.vue` (907)、`useActiveBlockState.ts`、`useInspectorPageOverrides.ts` | 场景 A/B/C 切换装配、元信息计算、Actions 绑定与 `defineExpose` | `<script setup>` 693 行过厚：`currentSlideLayout` 45 行回退链、6 项页级属性绑定、8 项 `doc*` 计算与 8 项 `onDoc*Change` 重复包装 | `ui-lifecycle.test.ts`、`inspector-state.test.ts`、`doc-global-actions-ui.test.ts`、`inspector-page-overrides.test.ts`、`use-active-block-state.test.ts` |
| 选区同步协调器 | `src/sync/inspector-sync-coordinator.ts` (612) | 编辑器选区同步、前置分页符反查、属性覆写与 DOM 幽灵属性自愈 | `syncInspectorBlock` 单函数 210 行混合 5 种职责；`ATTR_PAGE_LAYOUT`/`ATTR_ELEM_ROLE` DOM 比对自愈代码重复 4 处 | `inspector-sync-coordinator.test.ts`、`multi-block-selection-sync.test.ts`、`dom-attr-sync.test.ts` |
| 即现原生文档导入器 | `src/compiler/live-slides-importer.ts` (703) | IAL 剥离、Callout 备注提取、资源收集与块属性回填 | `getLocalNodeModule` 重复 `runtime-node.ts#getRuntimeModule`；`parseLiveSlidesMarkdown` 333 行单函数；回填分割线存在双份循环 | `live-slides-importer.test.ts`、`importer-eof-cycles.test.ts`、`use-slides-import.test.ts` |
| 沙箱通信桥与预览页签 | `src/engine/web-sandbox-bridge.ts` (549)、`src/ui/tab/SlidesPreviewTab.vue` (855) | iframe postMessage 通信队列/远程代理 / 下方分屏预览页签 | Bridge 11 组 `onXxx` 订阅注册样板重复(75 行)；`SlidesPreviewTab.vue` 脚本 443 行，含 8 个 `unbind*` 手动生命周期与外链跳转内联 | `engine.test.ts`、`bridge-handshake-export-guard.test.ts`、`use-preview-export.test.ts`、`use-peek-drawer-state.test.ts` |
| 块级配置面板 (备选) | `src/ui/components/BlockInspectorSection.vue` (972) | 排版插槽/媒体角色/逐步呈现/动效试播/代码块参数/快捷操作 | 模板 803 行，但核心状态与计算已在 RF-026/RF-040 抽入 `useBlockMotionSection` 与 `useBlockSlotSection`，脚本仅 169 行 | `block-inspector-ux.test.ts`、`visual-motion-grid.test.ts`、`odo-marquee.test.ts` 等多份 `readFileSync` 测试 |
| 离线渲染与样式 (延后观察) | `slide-rendering.ts` (906)、`standalone-template-styles.ts` (1358)、`pdf-template-styles.ts` (1283) | 离线播放器整页 DOM 装配与双端导出样式 | `slide-rendering.ts` 已在 `ca272f7` 拆出 `slide-animations.ts`，剩余与样式受字节基线与金测强约束 | `standalone-runtime-sections.test.ts`（字节基线）、`export-styles-golden.test.ts` |

## 3. 按优先级排序的重构待办

| ID | 优先级 | 模块/场景 | 涉及文件 | 重构目标 | 风险等级 | 重构前测试清单 | 文档影响 | 状态 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| RF-047 | P0 | 内置遥控服务拆分与跨端漂移防护 | `src/engine/embedded-remote-server.ts`<br>新建 `src/engine/qr-encoder.ts`<br>新建 `src/engine/remote-lan.ts`<br>参考对照 `public/scripts/remote-server.mjs` | 1. 抽离纯 QR 矩阵/RS 纠错/SVG 生成至 `qr-encoder.ts`；<br>2. 抽离 LAN IP 评分选优、手机遥控 HTML 模板与指令白名单正则至 `remote-lan.ts`；<br>3. `embedded-remote-server.ts` 聚焦 HTTP/SSE 生命周期编排（696 → 约 260 行），并保留原导出符号兼容；<br>4. 在 `tests/remote-control.test.ts` 新增 QR 标准向量、SVG 输出与 `remote-server.mjs` 跨脚本契约一致性测试 | 低 | - [x] `tests/remote-control.test.ts` 先新增针对 `qr-encoder`、`remote-lan` 与 `remote-server.mjs` 一致性用例；<br>- [x] 定向跑 `tests/remote-control.test.ts`、`tests/web-serve-jump.test.ts`；<br>- [x] 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | `docs/project-structure.md`：engine 模块清单更新 | done |
| RF-048 | P0 | DocInspectorSection 数据驱动与高级设置拆卡 | `src/ui/components/DocInspectorSection.vue`<br>`src/ui/components/doc-inspector-options.ts`<br>新建 `src/ui/components/DocAdvancedSettingsCard.vue` | 1. 将画幅/间距/默认交错入场/默认动态背景/默认卡片风格选项抽入 `doc-inspector-options.ts`，模板改为 `v-for` 渲染；<br>2. 抽离「高级设置」折叠菜单至 `DocAdvancedSettingsCard.vue`，组件瘦身至约 430 行；<br>3. 清理冗余单行包装函数（AI 三字段或保留薄委托视子卡接口定），功能开关与 emit 事件名完全不变；<br>4. 同步更新 `doc-advanced-settings.test.ts` 等结构测试为父/子分层校验 | 中 | - [x] 先补充 `doc-inspector-options` 选项完整性与 `DocAdvancedSettingsCard` 挂载/委托单测；<br>- [x] 跑通 `doc-advanced-settings.test.ts`、`doc-inspector-feature-flags.test.ts`、`doc-global-actions-ui.test.ts`、`use-doc-settings.test.ts`；<br>- [x] 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | `docs/project-structure.md`：components 清单更新 | done |
| RF-049 | P1 | Dock 主视图状态派生 Composable 化 | `src/ui/dock/SlidesInspectorDockView.vue`<br>新建 `src/ui/dock/useDockInspectorState.ts` | 1. 抽离块类型/标签/预览条推导、`currentSlideLayout` 回退链、`pageAttrResolver` 群组、`imageRole`、`hasBlockAttrs`、`doc*` 全局计算属性至 `useDockInspectorState.ts`；<br>2. 收口 8 个 `onDoc*Change` 重复包装；<br>3. 保持 `defineExpose` 四方法与子组件 props/emits 签名零变化，主文件 907 → 约 480 行 | 中 | - [x] 先新增 `tests/use-dock-inspector-state.test.ts` 覆盖标签推导、版式回退链与 `imageRole`/`hasBlockAttrs`；<br>- [x] 定向跑 `ui-lifecycle.test.ts`、`inspector-state.test.ts`、`doc-global-actions-ui.test.ts`、`inspector-page-overrides.test.ts`、`use-active-block-state.test.ts`；<br>- [x] 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | `docs/project-structure.md`：dock 模块清单更新 | done |
| RF-050 | P1 | InspectorSyncCoordinator 拆解与 DOM 自愈去重 | `src/sync/inspector-sync-coordinator.ts`<br>新建 `src/sync/divider-locator.ts`（或私有纯函数抽离） | 1. 抽离 `healDomSlidesAttrsIfStale` 消除 4 处重复的 `ATTR_PAGE_LAYOUT`/`ATTR_ELEM_ROLE` 比对自愈代码；<br>2. 拆解 210 行 `syncInspectorBlock`：将前置分页符查找/虚拟滚动模型反查/长文档最近分页符守卫抽离为独立可测函数；<br>3. 保持 `globalInspectorSyncCoordinator` 公共签名、`inspectorSyncSeq` 代际丢弃与 `isLocatingLocked` 行为零变化 | 中 | - [x] 先新增/补充单测覆盖 DOM 幽灵属性自愈（块自身 + 父列表项）与分页符三路回溯；<br>- [x] 定向跑 `inspector-sync-coordinator.test.ts`、`multi-block-selection-sync.test.ts`、`dom-attr-sync.test.ts`、`sync.test.ts`；<br>- [x] 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | `docs/project-structure.md`：sync 模块清单更新 | done |
| RF-051 | P1 | live-slides-importer 运行时复用与函数拆解 | `src/compiler/live-slides-importer.ts`<br>新建 `src/compiler/live-slides-backfill.ts`（或拆分辅助函数） | 1. 删除局部重复的 `getLocalNodeModule`，改为复用 `src/engine/runtime-node.ts` 的 `getRuntimeModule`；<br>2. 合并 `backfillLiveSlidesAttributes` 中有/无前导分割线两段重复写入循环，分割线判断复用统一谓词；<br>3. 拆解 333 行 `parseLiveSlidesMarkdown` 为独立解析步骤函数，保持 `live-slides-importer.ts` 导出签名 100% 兼容 | 低-中 | - [x] 先补充 `live-slides-importer.test.ts` 覆盖无前导分割线降级回填、Callout 剥离/保留与本地资源收集；<br>- [x] 定向跑 `live-slides-importer.test.ts`、`importer-eof-cycles.test.ts`、`use-slides-import.test.ts`、`compiler-importer.test.ts`；<br>- [x] 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | `docs/project-structure.md`：compiler 模块清单更新 | done |
| RF-052 | P2 | 沙箱桥订阅收口与预览页签桥梁接线抽离 | `src/engine/web-sandbox-bridge.ts`<br>`src/ui/tab/SlidesPreviewTab.vue`<br>新建 `src/ui/tab/usePreviewBridgeBindings.ts` | 1. `web-sandbox-bridge.ts` 用通用 `subscribeHandler` 收口 11 组重复 `onXxx` 注册/解绑方法（约 -60 行）；<br>2. 抽离 `SlidesPreviewTab.vue` 中 8 个桥接事件监听/清理、主题观察、iframe 重载握手与外部文件打开逻辑至 `usePreviewBridgeBindings.ts`；<br>3. 保持 `SlidesPreviewTab` `defineExpose` 与工具栏 DOM 结构完全不变 | 低-中 | - [x] 先新增 `tests/use-preview-bridge-bindings.test.ts` 覆盖绑定/卸载清理、theme 同步与 `openLocalFileExternally`；<br>- [x] 定向跑 `engine.test.ts`、`bridge-handshake-export-guard.test.ts`、`use-preview-export.test.ts`、`use-peek-drawer-state.test.ts`；<br>- [x] 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | `docs/project-structure.md`：tab/engine 模块清单更新 | done |

**备选条目**（用户明确批准时可追加）：

| ID | 优先级 | 模块/场景 | 涉及文件 | 重构目标 | 风险等级 | 重构前测试清单 | 文档影响 | 状态 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| RF-053 | P2 | BlockInspectorSection 子卡模板拆分 | `src/ui/components/BlockInspectorSection.vue`<br>新建 `BlockMediaLayoutCards.vue`、`BlockCodeOptionsCards.vue` | 抽离超级块/图片角色/视频配置卡与代码块限高/聚光卡至子组件，主组件 972 → ~620 行，保持「元素排版」「元素动效」主骨架与快捷操作按钮位置不变 | 中 | - [x] 确认 `block-inspector-ux.test.ts`、`visual-motion-grid.test.ts`、`odo-marquee.test.ts` 断言路径与覆盖强度不降级；<br>- [x] 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | `docs/project-structure.md`：components 清单更新 | done |

**延后观察项**（本轮不动，理由与条件）：
- `src/export/standalone-runtime-sections/slide-rendering.ts`（906 行）：已于 `ca272f7` 拆出 `slide-animations.ts`，剩余版式渲染分支深度共享闭合变量且受 `tests/__fixtures__/standalone-runtime-baseline.txt` 字节级基线保护，本轮不动。
- `src/export/standalone-template-styles.ts`（1358 行）与 `src/export/pdf-template-styles.ts`（1283 行）：已完成 RF-046 主题 token 收敛，其余样式高度特化且受金测保护，本轮不动。

优先级说明：
- `P0`：价值和风险控制收益最高（RF-047 消除高内聚混装与跨端漂移风险；RF-048 收口刚膨胀的 `DocInspectorSection.vue`）
- `P1`：中等规模模块减负与重复消除（RF-049~RF-051）
- `P2`：样板去重与生命周期收口（RF-052，备选 RF-053）

状态说明：`pending` / `in_progress` / `done` / `blocked`

## 4. 执行日志

| ID | 开始日期 | 结束日期 | 验证命令 | 结果 | 已刷新文档 | 备注 |
| --- | --- | --- | --- | --- | --- | --- |
| 基线 | 2026-12-02 | 2026-12-02 | `pnpm test` | 149 passed (149 文件)，1484 passed (1484 测试)，0 失败 | — | 基线全绿，无需隔离修复 |
| RF-047 | 2026-12-02 | 2026-12-02 | `tests/remote-control.test.ts` + `tests/web-serve-jump.test.ts` + `pnpm test` + `typecheck` + `build` | pass（149 文件 / 1485 用例全绿，typecheck 0 报错，build 产物 22 项通过） | （完成时统一刷新） | 新建 `src/engine/qr-encoder.ts`(236 行) 与 `src/engine/remote-lan.ts`(109 行)；`embedded-remote-server.ts` 696 → 278 行并保留原符号 re-export；`remote-control.test.ts` 新增跨脚本 RS/QR/LAN/指令正则契约一致性用例（先红后绿） |
| RF-048 | 2026-12-02 | 2026-12-02 | 8 个定向文件 + `pnpm test` + `typecheck` + `build` | pass（150 文件 / 1487 用例全绿，typecheck 0 报错，build 产物 22 项通过） | （完成时统一刷新） | 五组分段选项数据收口至 `doc-inspector-options.ts`，模板改用 `v-for`；抽离 `DocAdvancedSettingsCard.vue`(281 行)，清理 8 个冗余单行包装函数；`DocInspectorSection.vue` 852 → 356 行；新增 `tests/doc-inspector-options.test.ts` 并分层迁移 5 个源码测试 |
| RF-049 | 2026-12-02 | 2026-12-02 | 11 个定向文件 + `pnpm test` + `typecheck` + `build` | pass（151 文件 / 1490 用例全绿，typecheck 0 报错，build 产物 22 项通过） | （完成时统一刷新） | 新建 `src/ui/dock/useDockInspectorState.ts`(348 行)；`SlidesInspectorDockView.vue` 收口 8 个 `onDoc*Change` 重复包装并简化脚本，907 → 653 行；新增 `tests/use-dock-inspector-state.test.ts`（3 用例）并迁移 3 个源码测试至新位置 |
| RF-050 | 2026-12-02 | 2026-12-02 | 4 个定向文件 + `pnpm test` + `typecheck` + `build` | pass（151 文件 / 1491 用例全绿，typecheck 0 报错，build 产物 22 项通过） | （完成时统一刷新） | 新建 `src/sync/divider-locator.ts`(71 行)；抽离 `healDomSlidesAttrsIfStale` 消除 4 处 DOM 幽灵属性自愈重复；将 210 行 `syncInspectorBlock` 拆为 `resolveCalloutTarget`/`resolvePageDividerContext`/`resolveParentListItemContext`；`inspector-sync-coordinator.ts` 612 → 503 行 |
| RF-051 | 2026-12-02 | 2026-12-02 | 4 个定向文件 + `pnpm test` + `typecheck` + `build` | pass（151 文件 / 1492 用例全绿，typecheck 0 报错，build 产物 22 项通过） | （完成时统一刷新） | 新建 `src/compiler/live-slides-backfill.ts`(142 行)；移除重复 `getLocalNodeModule` 改为复用 `getRuntimeModule`；合并有/无前导分割线双份回填循环；`parseLiveSlidesMarkdown` 拆为 4 个聚焦辅助函数，`live-slides-importer.ts` 703 → 399 行 |
| RF-052 | 2026-12-02 | 2026-12-02 | 9 个定向文件 + `pnpm test` + `typecheck` + `build` | pass（152 文件 / 1495 用例全绿，typecheck 0 报错，build 产物 22 项通过） | （完成时统一刷新） | `web-sandbox-bridge.ts` 抽出 `subscribeHandler` 收口 11 组同构 `onXxx` 订阅样板；新建 `src/ui/tab/usePreviewBridgeBindings.ts`(163 行) 托管 7 类桥接订阅、iframe load 重握手、全屏/主题观察与本地外跳；`SlidesPreviewTab.vue` 855 → 735 行；新增 `tests/use-preview-bridge-bindings.test.ts`（3 用例） |
| RF-053 | 2026-12-02 | 2026-12-02 | 9 个定向文件 + `pnpm test` + `typecheck` + `build` | pass（153 文件 / 1497 用例全绿，typecheck 0 报错，build 产物 22 项通过） | （完成时统一刷新） | 新建 `BlockMediaLayoutCards.vue`(164 行) 与 `BlockCodeOptionsCards.vue`(100 行)；`BlockInspectorSection.vue` 972 → 778 行；新增 `tests/block-subcards.test.ts`（2 用例）并分层更新 `inspector-tooltips-ux.test.ts` 视频开关校验 |

## 5. 决策与确认

- 用户批准的条目：**全部核心项 `RF-047 ~ RF-052`** + **追加备选 `RF-053`**（共 7 项，2026-12-02 批准）
- 延后的条目：`slide-rendering.ts` 再分节、导出样式文件再拆分（受字节级基线与金测保护）
- 阻塞条目及原因：无

## 6. 文档刷新

- `docs/project-structure.md`：已于 2026-12-02 刷新——头部更新至 Phase 8（RF-047~RF-053）；目录树新增 `qr-encoder.ts`、`remote-lan.ts`、`DocAdvancedSettingsCard.vue`、`useDockInspectorState.ts`、`divider-locator.ts`、`live-slides-backfill.ts`、`usePreviewBridgeBindings.ts`、`BlockMediaLayoutCards.vue`、`BlockCodeOptionsCards.vue` 及 4 个新测试文件条目；更新精简模块行数；测试规模更新为 153 个测试文件 / 1497 项用例全绿；演进对照表扩展至 RF-053。
- `README.md`：已核对全部用户能力与文档链接，第 148 行手机遥控说明同步补充桌面端内置一键开服与 `remote-server.mjs` 双路径。
- `AGENTS.md`：保持精简，更新 `src/engine/` 内置遥控服务列表与测试套件规模（153 suites / 1497 tests）。
- 最终同步检查：`pnpm test` 全绿（153 文件 / 1497 用例，0 失败）+ `pnpm run typecheck` 0 报错 + `pnpm run build` 产物与 package.zip（22 个条目）校验通过。

## 7. 交付总结与下一步

1. Phase 8 全部 7 项重构（核心 `RF-047 ~ RF-052` + 备选 `RF-053`）均已按「测试先行 → 定向验证 → 实施重构 → 全量回归与构建校验」交付完成。
2. 延后观察项延续：`slide-rendering.ts` 再分节与双端导出样式大文件拆分继续受字节级基线与金测保护，本轮保持未动。
3. 严格遵守仓库规范，未执行 `git commit` 或 `git push`，等待用户审阅并确认验收。

---

## 附：历史已完成重构项归档（Phase 1 ~ Phase 7）

- **Phase 7 (2026-11-30 完成，RF-041 ~ RF-046)**：`block-type-predicates`、`superblock-detection`、`list-column-detection`、AST 域谓词收口、`page-layout-organizer` / `heading-scope`、`LayoutPreviewCard` / `useHoverPreviewCard` / `layout-picker-options`、`ai-config-actions`、`theme-tokens` 双端收敛 [done]
- **Phase 6 (2026-11-30 完成，RF-031 ~ RF-040)**：动效词表收口、`MotionSelector` 舞台死代码清除、`index-tree` 抽离、`note-payload`/`note-insert` 去重、`command-actions`、`layout-dom-scope`/`page-layout-actions`/`element-attr-actions`、`compile-orchestrator`/`cursor-link`、`useDocSettings`/`doc-inspector-options`、`PageMotionCards`/`PageNotesCard`、`useMotionStage`/`motion-stage-drivers` [done]
- **Phase 5 (2026-11-20 完成，RF-026 ~ RF-030)**：五大 UI 组件 Composable 解耦 [done]
- **Phase 4 (2026-11-14 完成，RF-021 ~ RF-025)**：演讲者控制台拆分、导出样式复用、超级块计算抽离、桥接与窗口管理解耦 [done]
- **Phase 3 (2026-10-25 完成，RF-016 ~ RF-020)**：Actions 领域分层、覆写查询复用、离线运行时分节、页签标题服务、`kernel.ts` 清理 [done]
- **Phase 2 (2026-10-06 完成，RF-011 ~ RF-015)**：PDF 样式剥离、Markdown 块级渲染器拆分、YAML 解析器抽离、超级块/列表扫描拆解、导入 Composable [done]
- **Phase 1 (2026-10-04 ~ 2026-10-06 完成，RF-001 ~ RF-010)**：编译编排、Inspector 面板拆解、HTML 清洗、离线 HTML 样式/运行时剥离、入口与命令注册解耦、工具出口统一 [done]
