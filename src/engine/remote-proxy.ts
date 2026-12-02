/**
 * 宿主 Node.js 手机遥控代理客户端
 *
 * 解决思源桌面端（https://127.0.0.1:<port>）内置沙箱直连局域网 HTTP 遥控服务时触发浏览器
 * Mixed Content 拦截及 <img> 自动升级 HTTPS 导致二维码破损与指令流受阻的问题。
 * 在 Electron/Node 宿主环境存在时通过 node:http 直连遥控服务，并通过 postMessage 将
 * cmd/status/qrDataUri 转发至沙箱；纯浏览器环境自动返回 false 由前端降级直连。
 */
import { getRuntimeModule } from "./runtime-node"

export interface IRemoteProxyEvent {
  type: "open" | "error" | "cmd" | "qr"
  cmd?: string
  qrDataUri?: string
  remoteUrl?: string
  message?: string
}

export interface IRemoteProxyConnectOptions {
  baseUrl: string
  code: string
  qrUrl?: string
}

interface INodeHttpLike {
  request: (urlOrOptions: any, optionsOrCb?: any, cb?: any) => any
}

export function getNodeHttpModule(protocol?: string): INodeHttpLike | undefined {
  const isHttps = String(protocol || "").toLowerCase() === "https:"
  return getRuntimeModule<INodeHttpLike>(isHttps ? "node:https" : "node:http")
}

export function hasNodeRemoteHttp(): boolean {
  return Boolean(getNodeHttpModule("http:"))
}

function shouldUpgradeToLanQr(baseUrl: string): boolean {
  try {
    const parsed = new URL(baseUrl)
    const host = parsed.hostname
    return host === "127.0.0.1" || host === "localhost" || /^198\.(18|19)\./.test(host)
  } catch {
    return false
  }
}

export class RemoteProxyClient {
  private readonly onEvent: (ev: IRemoteProxyEvent) => void
  private sseReq: { destroy?: () => void } | null = null
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private active = false
  private baseUrl = ""
  private code = ""
  private qrUrl = ""

  constructor(onEvent: (ev: IRemoteProxyEvent) => void) {
    this.onEvent = onEvent
  }

  public connect(options: IRemoteProxyConnectOptions): void {
    const cleanBase = String(options.baseUrl || "").trim().replace(/\/+$/, "")
    const cleanCode = String(options.code || "").trim()
    if (!cleanBase || !/^[0-9]{6}$/.test(cleanCode)) {
      this.onEvent({ type: "error", message: "请输入服务地址与 6 位配对码" })
      return
    }
    this.disconnect(false)
    this.active = true
    this.baseUrl = cleanBase
    this.code = cleanCode
    this.qrUrl = String(options.qrUrl || `${cleanBase}/r/${cleanCode}`)
    this.openSseStream()
    void this.fetchQrAndInfo()
  }

