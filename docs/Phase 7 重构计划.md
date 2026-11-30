# Phase 7 重构计划：遗留观察项收敛（RF-041~046）

## Context

refactor-plan.md 中 Phase 6（RF-031~040）已全部完成并提交，剩余遗留事项即「延后观察项」。经代码复核确认 6 个方向全部可执行，并识别出若干需要前置规避的依赖与语义细节（RF-041 三跳循环依赖防回环、RF-045 解耦 `@/main` 与禁止表单读侧误用 `getEffectiveAiConfig`、RF-046 双端字体栈实际存在 2 处漂移）。`src/export/standalone-runtime-sections/slide-rendering.ts`（1113 行，核心 `renderSlide` 主体 L169-863 约 695 行）因多处闭包耦合运行时状态且受 `tests/__fixtures__/standalone-runtime-baseline.txt` 字节级基线约束，拆分收益边际，**继续延后**并记录理由。本 Phase 按风险从低到高逐项执行：每项测试先行（先红后绿）→ 实施 → 定向测试绿 → `pnpm test` 全量 + `pnpm run typecheck` + `pnpm run build` → 回写 refactor-plan.md 执行日志 → 下一项。全程不执行 git commit/push。

## 条目明细

### RF-041 (P1, 低) list-column-scanner 纯检测半区出仓 + 谓词基建与循环依赖打断

- 新建 `src/compiler/block-type-predicates.ts`：AST 域 `node.type` 谓词单一来源（`isListContainerType` 匹配 `{l, nodelist, list}`、`isListItemType` 匹配 `{i, nodelistitem}`、`isSuperBlockType` 匹配 `{s, sb, nodesuperblock}`、`isHeadingNodeType` 匹配 `{h, nodeheading}`、`isBlockquoteType` 匹配 `{b, nodeblockquote}` 等，统一 `toLowerCase()` 规范化）。**注意**：与 `src/types/slides-protocol.ts` 的唯一规范 `isHeadingBlock`（含 `subType`/`#` Markdown 启发式）及 `markdown-utils.ts` 的 `isListItemNode` 保持职责正交，不重复实现鸭子类型启发式。
- **彻底打断 `list-column-scanner ⇄ superblock-scanner` 循环依赖**：`list-column-scanner.ts` 检测半区不仅依赖 `isSuperBlock`/`isHorizontalSuperBlock`/`getContentChildren`，还依赖 `detectSuperBlockImageLayout`（7 处）与 `extractSuperBlockWidthRatios`（1 处）；而 `superblock-scanner.ts` 底部 L332-372 是指向 `list-column-scanner.ts` 的兼容 re-export 门面。若纯检测函数继续留在 `superblock-scanner.ts`，仍会形成 `list-column-detection → superblock-scanner → list-column-scanner → list-column-detection` 三跳循环。因此同步新建 `src/compiler/superblock-detection.ts`（承载 `isHorizontalSuperBlock`/`getContentChildren`/`isImageBlock`/`extractSuperBlockWidthRatios`/`detectSuperBlockImageLayout` 纯函数，`isSuperBlock` 委托 `block-type-predicates.ts`），`superblock-scanner.ts` 保留 `scanAndTagSuperBlocks` 及全部 re-export 兼容门面，形成严格单向 DAG：`block-type-predicates` ← `superblock-detection` ← `list-column-detection` ← `list-column-scanner` ← `superblock-scanner`。
- 新建 `src/compiler/list-column-detection.ts`：搬移 8 个纯检测函数 + 5 个接口（`list-column-scanner.ts` 行 19-421，约 403 行）；守卫序言 5 处（L161/218/259/283/331 的三连 if）收口为单一谓词 `isPlainHorizontalSuperBlock(node)`（含空子块校验边界不变）；`list-column-scanner.ts` re-export 兼容，745 → ~340 行。
- 测试：新增 `tests/list-column-detection.test.ts`（守卫谓词 + 检测函数直测 + 模块无回指验证，先红后绿）；既有 `list-column-scanner.test.ts`/`layout-ratio.test.ts`/`clover-layout.test.ts`/`list-superblock-columns.test.ts` 经 re-export 零迁移。

### RF-042 (P1, 低-中) AST 域魔法字符串谓词收口

