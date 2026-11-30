# 重构计划

## 1. 项目快照

- 生成日期：2026-11-30（Phase 6）
- 范围：SiYuan Live Slides 插件全仓库 (`d:\MyCodingProjects\siyuan-live-slides`)
- 当前工程规模：134 个测试文件 / 1376 项测试（全绿）；`src/` 合计约 4.28 万行
- 基线验证（2026-11-30）：
  - `pnpm test` → **134 passed (134 文件)，1376 passed (1376 测试)，0 失败**，基线全绿，无需隔离修复
- 背景与演进：
  - Phase 1~5（RF-001~RF-030）均已圆满交付；Phase 5（2026-11-20）完成五大 UI 组件 Composable 解耦
  - 此后 v1.5.3 发布 + 演示效果增强 P0/P1/P2 三批次（40+ 提交）：入场动效扩至 13 种、转场 10 种、stagger 交错入场、statement/chapter/versus 版式、主题库扩至 9 套、动态背景/Ken Burns、3D 视差、CSS Motion Path、odo/marquee、SVG draw、手机遥控、页面隐藏、元素对齐
  - 功能冲刺沉淀出三类新债（本轮分析证实）：
    1. **动效词表多处定义且已漂移**：`types/slides-protocol.ts` 的 `TSlideAnimType` 漏了已上线的 `odo`/`marquee`（真实缺陷）；`feature-flags.ts` 同一词表三重定义（类型联合 + effects 字面量 + KEYS 数组）；`BlockInspectorSection.vue` 内联 4 组档位数组；`useBlockMotionSection.ts` 硬编码 Tab 路由数组
    2. **MotionSelector.vue 试播舞台死代码**：全仓库唯一使用点固定传 `:hide-stage="true"`，舞台模板/脚本/scoped 样式约 280 行永不渲染；与 `index.scss` 第 15 节双份实现且已漂移（scoped 副本缺 draw）
    3. **入口与动作层重复**：`index.ts` 编译编排约 230 行内联 + 光标联动两个 handler 存在逐行重复；`notes-actions.ts` callout 模板 5 处、插入定位 3 处逐字重复；`command-registry.ts` docId 兜底解析 4 处重复；`layout-actions.ts` 页面作用域搜索/父级联重复
- 目标：
  1. 收口动效词表至单一来源并修复 `TSlideAnimType` 漂移；
  2. 清除 MotionSelector 死代码；
  3. 编译器 `document-compiler` 抽离已直测的纯函数半区（index-tree）；
  4. 消除动作层（notes/command/layout）三处高频重复并拆分 layout-actions；
  5. 抽离 `index.ts` 编译编排与光标联动，消除重复 handler；
  6. 收口 `DocInspectorSection` 配置 handler 与数据清单；
  7. 刷新 `docs/project-structure.md` 与 `README.md`。

## 2. 架构与模块分析