  public disconnect(notify = false): void {
    this.active = false
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.sseReq && typeof this.sseReq.destroy === "function") {
      try {
        this.sseReq.destroy()
      } catch {}
    }
    this.sseReq = null
    if (notify) {
      this.onEvent({ type: "error", message: "未连接" })
    }
  }

  public sendState(pageIndex: number, totalPages: number): void {
    if (!this.active || !this.baseUrl || !this.code) return
    void this.requestText(`${this.baseUrl}/api/s/${this.code}/state`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pageIndex, totalPages }),
    }).catch(() => {})
  }

  private openSseStream(): void {
    if (!this.active || !this.baseUrl || !this.code) return
    let parsed: URL
    try {
      parsed = new URL(`${this.baseUrl}/api/s/${this.code}/events`)
    } catch {
      this.onEvent({ type: "error", message: "服务地址格式无效" })
      return
    }
    const httpMod = getNodeHttpModule(parsed.protocol)
    if (!httpMod) {
      this.onEvent({ type: "error", message: "当前环境不支持 Node 网络代理" })
      return
    }

    let buffer = ""
    const req = httpMod.request(
      parsed.toString(),
      {
        method: "GET",
        headers: { Accept: "text/event-stream", "Cache-Control": "no-cache" },
      },
      (res: any) => {
        const status = Number(res?.statusCode || 0)
        if (status !== 200) {
          res?.resume?.()
          const msg = status === 404 ? "配对码无效或服务已重启" : `连接失败 (HTTP ${status})`
          this.onEvent({ type: "error", message: msg })
          if (status !== 404) {
            this.scheduleReconnect()
          } else {
            this.active = false
          }
          return
        }

        this.onEvent({ type: "open" })
        res.setEncoding?.("utf8")
        res.on("data", (chunk: string) => {
          buffer += String(chunk || "")
          const frames = buffer.split(/\r?\n\r?\n/)
          buffer = frames.pop() || ""
          for (const frame of frames) {
            this.parseSseFrame(frame)
          }
        })
        res.on("end", () => {
          if (!this.active) return
          this.onEvent({ type: "error", message: "连接中断，自动重连中…" })
          this.scheduleReconnect()
        })
      },
    )

    req.on("error", () => {
      if (!this.active) return
      this.onEvent({ type: "error", message: "连接失败，自动重试中…" })
      this.scheduleReconnect()
    })
    req.end()
    this.sseReq = req
  }

  private parseSseFrame(frame: string): void {
    let eventName = "message"
    const dataLines: string[] = []
    for (const line of frame.split(/\r?\n/)) {
      if (!line || line.startsWith(":")) continue
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim()
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim())
      }
    }
    if (eventName === "cmd" && dataLines.length > 0) {
      try {
        const payload = JSON.parse(dataLines.join("\n"))
        if (payload && payload.cmd) {
          this.onEvent({ type: "cmd", cmd: String(payload.cmd) })
        }
      } catch {}
    }
  }

  private scheduleReconnect(): void {
    if (!this.active || this.reconnectTimer !== null) return
    if (this.sseReq && typeof this.sseReq.destroy === "function") {
      try {
        this.sseReq.destroy()
      } catch {}
    }
    this.sseReq = null
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      this.openSseStream()
    }, 3000)
  }

  private async fetchQrAndInfo(): Promise<void> {
    if (!this.active || !this.baseUrl || !this.code) return
    let targetQrUrl = this.qrUrl
    try {
      if (shouldUpgradeToLanQr(this.baseUrl)) {
        const infoRes = await this.requestText(`${this.baseUrl}/api/s/${this.code}/info`, { method: "GET" })
        if (infoRes.status === 200) {
          const parsed = JSON.parse(infoRes.body || "{}")
          if (parsed && typeof parsed.remoteUrl === "string" && parsed.remoteUrl) {
            targetQrUrl = parsed.remoteUrl
          }
        }
      }
    } catch {}

    if (!this.active) return
    try {
      const qrEndpoint = `${this.baseUrl}/qr.svg?text=${encodeURIComponent(targetQrUrl)}`
      const qrRes = await this.requestText(qrEndpoint, { method: "GET" })
      if (this.active && qrRes.status === 200 && qrRes.body.includes("<svg")) {
        const qrDataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrRes.body)}`
        this.onEvent({ type: "qr", remoteUrl: targetQrUrl, qrDataUri })
      }
    } catch {}
  }

  private requestText(
    urlStr: string,
    opts: { method: string; headers?: Record<string, string>; body?: string },
  ): Promise<{ status: number; body: string }> {
    return new Promise((resolve, reject) => {
      let parsed: URL
      try {
        parsed = new URL(urlStr)
      } catch (err) {
        reject(err)
        return
      }
      const httpMod = getNodeHttpModule(parsed.protocol)
      if (!httpMod) {
        reject(new Error("Node http module unavailable"))
        return
      }
      const headers = { ...(opts.headers || {}) }
      if (opts.body !== undefined) {
        headers["Content-Length"] = String(Buffer.byteLength(opts.body, "utf8"))
      }
      const req = httpMod.request(
        parsed.toString(),
        { method: opts.method, headers, timeout: 4000 },
        (res: any) => {
          const chunks: string[] = []
          res.setEncoding?.("utf8")
          res.on("data", (chunk: string) => chunks.push(String(chunk || "")))
          res.on("end", () => resolve({ status: Number(res?.statusCode || 0), body: chunks.join("") }))
        },
      )
      req.on("timeout", () => {
        try {
          req.destroy()
        } catch {}
        reject(new Error("Request timeout"))
      })
      req.on("error", reject)
      if (opts.body !== undefined) req.write(opts.body)
      req.end()
    })
  }
}