- 将 `src/` 下 AST 域约 15 处块类型硬编码判断迁移至 `block-type-predicates.ts` 谓词：
  - `slides-ast-builder.ts`（L551/621-623/917 列表容器判断）
  - `index-tree.ts`（L19-22 `isContainerRow`、L90-91 `isHeadingRow`、L100-107 `isContainerNode`；注意确认 `isContainerRow`/`isContainerNode` 原集合不含 `"list"`，评估是否保持精确等价或安全兼容）
  - `markdown-utils.ts`（`isListItemNode` L107-115 的 `type` 子判断委托 predicates，保留原不含 `"list"` 与 Markdown 前缀启发式）
  - `directive-wrapper.ts`（L408-414 局部 `isListBlock` 保留 `"item"` 别名；L416-421 局部 `isHeading` 直接复用 `slides-protocol.isHeadingBlock` 或 `isHeadingNodeType`）
  - `live-slides-importer.ts`（L552 容器递归判断 `s/l/i/b`；**注意 L656 含 `"p"` 段落回退语义，不可直接替换为纯列表谓词**）
  - `auto-splitter.ts`（L64/L113 补齐大小写规范化）
  - `superblock-transform.ts`（L56 `activeBlockType` 判定；DOM 域 `data-type`/`.list` 查询保持原样）
  - `slide-layout-renderer.ts`（L334 保留 `.children?.length || 正则` 逻辑，类型判断部分改为 `isListContainerType`）
  - `list-column-detection.ts`（RF-041 迁入的原 `list-column-scanner.ts` L68/L108 两处同步切换）
- 约束：DOM 域（`data-type`/`classList`）与 `standalone-runtime-sections/` 嵌入字符串脚本不在本项范围。
- 测试：新增 `tests/block-type-predicates.test.ts`（各谓词别名覆盖/大小写规范化/负例）。

### RF-043 (P1, 中) slides-ast-builder 深拆

- 新建 `src/compiler/page-layout-organizer.ts`：搬移页面版式组织段（L962-1133，已核实零闭包依赖，仅消费 `slides` 数组与模块级 import）为 `organizePageLayouts(slides)` + 章节编号段（L1135-1145）为 `assignChapterNumbers(slides)`。
- 新建 `src/compiler/heading-scope.ts`：heading 作用域段（L802-873 + `IHeadingScope` 接口 L60-66）参数化 `headingStack` 为 `resolveHeadingScope(headingStack, itemNode, elemAttrs, inheritedContext)` 纯函数；`headingStack` 由 `buildSlidesDocument` 持有并在 `isPageBreak(node)`（L206）时清零。
- `slides-ast-builder.ts` L51-58 兼容 re-export 层必须保留（`compiler.test.ts` / `slide-layout-renderer.ts` / `notes-actions.ts` 依赖）；1152 → ~890 行；24 个绑定 `buildSlidesDocument` 的测试文件全部为行为断言，零迁移。
- 测试：新增 `tests/page-layout-organizer.test.ts` 与 `tests/heading-scope.test.ts`（先红后绿）。

### RF-044 (P2, 中) LayoutPicker 悬停示例卡拆分

- 新建 `src/ui/components/LayoutPreviewCard.vue`（`<Teleport to="body">` 模板 L29-149 的 14 版式 mockup + scoped 样式 L509-936 随迁）、`src/ui/components/useHoverPreviewCard.ts`（定位/延迟计时器/scroll 与 resize 监听 ~145 行 composable）、`src/ui/components/layout-picker-options.ts`（`ILayoutItem` / `ILayoutGroup` 与 `layoutGroups` 纯数据出仓）。
- `LayoutPicker.vue` 937 → ~220 行，网格与事件转发（L16-18）留守，`layout-picker-feature-flags.test.ts` 锚点（`isLayoutEnabled` / `visibleLayoutGroups`）不受影响。
- 测试：`tests/layout-picker-preview.test.ts` 的 **14 个** `readFileSync` 用例按父/子/composable 分层校验迁移（其中子组件若将 `hoverLayout` prop 命名为 `layout`，对应锚点同步对齐）；新增 `tests/use-hover-preview-card.test.ts`（fake timers 延迟显隐、视口钳制定位、scroll/resize 收起）。

### RF-045 (P2, 中) AI 表单共享下沉（解耦 `@/main` 与读写分离）