| 模块 | 关键文件 | 当前职责 | 主要痛点 | 测试覆盖情况 |
| --- | --- | --- | --- | --- |
| 动效词表与功能开关 | `src/feature-flags/feature-flags.ts` (363)、`src/types/slides-protocol.ts`、`src/ui/components/motion-presets.ts` (134) | 动效/版式构建期开关与词表真源 | `TSlideAnimType`（protocol L406-412）缺 `odo`/`marquee`；feature-flags 内部三重定义（L96-122 类型联合 / L202-238 effects 字面量 / L244-273 KEYS 数组）；BlockInspectorSection 内联档位 `[8000,12000,16000]` 等 4 组（L434/557/576/594）；useBlockMotionSection 硬编码 Tab 路由（L132/143/145/174/177/193/196）；`MOTION_PATH_PRESETS` 在 protocol 与 UI 分离 | `motion-stage-coverage.test.ts`（按注册表动态断言，重构友好）、`motion-selector.test.ts` (67 expect)、`feature-flags.test.ts`、`animation-feature-flags.test.ts`、`odo-marquee.test.ts`（含源码字符串断言需迁移） |
| 动效选择器 | `src/ui/components/MotionSelector.vue` (676) | 动效网格 + 参数选择器 + 试播舞台 | 唯一使用点 BlockInspectorSection L357-364 固定 `:hide-stage="true"` → 舞台模板 L5-39、舞台脚本 L143-163、scoped 舞台样式 L207-429 共约 280 行**永不渲染**；且与 `index.scss:1693-2100` 双份实现已漂移（缺 draw）；网格样式与 index.scss 同类名重复定义 | `motion-selector.test.ts`（import defined + 预设数据校验，67 expect，无挂载） |
| 块级动效 Composable | `src/ui/components/useBlockMotionSection.ts` (549) | 动效解析(~115)/payload 组装(~166)/试播舞台(~160) | 试播舞台段（stagePlayKey、countup RAF、typewriter 步进、舞台样式、徽章）为可独立领域；解析与组装耦合紧不建议强拆 | `use-block-motion-section.test.ts` (82 expect 绑定返回 API 名)、`visual-motion-grid.test.ts` (52)、`odo-marquee.test.ts` 对源码字符串断言 |
| 页面 Inspector | `src/ui/components/PageInspectorSection.vue` (1115: 模板 800/脚本 117/样式 194) | 12 张配置卡片 | 脚本已薄（Phase 5 产物），价值全在模板：交错入场/动态背景/视差/卡片风格四卡（~220 行）与提词卡（85 行+194 行样式）可整卡抽离；「转为超级块」按钮与 BlockInspector 逐字重复 | `page-inspector-sections-card.test.ts` (18)、`page-hide.test.ts`、`inspector-tooltips-ux.test.ts` (41)、`columns-manual-count-ux.test.ts` (17)、`doc-global-actions-ui.test.ts` 均 readFileSync 本组件断言 |
| 文档 Inspector | `src/ui/components/DocInspectorSection.vue` (808: 模板 532/脚本 275) | 主题/背景/AI/web serve/显示开关 | AI 三 handler 仅字段名不同（3×12 行复制体）；显示开关三 handler 同构（~45 行重复）；`themeOptions` (47 行) + `presetBackgrounds` (56 行) 纯数据内嵌；与 `slides-settings.ts` 是同一配置的第二套 UI | `doc-advanced-settings.test.ts` (30)、`doc-inspector-feature-flags.test.ts` (6)、`doc-global-actions-ui.test.ts` (30) 读源码断言 |
| 插件入口 | `src/index.ts` (789) | 生命周期 + 编译编排 + 光标联动 | 编译编排内联约 230 行（dirtyDocs/单飞/门闩/可见性补跑/块索引反查/resolveAffectedDocId）；`onEditorClick`(580-628) 与 `onSelectionChange`(633-691) 文档头分支逐行重复（~130 行可合并） | `compile-dirty-batch.test.ts`（eventBus 对称正则扫 index.ts 源码）、`compile-p0-optimization.test.ts` (~15 条字符串)、`compile-p1-attr-cache.test.ts` — 迁移量最大的一项 |
| 命令注册 | `src/plugin/command-registry.ts` (343) | 13 个命令注册与回调 | docId 兜底解析 `document.querySelector(...)` 4 处逐字重复；AI 提词（60 行）与图片导出（47 行）巨型 execute 内联体 | `command-registry.test.ts`（mock host 数 13 命令，保注册数即免迁移）、`bridge-handshake-export-guard.test.ts:123` TOCTOU 顺序断言需随文件迁移 |
| 版式/元素动作 | `src/ui/dock/actions/layout-actions.ts` (741) | 视频/图片角色/元素指令/分页/clover/文档级动画 | 超级块作用域搜索三连判断在 3 处重复（369-451/463-491）；父列表项级联重复 2 处（108-118/305-314）；clover 单函数 175 行 | `inspector-actions-domains.test.ts` (475 行) 与 `image-layout-single-source.test.ts` 均经 `createLayoutActions` 门面调用，**保门面签名即零迁移** |
| 备注动作 | `src/ui/dock/actions/notes-actions.ts` (569) | 备注转换/插入/文档级操作 | callout 模板 `> [!NOTE] 💡 演讲备注` 拼接 5 处；「插入下页起始块之前/末块之后/追加文档尾」三段式定位 3 处逐字重复（64-78/228-245/292-311） | 经 `INotesActions` 门面绑定，**保签名即零迁移** |
| 编译编排 | `src/compiler/document-compiler.ts` (724) | 索引建树 + override 缓存 + compile() 编排 | `analyzeIndexContent`+`buildBlockTreeFromIndex`+谓词（~170 行）为**已直测纯函数**，可整块出仓；另有 4 份近似行→节点映射器、2 份 IAL+override 合并逻辑 | `compile-p1-index-tree.test.ts` 直接 import 纯函数（保导出路径即可）、`document-compiler.test.ts`、`compile-dirty-batch` 等 |
| 列表分栏扫描 (观察) | `src/compiler/list-column-scanner.ts` (745) | 纯检测半区（8 函数 ~410 行）+ 有状态打标（310 行） | 守卫序言重复 5 次；纯检测半区可低成本出仓，本期列为备选 | `list-column-scanner.test.ts`、`layout-ratio.test.ts`、`clover-layout.test.ts` |
| AST 构建器 (观察) | `src/compiler/slides-ast-builder.ts` (1152, Phase 5 后 +173) | 巨型 `buildSlidesDocument`（1076 行单函数闭包） | 24 个测试文件绑定；可抽 page-layout-organizer(~172)/chapter-numbering(~11)/heading-scope(~90)，但闭包捕获 `currentPage` 可变状态，侵入风险高 | 24 个测试套件全方位覆盖，本轮保持观察 |
| 导出运行时/样式 (观察) | `standalone-runtime-sections/slide-rendering.ts` (1112)、`standalone-template-styles.ts` (1759) + `pdf-template-styles.ts` (1413) | 放映端渲染/双端样式 | slide-rendering 可再分 3 节但有**字节级一致基线**承诺；双端样式 219 条声明完全相同、9 套主题双份定义，收敛需重写金测锚点（`export-styles-golden`/`themes-batch*`），收益大但风险高 | 金测以注释锚点与色值断言，本轮保持观察 |

## 3. 按优先级排序的重构待办

