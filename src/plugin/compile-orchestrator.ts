/**
 * 编译编排器（自 index.ts 抽离，RF-037）
 *
 * 职责：脏文档集合（多文档不互相覆盖）+ 消费者门闩可见性防抖 + 单飞/代际调度
 * + ws 事务块索引反查 + 编译失败限频提示。
 * 插件入口保留 public 委托方法与事件接线，编排状态全部收敛于本类。
 */

import { showMessage } from "siyuan"
import { globalDocumentCompiler } from "@/compiler/document-compiler"
import { updateDockDocument } from "@/main"
import { globalCompileConsumerGate, HIDDEN_CONSUMER_COMPILE_DELAY_MS } from "@/sync/compile-consumer-gate"
import { CompileScheduler } from "@/sync/compile-scheduler"
import type { ISlidesDocument } from "@/types/slides-protocol"

/** 自动编译防抖时长：编辑器事务停歇该时长后才向内核发起编译 */
export const AUTO_COMPILE_DEBOUNCE_MS = 150

/** 编译失败用户提示限频间隔：内核持续异常时避免每个防抖周期都弹出消息 */
export const COMPILE_ERROR_NOTIFY_INTERVAL_MS = 10_000

/** 编排器所需的宿主能力（由插件实例直接充当） */
export interface ICompileOrchestratorHost {
  currentDocId: string
  latestCompiledDoc: ISlidesDocument | null
  getActiveDocumentId(): string
  updatePreviewTabHeader(docTitle?: string, targetDocId?: string): Promise<void>
  purgeStaleDomSlidesAttrs(doc: ISlidesDocument): void
}

/**
 * 从编译模型提取全部块 ID 索引（含页分割线、正文块、备注块与 allBlockIds）
 * 用于 ws 事务块归属反查：内核广播的 transactions 不携带可靠 rootID（前端未填充），
 * 只能以最近一次编译的块索引判定事务真正触及的文档。
 */
export function buildCompiledBlockIndex(doc: ISlidesDocument): Set<string> {
  const ids = new Set<string>()
  if (doc.docId) {
    ids.add(doc.docId)
  }
  for (const slide of doc.slides || []) {
    if (slide.startBlockId) {
      ids.add(slide.startBlockId)
    }
    for (const block of slide.blocks || []) {
      if (block.id) {
        ids.add(block.id)
      }
    }
    for (const block of slide.noteBlocks || []) {
      if (block.id) {
        ids.add(block.id)
      }
    }
    for (const id of slide.allBlockIds || []) {
      if (id) {
        ids.add(id)
      }
    }
  }
  return ids
}

export class CompileOrchestrator {
  private debounceTimer: number | null = null
  /** P0 优化：脏文档集合（多文档不互相覆盖） */
  public readonly dirtyDocs = new Set<string>()
  /** 最近一次编译成功的块索引：ws 事务归属反查用 */
  private compiledBlockIndex = new Set<string>()
  private lastCompileErrorNotifyAt = 0
  private compileScheduler = new CompileScheduler()

  constructor(private host: ICompileOrchestratorHost) {}

  /**
   * 反查 ws 事务真正触及的文档 id
   *
   * 内核广播的 transactions 携带的 Operation.rootID 前端未可靠填充（app/src 未赋值，
   * kernel/model/transaction.go 亦注明"思源内部暂时没有用到"），无法直接读取；
   * 改用最近一次编译成功的块索引判定事务块归属，未命中（尚未编译过的文档）时回退当前文档。
   */
  resolveAffectedDocId(data: any): string {
    const ops: Array<{ id?: string }> = []
    if (Array.isArray(data?.data)) {
      for (const tx of data.data) {
        if (Array.isArray(tx?.doOperations)) {
          ops.push(...tx.doOperations)
        }
      }
    }
    if (ops.length === 0) {
      return ""
    }
    if (this.compiledBlockIndex.size > 0 && ops.some(op => op?.id && this.compiledBlockIndex.has(op.id))) {
      return this.host.latestCompiledDoc?.docId || ""
    }
    return ""
  }

  /**
   * 登记脏文档并排程一次自动编译（消费者不可见时仅登记，不发请求）
   *
   * 脏文档采用集合而非单槽：多文档交替编辑（分屏/固定预览）时不会互相覆盖，
   * 修复单键 dirtyDocId 在高频切文档时的丢更新缺陷（FSM-1 在插件层的回归）。
   */
  markCompileDirty(docId?: string) {
    const target = docId || this.host.currentDocId || this.host.getActiveDocumentId()
    if (!target) return
    // 首次编译阶段 currentDocId 可能为空：此处补齐，避免后续结果因 id 缺失被判定为过期
    if (!this.host.currentDocId) {
      this.host.currentDocId = target
    }
    this.dirtyDocs.add(target)
    this.scheduleDirtyCompile()
  }