- **解耦 `@/main` 依赖**：`useDocSettings.ts` 当前静态导入 `@/main`（进而拉入全量 Vue Tab/Dock 组件），而 `slides-settings.ts` 是无 Vue 挂载依赖的轻量原生面板（`tests/api-switch-integration.test.ts` 未 mock `@/main`）。调整方案：抽离纯配置写入助手模块 `src/ui/settings/ai-config-actions.ts`（提供 `saveAiConfigPatch(plugin, partial)` 与 `reportLocalAiConfig(plugin, cfg)`，零 `@/main` 依赖），`useDocSettings.ts` 扩展 `TDocAiField` 至 6 字段（含 `requestTimeoutSeconds`/`temperature`/`maxTokens` 数值规范化）并委托该助手；`slides-settings.ts` 的 `saveAiField`（L504-525）同步复用该共享写入管线。
- **读侧回退链选型修正（不可直接用 `getEffectiveAiConfig`）**：`settings.ts` 的 `getEffectiveAiConfig()`（L93-124）要求 `isAiConfigComplete`（三要素齐全）才非空，若表单渲染/`updateManagedConfig` 回显或测试连接使用它，会导致用户**部分填写的本地配置无法回显**，且测试连接需要读取输入框实时未提交值。改为在 `ai-config-actions.ts` 中提供 UI 读侧回退助手（如 `resolveFormAiConfig(managed, local)`：优先读 `managed`、缺省回退 `local` 与 `DEFAULT_AI_CONFIG`），而 `getEffectiveAiConfig()` 继续专用于运行时 AI 请求链。
- 顺手修复与收口：测试连接临时回退值 `15/0.7/10` → `DEFAULT_AI_CONFIG`（60/0.7/4096，同时保留 `testAiConnection` 底层探针固定发 `max_tokens: 1` 的行为）；`slides-settings.ts` 三个排版开关重复事件绑定（L438-466）可收口为局部 helper，并加注释说明「设置弹窗不触发热应用/重编，与 `toggleDisplaySetting` 语义不同」；视图层（`updateManagedConfig` 置灰/眼睛显隐/`data-setting-key`）不下沉。
- 测试：扩展 `tests/use-doc-settings.test.ts`（6 字段链路 + `saveAiConfigPatch`）；`api-switch-integration.test.ts` DOM 级测试零迁移。

### RF-046 (P2, 中-高) theme-tokens 双端主题收敛

- 新建 `src/export/theme-tokens.ts`：集中定义 9 套主题（`tech`/`seriph`/`apple-basic`/`swiss`/`aurora`/`luxury`/`oriental`/`chalkboard`/`blueprint`）的字体栈、`light`/`dark` 色板（`bg`/`text`/`accent` 及 standalone 扩展 CSS 变量 token）单一来源。
- **双端差异与产物不变策略明确化**：
  - 核查发现 9 套主题 `bg`/`text`/`accent` 在双端一致（`apple-basic` 在 PDF 端不使用 accent），但 **`aurora` 与 `chalkboard` 字体栈存在真实漂移**：`standalone` 包含 `"Noto Sans SC"`（L601/805），而 `pdf` 缺失（L305/375）。
  - 本项**以 `standalone` 字体栈为准统一双端**（为 PDF 端 `aurora`/`chalkboard` 补齐 `"Noto Sans SC"` 属正向中文字体回退修复），其余主题色值与单页覆写规则（`standalone` L66-178）保持完全不变；相关 9 个导出/主题测试文件（`export-styles-golden`/`themes-batch1`/`themes-batch2`/`theme-design-systems`/`pdf-template-styles` 等）应保持全绿，若仅注释或组装结构调整影响锚点则同步对齐且不降低验证强度。
- `public/slides-client/index.html` 第三副本不在本项范围（色值不变即无需同步），在 `refactor-plan.md` 记录。
- 测试：新增 `tests/theme-tokens.test.ts`（9 主题 × 明暗配对完整性、字体栈一致性、双端样式派生一致）。

## 延后维持

- `src/export/standalone-runtime-sections/slide-rendering.ts` 再分节：1113 行中 `renderSlide` 主体约 695 行受闭包状态约束无法安全拆出，且受 `tests/__fixtures__/standalone-runtime-baseline.txt` 字节级基线限制，写入 `refactor-plan.md` 延后观察项。

## 最终文档更新

- `docs/refactor-plan.md`：新增 Phase 7 条目表（RF-041~046）、执行日志逐项回写、第 5-8 节收口。
- `docs/project-structure.md`：目录树新增新模块（`block-type-predicates` / `superblock-detection` / `list-column-detection` / `page-layout-organizer` / `heading-scope` / `LayoutPreviewCard` / `useHoverPreviewCard` / `layout-picker-options` / `ai-config-actions` / `theme-tokens`）、行数与 RF 标注、测试规模更新。
- `README.md`：核对用户可见能力是否变化（预期不变，仅核对）。

## 验证

每项：定向测试文件（vitest）先红后绿 → `pnpm test` 全量（当前基线 141 文件/1436 用例，只增不破）→ `pnpm run typecheck` 0 报错 → `pnpm run build` 产物与 package.zip 校验通过。最终基线全绿后完成文档刷新。