| ID | 优先级 | 模块/场景 | 涉及文件 | 重构目标 | 风险等级 | 重构前测试清单 | 文档影响 | 状态 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| RF-031 | P0 | 动效词表收口与漂移修复 | `src/types/slides-protocol.ts`<br>`src/feature-flags/feature-flags.ts`<br>`src/ui/components/motion-presets.ts`<br>`src/ui/components/BlockInspectorSection.vue`<br>`src/ui/components/useBlockMotionSection.ts` | 1. `TSlideAnimType` 补齐 `odo`/`marquee`（修复真实漂移）；<br>2. feature-flags 由 `ENTRANCE/EMPHASIS/TEXT_EFFECT_KEYS` 数组派生类型联合与 effects 字面量类型，消除三重定义；<br>3. BlockInspectorSection 4 组内联档位（marquee/countup/typewriter/odo）收口至 `motion-presets.ts`（`*_DURATION_OPTIONS` 常量）；<br>4. useBlockMotionSection 硬编码 Tab 路由改为 import `EMPHASIS_EFFECT_KEYS`/`TEXT_EFFECT_KEYS`；<br>5. 行为零变化（纯数据来源收口 + 类型补齐） | 低 | - [x] `feature-flags.test.ts`、`animation-feature-flags.test.ts` 全绿（FEATURE_FLAGS JSON 形状不变）；<br>- [x] `motion-selector.test.ts` (67 expect 预设数据) 全绿；<br>- [x] `motion-stage-coverage.test.ts`（注册表动态断言）全绿；<br>- [x] `odo-marquee.test.ts` / `visual-motion-grid.test.ts` 源码断言随数组迁移同步更新；<br>- [x] 全量 `pnpm test` + `pnpm run build` | `docs/project-structure.md`：词表真源说明 | done |
| RF-032 | P0 | MotionSelector 试播舞台死代码清除 | `src/ui/components/MotionSelector.vue`<br>`src/ui/components/BlockInspectorSection.vue` | 1. 删除永不渲染的舞台模板（L5-39）、舞台脚本（stagePlayKey/replayLiveStage/stageSampleStyle + watch，L143-163）、scoped 舞台样式（L207-429）；<br>2. 移除随之失去意义的 `hide-stage` prop 及 BlockInspectorSection 处的 `:hide-stage="true"` 传递；<br>3. 保留网格 + 参数选择器职责与其样式（网格样式本轮不动，避免级联变化）；<br>4. 组件 676 → 约 420 行 | 低 | - [x] `motion-selector.test.ts` 全绿（新增 RF-032 死代码守护断言，先红后绿）；<br>- [x] `block-inspector-ux.test.ts`、`visual-motion-grid.test.ts`、`odo-marquee.test.ts`、`motion-stage-coverage.test.ts`、`inspector-tooltips-ux.test.ts` 全绿；<br>- [x] 全量 `pnpm test` + `pnpm run build` | `docs/project-structure.md`：MotionSelector 职责说明更新 | done |
| RF-033 | P1 | document-compiler 索引建树纯函数抽离 | `src/compiler/document-compiler.ts`<br>新建 `src/compiler/index-tree.ts` | 1. 搬移 `analyzeIndexContent`、`buildBlockTreeFromIndex`、`isContainerRow`、`isHeadingRow`、`isContainerNode` 及配套接口（约 170 行）至 `index-tree.ts`；<br>2. `document-compiler.ts` re-export 保持既有 import 路径兼容，主体 724 → 约 560 行；<br>3. 不触碰 compile() 编排主体与 override 缓存 | 低 | - [x] `compile-p1-index-tree.test.ts`（直测两纯函数，import 路径经 re-export 兼容）全绿；<br>- [x] `document-compiler.test.ts`、`compile-dirty-batch.test.ts`、`override-lifecycle.test.ts`、`inspector-page-overrides.test.ts`、`compile-p0-optimization.test.ts`、`compile-p1-attr-cache.test.ts` 全绿；<br>- [x] 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | `docs/project-structure.md`：compiler 模块清单 | done |
| RF-034 | P1 | 备注动作模板与插入定位去重 | `src/ui/dock/actions/notes-actions.ts`<br>新建 `src/ui/dock/actions/note-payload.ts`<br>新建 `src/ui/dock/actions/note-insert.ts` | 1. 抽 callout 模板拼接（5 处重复）至 `note-payload.ts`；<br>2. 抽「下页起始块之前/末块之后/文档尾」三段式插入定位（3 处逐字重复）至 `note-insert.ts`；<br>3. `INotesActions` 门面签名不变，569 → 约 470 行 | 低 | - [x] `inspector-actions-domains.test.ts`（门面绑定）全绿零迁移；<br>- [x] 新增 `note-payload.test.ts`（模板逐字节回归锚点）与 `note-insert.test.ts`（三段式定位 + 属性标记）共 9 用例先红后绿；<br>- [x] `inspector-actions.test.ts`、`notes-normalizer.test.ts` 全绿 + 全量 `pnpm test` + typecheck + build | `docs/project-structure.md`：dock actions 清单 | done |
| RF-035 | P1 | 命令注册 docId 收口与巨型动作抽离 | `src/plugin/command-registry.ts`<br>新建 `src/plugin/command-actions/ai-notes.ts`<br>新建 `src/plugin/command-actions/export-images.ts` | 1. 抽 `resolveCurrentDocId(plugin)` 助手消除 4 处逐字重复的 docId 兜底解析；<br>2. AI 提词 execute 体（60 行）与图片导出 execute 体（47 行）抽至 `command-actions/`，导出图片的 TOCTOU 守卫时序保持原样迁移；<br>3. 13 个命令注册数与 langKey 不变，343 → 约 270 行 | 低-中 | - [x] `command-registry.test.ts`（13 命令统计）全绿零迁移；<br>- [x] `bridge-handshake-export-guard.test.ts` TOCTOU 断言目标迁移至 `command-actions/export-images.ts`（验证强度保持）；<br>- [x] 新增 `command-actions.test.ts`（docId 兜底解析 3 + AI 提词动作 4 + 图片导出动作 4，含 TOCTOU 重入守卫行为验证）；<br>- [x] 全量 `pnpm test` + typecheck + build | `docs/project-structure.md`：plugin 模块清单 | done |
| RF-036 | P1 | layout-actions 拆分与作用域助手去重 | `src/ui/dock/actions/layout-actions.ts`<br>新建 `src/ui/dock/actions/page-layout-actions.ts`<br>新建 `src/ui/dock/actions/element-attr-actions.ts` | 1. 抽「页面作用域元素搜索 + 父列表项级联」两个共享助手，消除 3 处作用域搜索重复与 2 处父级联重复（约 -60 行）；<br>2. clover/重置宽度/图片角色/syncPageImageLayout（~350 行）拆至 `page-layout-actions.ts`；元素指令×8（~130 行）拆至 `element-attr-actions.ts`；<br>3. `createLayoutActions` 门面返回签名不变，主文件 741 → 约 300 行 | 中 | - [x] `inspector-actions-domains.test.ts` (475 行门面测试) 全绿零迁移；<br>- [x] 新增 `layout-dom-scope.test.ts`（锚点推导/作用域枚举/超级块查找/父列表项查找 11 用例）；<br>- [x] `image-layout-single-source.test.ts`、`list-superblock-columns.test.ts`、`inspector-superblock-detector.test.ts` 全绿 + 全量 `pnpm test` + typecheck + build | `docs/project-structure.md`：dock actions 清单 | done |
| RF-037 | P1 | 插件入口编译编排与光标联动抽离 | `src/index.ts`<br>新建 `src/plugin/compile-orchestrator.ts`<br>新建 `src/sync/cursor-link.ts` | 1. 抽编译编排（dirtyDocs 集合/单飞调度/消费者门闩/可见性补跑/块索引反查/resolveAffectedDocId，约 230 行）至 `compile-orchestrator.ts`；<br>2. 合并 `onEditorClick`/`onSelectionChange` 逐行重复的文档头判定与光标状态机（约 130 行）至 `cursor-link.ts`；<br>3. index.ts 789 → 约 450-500 行；eventBus on/off 对称性与匿名闭包禁令约束保持 | 中-高 | - [x] `compile-dirty-batch.test.ts` eventBus 对称正则断言保持于 index.ts（事件接线留驻）；脏集合访问迁移至 `compileOrchestrator.dirtyDocs`；<br>- [x] `compile-p0-optimization.test.ts` 门闩/单飞/补跑断言随实现迁移至 compile-orchestrator（验证强度保持，autoPaths 改为入口+编排器合并统计）；<br>- [x] `compile-p1-attr-cache.test.ts` 节流接线断言保持；<br>- [x] 新增 `cursor-link.test.ts`（点击/选区双路联动 9 用例，含 FSM-2 锁定与 cancelled 守卫）；<br>- [x] 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | `docs/project-structure.md`：入口与 plugin 模块说明 | done |
| RF-038 | P2 | DocInspector 配置 handler 收口与数据出仓 | `src/ui/components/DocInspectorSection.vue`<br>新建 `src/ui/components/useDocSettings.ts`<br>新建 `src/ui/components/doc-inspector-options.ts` | 1. AI 三 handler（仅字段名不同）收口为 `updateAiField(field, val)`，`reportLocalAiConfig` 一并纳入 `useDocSettings.ts`；<br>2. 三个同构显示开关 handler 收口为 `toggleDisplaySetting(key, enabled)`，web serve 两 handler 同通道纳入；<br>3. `themeOptions`(47 行)+`presetBackgrounds`(56 行) 纯数据出仓至 `doc-inspector-options.ts`；<br>4. `getBgPreviewStyle` 无重复不单独抽离，脚本 275 → 约 125 行 | 低-中 | - [x] 新增 `use-doc-settings.test.ts`（AI 收口/显示开关/web serve/回退链 8 用例先红后绿）；<br>- [x] `doc-advanced-settings.test.ts`（onAi* 命名保留于组件薄委托）零迁移全绿；<br>- [x] `normalize-headings-hot-apply` / `themes-batch1` / `themes-batch2` / `theme-design-systems` 数据与热应用断言随实现迁移至 useDocSettings.ts 与 doc-inspector-options.ts；<br>- [x] `doc-inspector-feature-flags` / `doc-global-actions-ui` / `transition-and-theme` / `inspector-tooltips-ux` 全绿 + 全量 `pnpm test` + typecheck + build | `docs/project-structure.md`：components 清单 | done |