  /**
   * 排程脏文档编译：消费者可见性决定延迟
   * - 消费者全部关闭（none）：只保留脏标记，不发请求
   * - 消费者被宿主隐藏（hidden）：有界低频编译，保证同步不会长时间停摆
   * - 消费者可见（visible）：编辑器静默 AUTO_COMPILE_DEBOUNCE_MS 后编译
   */
  private scheduleDirtyCompile(delay: number = AUTO_COMPILE_DEBOUNCE_MS) {
    if (this.debounceTimer) {
      window.clearTimeout(this.debounceTimer)
      this.debounceTimer = null
    }
    if (this.dirtyDocs.size === 0) return

    const visibility = globalCompileConsumerGate.getVisibility()
    if (visibility === "none") {
      // 预览页签与 Dock 均已关闭：只保留脏标记，待消费者重新挂载时补跑
      return
    }
    const effectiveDelay = visibility === "visible" ? delay : Math.max(delay, HIDDEN_CONSUMER_COMPILE_DELAY_MS)

    this.debounceTimer = window.setTimeout(() => {
      this.debounceTimer = null
      // 快照后清空集合再逐个编译：批量文档经调度器单飞合并，杜绝单槽覆盖丢更新
      const docs = Array.from(this.dirtyDocs)
      this.dirtyDocs.clear()
      for (const docId of docs) {
        void this.compileDocument(docId, { reason: "auto" })
      }
    }, effectiveDelay)
  }

  /**
   * 消费者重新可见（预览页签/Dock 挂载、窗口恢复可见）时立即补跑积压编译
   */
  flushDirtyCompile() {
    if (this.dirtyDocs.size === 0) return
    this.scheduleDirtyCompile(0)
  }

  /**
   * 编译指定文档为即现模型，推送给 Dock 与预览页签
   *
   * @param targetDocId 目标文档 id，缺省取当前文档
   * @param options.reason "auto" 表示由编辑器事件驱动，需要经过消费者门闩与单飞合并；
   *                       "explicit"（默认）表示用户显式发起（命令、刷新按钮、设置变更），不受门闩限制
   */
  async compileDocument(
    targetDocId?: string,
    options?: { reason?: "auto" | "explicit" },
  ): Promise<void> {
    const host = this.host
    const reason = options?.reason ?? "explicit"
    let docId = targetDocId || host.currentDocId
    if (!docId) {
      const inferredId = host.getActiveDocumentId()
      if (inferredId) {
        host.currentDocId = inferredId
        docId = inferredId
      } else {
        return
      }
    }

    // P0-1：自动编译在消费者全部关闭时只登记脏文档，不向内核发起请求
    if (reason === "auto" && globalCompileConsumerGate.getVisibility() === "none") {
      this.dirtyDocs.add(docId)
      return
    }

    // P0-3：单飞合并——已有编译在执行时只登记最新待编译文档，杜绝编译重叠叠加
    const generation = this.compileScheduler.tryBegin(docId)
    if (generation === null) {
      return
    }
    this.dirtyDocs.delete(docId)

    try {
      const slidesDoc = await globalDocumentCompiler.compile(docId)
      // P0-3：代际校验——期间有更新的编译请求时丢弃过期结果；
      // 仅当明确知道用户已切到其它文档时（currentDocId 非空且不一致）才不回写，避免首编译阶段空 id 导致结果被误丢
      const docSwitchedAway = Boolean(host.currentDocId) && docId !== host.currentDocId
      if (!this.compileScheduler.isStale(generation) && !docSwitchedAway) {
        if (!host.currentDocId) {
          host.currentDocId = docId
        }
        host.latestCompiledDoc = slidesDoc
        this.compiledBlockIndex = buildCompiledBlockIndex(slidesDoc)
        updateDockDocument(slidesDoc, docId)
        void host.updatePreviewTabHeader("", docId)

        // 全量巡检并清除 Protyle 编辑区中的陈旧/残留即现 DOM 属性与角标
        host.purgeStaleDomSlidesAttrs(slidesDoc)
      }
    } catch (err) {
      // 编译失败必须保留 lastGoodDoc（编译器已改为上抛而非返回空文档兜底），
      // 并以限频方式提示用户，避免内核持续异常时每个防抖周期都弹消息
      console.error("[SiYuanLiveSlides] Failed to compile document:", err)
      const now = Date.now()
      if (now - this.lastCompileErrorNotifyAt > COMPILE_ERROR_NOTIFY_INTERVAL_MS) {
        this.lastCompileErrorNotifyAt = now
        showMessage("演示文档编译失败，已保留上次成功的预览结果", 4000)
      }
    } finally {
      const pendingBatch = this.compileScheduler.finishBatch()
      const pendingDocId = pendingBatch.length > 0 ? pendingBatch[0] : this.compileScheduler.finish()
      // 补跑被合并的请求：重新走脏标记与防抖，保证全部待编译文档均不遗漏，且"编辑器静默后才编译"
      if (pendingDocId) {
        this.markCompileDirty(pendingDocId)
      }
      for (let i = 1; i < pendingBatch.length; i++) {
        this.markCompileDirty(pendingBatch[i])
      }
    }
  }

  /** 卸载时重置全部调度状态（定时器/单飞代际/脏集合） */
  reset() {
    if (this.debounceTimer) {
      window.clearTimeout(this.debounceTimer)
      this.debounceTimer = null
    }
    this.compileScheduler.reset()
    this.dirtyDocs.clear()
    this.compiledBlockIndex = new Set()
    this.lastCompileErrorNotifyAt = 0
  }
}