**备选条目**（本轮默认不执行，批准时可追加）：

| ID | 优先级 | 模块/场景 | 涉及文件 | 重构目标 | 风险等级 | 状态 |
| --- | --- | --- | --- | --- | --- | --- |
| RF-039 | P2 | PageInspector 模板拆卡 | `PageInspectorSection.vue`<br>新建 `PageMotionCards.vue`、`PageNotesCard.vue` | 交错入场/动态背景/视差/卡片风格四卡（~220 行）与提词卡（85 行 + 194 行样式）整卡抽离，1115 → 633 行 + 两个子卡组件；6 个测试文件断言目标迁移/分层校验 | 中 | done |
| RF-040 | P2 | 动效试播舞台 Composable 拆分 | `useBlockMotionSection.ts`<br>新建 `useMotionStage.ts`、`motion-stage-drivers.ts` | 舞台段（~160 行：stagePlayKey/countup RAF/typewriter 步进/样式/徽章）出仓，countup 缓动与 typewriter 步进提为可单测纯函数；`use-block-motion-section.test.ts` (82 expect) 与 visual-motion-grid/odo-marquee 源码断言需迁移 | 中 | done |

### Phase 7 遗留观察项收敛（RF-041~046）

| ID | 优先级 | 模块/场景 | 涉及文件 | 重构目标 | 风险等级 | 状态 |
| --- | --- | --- | --- | --- | --- | --- |
| RF-041 | P1 | list-column-scanner 纯检测半区出仓与谓词基建 | 新建 `block-type-predicates.ts`、`superblock-detection.ts`、`list-column-detection.ts`<br>`list-column-scanner.ts`、`superblock-scanner.ts` | 纯检测半区出仓并收口 5 处三连守卫为 `isPlainHorizontalSuperBlock`，下沉 `superblock-detection.ts` 形成严格单向 DAG 打断循环依赖，保留 re-export 兼容 | 低 | done |
| RF-042 | P1 | AST 域魔法字符串谓词收口 | `block-type-predicates.ts`、AST 域 ~15 处调用点 | 将 AST 域 `"l"/"NodeList"/"list"` 等硬编码类型判断收口至 `block-type-predicates.ts`，保留不同语义边界 | 低-中 | done |
| RF-043 | P1 | slides-ast-builder 深拆 | `slides-ast-builder.ts`、新建 `page-layout-organizer.ts`、`heading-scope.ts` | 搬移版式组织/章节编号与参数化 `headingStack` 作用域解析 | 中 | done |
| RF-044 | P2 | LayoutPicker 悬停示例卡拆分 | `LayoutPicker.vue`、新建 `LayoutPreviewCard.vue`、`useHoverPreviewCard.ts`、`layout-picker-options.ts` | 拆分 14 版式悬停卡片、定时器定位 composable 与选项数据 | 中 | done |
| RF-045 | P2 | AI 表单共享下沉 | 新建 `ai-config-actions.ts`、`useDocSettings.ts`、`slides-settings.ts` | 解耦 `@/main` 抽离 6 字段写入管线与 UI 读侧回退，修正测试连接回退常量 | 中 | done |
| RF-046 | P2 | theme-tokens 双端主题收敛 | 新建 `theme-tokens.ts`、`standalone-template-styles.ts`、`pdf-template-styles.ts` | 统一 9 套主题色板与字体栈单一来源，补齐 PDF 端 `aurora`/`chalkboard` 缺失字体 | 中-高 | done |

**延后观察项**（本轮不动，理由与条件）：
- `src/export/standalone-runtime-sections/slide-rendering.ts`（1113 行）再分节：核心 `renderSlide` 主体约 695 行（L169-863）与辅助段深度共享闭合状态（`slideData`/`allSlides`/`currentIdx`/`el` 等），且受 `tests/__fixtures__/standalone-runtime-baseline.txt` 字节级基线限制，继续延后。

优先级说明：
- `P0`：价值和风险都最高，优先执行（RF-031 词表收口含真实缺陷修复、RF-032 死代码清除）
- `P1`：中等风险或中等价值，放在 P0 之后（RF-033~RF-037，按风险从低到高排序）
- `P2`：低风险清理项，最后执行（RF-038）

状态说明：`pending` / `in_progress` / `done` / `blocked`

## 4. 执行日志

| ID | 开始日期 | 结束日期 | 验证命令 | 结果 | 已刷新文档 | 备注 |
| --- | --- | --- | --- | --- | --- | --- |
| 基线 | 2026-11-30 | 2026-11-30 | `pnpm test` | 134 passed (134 文件)，1376 passed (1376 测试)，0 失败 | — | 基线全绿，无需隔离修复 |
| RF-031 | 2026-11-30 | 2026-11-30 | `pnpm test`（10 个动效/开关定向文件 99 用例）+ 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | pass（全量 134 文件/1377 用例全绿，typecheck 0 报错，build 产物校验通过） | （完成时统一刷新） | 测试先行：odo-marquee.test.ts 新增 3 项断言（词表收口/协议漂移/档位收口）先红后绿；ENTRANCE/EMPHASIS/TEXT_EFFECT_KEYS 改为 as const 单一来源并派生类型；TSlideAnimType 补齐 odo/marquee；4 组档位收口至 motion-presets；Tab 路由与效果链改引 KEYS |
| RF-032 | 2026-11-30 | 2026-11-30 | `pnpm test`（6 个定向文件 54 用例）+ 全量 `pnpm test` + `pnpm run build` | pass（全量 134 文件/1378 用例全绿，build 产物校验通过） | （完成时统一刷新） | motion-selector.test.ts 新增死代码守护断言（先红后绿）；删除 MotionSelector 永不渲染的舞台模板/脚本/样式约 260 行，移除 hideStage prop 与调用方 `:hide-stage` 传递；组件 676 → 384 行 |
| RF-033 | 2026-11-30 | 2026-11-30 | `pnpm test`（7 个定向文件 79 用例）+ 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | pass（全量 134 文件/1378 用例全绿，typecheck 0 报错，build 产物校验通过） | （完成时统一刷新） | 新建 src/compiler/index-tree.ts（isContainerRow/isHeadingRow 私有，analyzeIndexContent/buildBlockTreeFromIndex/isContainerNode 导出，约 220 行）；document-compiler 删除内联定义并 re-export 兼容既有 import 路径；typecheck 捕获并移除 isSuperBlock 冗余导入；document-compiler 724 → 约 500 行 |
| RF-034 | 2026-11-30 | 2026-11-30 | `pnpm test`（5 个定向文件 58 用例）+ 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | pass（全量 136 文件/1387 用例全绿，typecheck 0 报错，build 产物校验通过） | （完成时统一刷新） | 新建 note-payload.ts（callout 模板单一来源，25 行）与 note-insert.ts（三段式插入定位 + ATTR_ELEM_NOTE 标记，60 行）；notes-actions 5 处模板拼接与 3 处插入定位去重，569 → 530 行；INotesActions 门面签名不变，既有领域测试零迁移 |
| RF-035 | 2026-11-30 | 2026-11-30 | `pnpm test`（3 个定向文件 22 用例）+ 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | pass（全量 137 文件/1398 用例全绿，typecheck 0 报错，build 产物校验通过） | （完成时统一刷新） | 新建 command-actions/doc-id.ts（resolveCurrentDocId 收口 4 处 DOM 兜底探测）、ai-notes.ts（65 行）、export-images.ts（51 行，TOCTOU 置位时序原样保持）；AI 提词 callout 模板复用 note-payload.buildNoteCalloutMarkdown；13 命令注册数不变；command-registry 343 → 230 行；TOCTOU 源码守护测试随文件迁移 |
| RF-036 | 2026-11-30 | 2026-11-30 | `pnpm test`（6 个定向文件 94 用例）+ 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | pass（全量 138 文件/1409 用例全绿，typecheck 0 报错，build 产物校验通过） | （完成时统一刷新） | 新建 layout-dom-scope.ts（resolvePageScopeAnchorId/collectPageScopeElements/findFirstSuperBlockInScope/findParentListItemId，消除 3 处作用域枚举与 2 处父级联重复）、page-layout-actions.ts（373 行：图片角色/配图同步/宽度重置/clover）、element-attr-actions.ts（180 行：元素指令×8 + 批量清除）；createLayoutActions 门面签名不变，主文件 741 → 205 行；Node.DOCUMENT_POSITION_FOLLOWING 改用等值局部常量以脱离 DOM 环境耦合 |
| RF-037 | 2026-11-30 | 2026-11-30 | `pnpm test`（6 个定向文件 71 用例）+ 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | pass（全量 139 文件/1418 用例全绿，typecheck 0 报错，build 产物校验通过） | （完成时统一刷新） | 新建 plugin/compile-orchestrator.ts（脏集合/门闩防抖/单飞代际/块索引反查/失败限频，243 行）与 sync/cursor-link.ts（合并 onEditorClick/onSelectionChange 重复对为共享文档头切换 + 块落点管线，151 行）；插件保留事件接线/字段状态/public 委托，activeCursorBlockId 等字段留驻满足行为测试；Node.ELEMENT_NODE 用字面量比较；index.ts 789 → 524 行；unload 保留 globalCompileConsumerGate.clear() 与门闩断言一致 |
| RF-038 | 2026-11-30 | 2026-11-30 | `pnpm test`（6 个定向文件 32 用例）+ 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | pass（全量 140 文件/1426 用例全绿，typecheck 0 报错，build 产物校验通过） | （完成时统一刷新） | 新建 useDocSettings.ts（updateAiField/toggleDisplaySetting/toggleWebServe/updateWebServeUrl 收口，91 行）与 doc-inspector-options.ts（themeOptions+presetBackgrounds 数据出仓，112 行）；组件保留 onAi*/onToggle* 命名薄委托以稳住既有断言，props/emit 前置消除 TDZ 隐患；脚本 275 → 约 120 行，组件 808 → 643 行 |
| RF-039 | 2026-11-30 | 2026-11-30 | `pnpm test`（11 个定向文件 130 用例）+ 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | pass（全量 140 文件/1428 用例全绿，typecheck 0 报错，build 产物校验通过） | （完成时统一刷新） | 新建 PageMotionCards.vue（交错入场/动态背景/视差/卡片风格四卡，269 行）与 PageNotesCard.vue（提词卡 + 194 行专属样式，297 行）；父组件以挂载点 + 事件转发承载，DockView 接口不变；「页面动效」分区标题与转场卡留守；提词卡 notePreviewSnippet 一并出仓；结构测试改为父/子分层校验 |
| RF-040 | 2026-11-30 | 2026-11-30 | `pnpm test`（7 个定向文件 100 用例）+ 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | pass（全量 141 文件/1436 用例全绿，typecheck 0 报错，build 产物校验通过） | （完成时统一刷新） | 新建 motion-stage-drivers.ts（countup easeOutExpo 帧值/typewriter 文本预处理/步进间隔纯函数，39 行）与 useMotionStage.ts（stagePlayKey 驱动/RAF 与定时器编排/样式与徽章文案，203 行，getter 注入宿主派生状态）；useBlockMotionSection 返回清单经展开保持 API 键名不变，既有 82 项行为测试零迁移；odo-marquee 舞台徽章断言迁移至 useMotionStage；主文件 549 → 398 行 |
| RF-041 | 2026-11-30 | 2026-11-30 | `pnpm exec vitest run`（6 个定向文件 99 用例）+ 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | pass（全量 142 文件/1443 用例全绿，typecheck 0 报错，build 产物校验通过） | （完成时统一刷新） | 新建 block-type-predicates.ts、superblock-detection.ts（下沉超级块纯检测，消除三跳循环依赖）、list-column-detection.ts（搬移 8 纯检测函数 + 5 接口，收口 5 处三连守卫为 isPlainHorizontalSuperBlock）；list-column-scanner 与 superblock-scanner 保留 re-export 兼容；新增 list-column-detection.test.ts（7 用例，先红后绿） |
| RF-042 | 2026-11-30 | 2026-11-30 | `pnpm exec vitest run`（5 个定向文件 46 用例）+ 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | pass（全量 143 文件/1448 用例全绿，typecheck 0 报错，build 产物校验通过） | （完成时统一刷新） | 将 slides-ast-builder/index-tree/markdown-utils/directive-wrapper/live-slides-importer/auto-splitter/superblock-transform/slide-layout-renderer 等 AST 域类型判断收口至 block-type-predicates；保留 live-slides-importer "p" 段落容错、directive-wrapper "item" 别名与 DOM 域查询原行为；新增 block-type-predicates.test.ts（5 用例，先红后绿） |
| RF-043 | 2026-11-30 | 2026-11-30 | `pnpm exec vitest run`（5 个定向文件 53 用例）+ 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | pass（全量 145 文件/1453 用例全绿，typecheck 0 报错，build 产物校验通过） | （完成时统一刷新） | 新建 page-layout-organizer.ts（organizePageLayouts + assignChapterNumbers）与 heading-scope.ts（resolveHeadingScope 参数化 headingStack）；slides-ast-builder 保留 51-58 兼容 re-export 层，24 个绑定测试零迁移；新增 page-layout-organizer.test.ts（3 用例）与 heading-scope.test.ts（2 用例），先红后绿 |
| RF-044 | 2026-11-30 | 2026-11-30 | `pnpm exec vitest run`（5 个定向文件 33 用例）+ 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | pass（全量 146 文件/1456 用例全绿，typecheck 0 报错，build 产物校验通过） | （完成时统一刷新） | 新建 LayoutPreviewCard.vue（14 版式 mockup + scoped 样式）、useHoverPreviewCard.ts（250ms/90ms 延迟与视口钳制定位）、layout-picker-options.ts（layoutGroups 数据）；LayoutPicker 937 → ~160 行；layout-picker-preview 与 layout-icons 改为父/子/数据分层校验；新增 use-hover-preview-card.test.ts（3 用例，fake timers，先红后绿） |
| RF-045 | 2026-11-30 | 2026-11-30 | `pnpm exec vitest run`（4 个定向文件 49 用例）+ 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | pass（全量 146 文件/1458 用例全绿，typecheck 0 报错，build 产物校验通过） | （完成时统一刷新） | 新建 ai-config-actions.ts（无 @/main 依赖，提供 saveAiConfigPatch/reportLocalAiConfig/resolveFormAiConfig）；useDocSettings 扩展至 6 字段并委托共享写入；slides-settings 复用共享读写、修复测试连接回退 15/0.7/10 → DEFAULT_AI_CONFIG、收口 3 处排版开关并加注语义差异；use-doc-settings.test.ts 新增 2 用例（先红后绿） |
| RF-046 | 2026-11-30 | 2026-11-30 | `pnpm exec vitest run`（9 个定向文件 71 用例）+ 全量 `pnpm test` + `pnpm run typecheck` + `pnpm run build` | pass（全量 147 文件/1461 用例全绿，typecheck 0 报错，build 产物校验通过） | （完成时统一刷新） | 新建 src/export/theme-tokens.ts（9 主题 × 明暗色板 + 字体栈单一来源 + 双端 CSS 构建器）；standalone-template-styles（1759→1357）与 pdf-template-styles（1413→1282）改为派生拼装，顺便为 PDF 端 aurora/chalkboard 补齐 Noto Sans SC 字体；既有导出金测/主题测试零迁移全绿；新增 theme-tokens.test.ts（3 用例，先红后绿） |

## 5. 决策与确认

- 用户批准的条目：**Phase 6 全部 10 项（RF-031~040）** 与 **Phase 7 全部 6 项（RF-041~046）**
- 延后的条目：`src/export/standalone-runtime-sections/slide-rendering.ts`（1113 行）再分节（核心 `renderSlide` 主体约 695 行耦合闭包状态，且受 `tests/__fixtures__/standalone-runtime-baseline.txt` 字节级基线限制）
- `public/slides-client/index.html` 第三副本不在 RF-046 范围（色值未变动，无需同步）
- 阻塞条目及原因：无

## 6. 文档刷新

- `docs/project-structure.md`：已于 2026-11-30 刷新——头部更新至 Phase 7（RF-041~RF-046）；目录树新增 `block-type-predicates.ts`、`superblock-detection.ts`、`list-column-detection.ts`、`page-layout-organizer.ts`、`heading-scope.ts`、`theme-tokens.ts`、`LayoutPreviewCard.vue`、`useHoverPreviewCard.ts`、`layout-picker-options.ts`、`ai-config-actions.ts` 及 6 个新测试文件条目；更新精简模块行数与 RF 标注；测试规模更新为 147 个测试文件 / 1461 项用例全绿；演进对照表扩展至 RF-046。
- `README.md`：核对后无需变更——README 仅描述用户可见能力与设计理念，Phase 7 全部 6 项重构均为内部解耦/去重/单一来源收敛（1461 项自动化测试全绿验证），未改变用户可见行为。
- 最终同步检查：`pnpm test` 全绿（147 文件/1461 用例，0 失败）+ `pnpm run typecheck` 0 报错 + `pnpm run build` 产物与 package.zip（22 个条目）校验通过。

## 7. 交付总结

Phase 6（RF-031~040）与 Phase 7（RF-041~046）已全部遵循测试先行原则交付：
- **Phase 7 新增 10 个领域模块**：`block-type-predicates` / `superblock-detection` / `list-column-detection` / `page-layout-organizer` / `heading-scope` / `LayoutPreviewCard` / `useHoverPreviewCard` / `layout-picker-options` / `ai-config-actions` / `theme-tokens`，新增 6 个新测试文件 + 扩展 1 个测试文件（共 +25 项新增用例）；
- **消除循环依赖与双端漂移**：彻底打断 `list-column-scanner ⇄ superblock-scanner` 循环依赖形成严格 DAG；补齐 PDF 端 `aurora`/`chalkboard` 缺失的 `"Noto Sans SC"` 字体；收口 AST 域 ~15 处块类型硬编码；解耦 `@/main` 实现设置弹窗与 Dock 检查器共享 AI 6 字段写入；
- **Phase 7 核心大文件精简**：`superblock-scanner` 372→124、`list-column-scanner` 745→374、`slides-ast-builder` 1152→897、`LayoutPicker` 937→219、`slides-settings` 554→515、`standalone-template-styles` 1759→1357、`pdf-template-styles` 1413→1282；
- **最终基线**：**147 个测试文件 / 1461 项用例全绿（0 失败）**、`pnpm run typecheck` 0 报错、`pnpm run build` 产物与 `package.zip` 校验通过。
严格遵守仓库规范，未执行 `git commit` 或 `git push`。

## 8. 下一步

1. 等待用户审查与验收 Phase 7 交付。
2. 延后观察项延续：`src/export/standalone-runtime-sections/slide-rendering.ts` 再分节（仅当未来放开字节级基线或重构离线播放器渲染引擎时一并评估）；`public/slides-client/index.html` 主题第三副本按需对齐。
3. 块类型谓词、版式组织、主题 token 与 AI 配置读写均已收敛至单一来源，后续增量演进按新分层维护即可。

## 9. 原「下一步」（计划批准期内容，已执行完毕）

1. 等待用户按条目 ID 批准本轮范围（核心 RF-031~038 + 备选 RF-039/040）——已于 2026-11-30 获批全部 10 项。
2. 按 P0 → P1 → P2 顺序逐项执行，每项测试先行、定向测试 → 实施 → 定向测试 → 全量回归——已全部完成。
3. 全部获批条目 done 后刷新 `docs/project-structure.md` 与 `README.md`，并在本计划回写文档刷新记录——已完成。

---

## 附：历史已完成重构项归档

### Phase 5 (2026-11-20 完成，细节见 git 历史)
- [x] **RF-026** (P0): 块级动效 Inspector 领域解耦（`useBlockMotionSection.ts`、`useBlockSlotSection.ts`，1245→810 行）[done]
- [x] **RF-027** (P1): Dock 主视图重复块查找消除（`useActiveBlockState.ts`）[done]
- [x] **RF-028** (P1): 预览页签导出编排与 peek 状态解耦（`usePreviewExport.ts`、`usePeekDrawerState.ts`）[done]
- [x] **RF-029** (P2): 页面 Inspector 蒙版/分栏比例领域抽离（`usePageMaskControls.ts`、`usePageColumnRatio.ts`、`column-ratio.ts`）[done]
- [x] **RF-030** (P2): Peek 微型浏览器控制解耦（`peek-webview-utils.ts`、`useWebviewPeekControls.ts`）[done]

### Phase 4 (2026-11-14 完成)
- [x] **RF-021** (P0): 演讲者控制台巨石组件解耦拆分 [done]
- [x] **RF-022** (P0): 导出样式层解耦与公共规则复用 [done]
- [x] **RF-023** (P1): Inspector 主视图超级块计算逻辑抽离 [done]
- [x] **RF-024** (P1): 插件入口外部服务桥接与窗口管理解耦 [done]
- [x] **RF-025** (P2): 修复构建期版式开关单测断言对齐 [done]

### Phase 3 (2026-10-25 完成)
- [x] **RF-016** (P0): Inspector Actions 按领域分层拆分 [done]
- [x] **RF-017** (P0): Dock 视图重复覆写查询消除与状态瘦身 [done]
- [x] **RF-018** (P1): 离线播放器运行时分节拆分 [done]
- [x] **RF-019** (P1): 插件入口抽离预览页签标题服务 [done]
- [x] **RF-020** (P2): 内核 API 死代码清理与 `kernel.ts` 移除 [done]

### Phase 2 (2026-10-06 完成)
- [x] **RF-011** (P0): 剥离 PDF 导出器内联打印样式表 [done]
- [x] **RF-012** (P0): 拆解超千行 Markdown 块级渲染器 [done]
- [x] **RF-013** (P1): 抽离 YAML 解析器与代码切片展开器 [done]
- [x] **RF-014** (P1): 拆解超级块扫描器，剥离多栏列表扫描 [done]
- [x] **RF-015** (P2): 抽取 Slidev 导入弹窗业务为 Composable [done]

### Phase 1 (2026-10-04 ~ 2026-10-06 完成)
- [x] **RF-001** (P0): 抽离文档编译编排服务 [done]
- [x] **RF-002** (P0): 拆解超千行 Inspector 演示配置面板 [done]
- [x] **RF-003** (P1): 抽离 Slidev 导入器中的 HTML 清洗模块 [done]
- [x] **RF-004** (P1): 统一并复用导出模块中的 Markdown 块级渲染器 [done]
- [x] **RF-005** (P2): 清理遗留模板死代码与孤立组件 [done]
- [x] **RF-006** (P0): 剥离单文件 HTML 导出器海量样式与运行时 [done]
- [x] **RF-007** (P0): 拆解入口类，解耦命令注册器与光标/DOM 同步协调器 [done]
- [x] **RF-008** (P1): 抽离 Inspector 面板底层 API 编排与操作 Actions [done]
- [x] **RF-009** (P1): 拆分 AST 构建器中的指令与动效包装工具函数 [done]
- [x] **RF-010** (P2): 统一跨域通用工具导出与类型规范清理 [done]
