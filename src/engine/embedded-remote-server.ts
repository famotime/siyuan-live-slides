/**
 * 宿主内置手机遥控 HTTP+SSE 服务（免命令行一键开服）
 *
 * 在思源桌面端 Electron/Node 宿主环境直接随预览按需启停本地零依赖 HTTP+SSE+QR 服务，
 * 避免用户打开终端手动启动 `node public/scripts/remote-server.mjs` 并手动抄写 IP/配对码。
 */
import { getRuntimeModule } from "./runtime-node"
import { qrEncodeText, qrModulesToSvg } from "./qr-encoder"
import {
  REMOTE_CMD_REGEX,
  scoreEmbeddedLanIp,
  getRankedLanAddresses,
  renderMobileRemoteHtml,
} from "./remote-lan"

// 保持既有对外符号导出兼容（RF-047）
export { qrEncodeText, qrModulesToSvg, scoreEmbeddedLanIp }

export interface IEmbeddedRemoteServerInfo {
  port: number
  code: string
  primaryIp: string
  lanIps: string[]
  loopbackBaseUrl: string
  lanAddr: string
  remoteUrl: string
  qrDataUri: string
}

export class EmbeddedRemoteServer {
  private server: any = null
  private info: IEmbeddedRemoteServerInfo | null = null
  private sseClients = new Set<any>()
  private heartbeats = new Set<ReturnType<typeof setInterval>>()
  private lastState: { pageIndex: number; totalPages: number; at: number } | null = null

  public isRunning(): boolean {
    return Boolean(this.server && this.info)
  }

  public getInfo(): IEmbeddedRemoteServerInfo | null {
    return this.info
  }

  public async start(preferredPort = 58970): Promise<IEmbeddedRemoteServerInfo> {
    if (this.server && this.info) {
      return this.info
    }
    const httpMod = getRuntimeModule<typeof import("node:http")>("node:http")
    const cryptoMod = getRuntimeModule<typeof import("node:crypto")>("node:crypto")
    if (!httpMod || typeof httpMod.createServer !== "function") {
      throw new Error("当前环境不支持内置遥控服务")
    }
    const pairingCode = cryptoMod?.randomInt
      ? String(cryptoMod.randomInt(0, 1000000)).padStart(6, "0")
      : String(Math.floor(Math.random() * 1000000)).padStart(6, "0")

    const sendJson = (res: any, status: number, obj: unknown) => {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store",
      })
      res.end(JSON.stringify(obj))
    }

    const readBody = (req: any): Promise<string | null> =>
      new Promise((resolve) => {
        let size = 0
        const chunks: Buffer[] = []
        req.on("data", (c: Buffer) => {
          size += c.length
          if (size > 4096) {
            resolve(null)
            req.destroy?.()
            return
          }
          chunks.push(c)
        })
        req.on("end", () => resolve(Buffer.concat(chunks).toString("utf-8")))
        req.on("error", () => resolve(null))
      })

    const broadcast = (eventName: string, payload: unknown) => {
      const chunk = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`
      for (const client of this.sseClients) {
        try {
          client.write(chunk)
        } catch {
          this.sseClients.delete(client)
        }
      }
    }

    const server = httpMod.createServer(async (req: any, res: any) => {
      const url = new URL(req.url || "/", "http://localhost")
      const pathName = decodeURIComponent(url.pathname)
      if (req.method === "OPTIONS") {
        res.writeHead(204, {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
        })
        res.end()
        return
      }

      const remoteMatch = pathName.match(/^\/r\/([0-9]{6})\/?$/)
      if (req.method === "GET" && remoteMatch) {
        if (remoteMatch[1] !== pairingCode) {
          sendJson(res, 404, { error: "配对码无效" })
          return
        }
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" })
        res.end(renderMobileRemoteHtml(pairingCode))
        return
      }

      if (req.method === "GET" && pathName === "/qr.svg") {
        const text = String(url.searchParams.get("text") || "").slice(0, 300)
        const modules = text ? qrEncodeText(text) : null
        if (!modules) {
          sendJson(res, 400, { error: "QR 文本无效或过长" })
          return
        }
        res.writeHead(200, {
          "Content-Type": "image/svg+xml; charset=utf-8",
          "Access-Control-Allow-Origin": "*",
          "Cache-Control": "no-store",
        })
        res.end(qrModulesToSvg(modules, 4))
        return
      }

      const infoMatch = pathName.match(/^\/api\/s\/([0-9]{6})\/info$/)
      if (req.method === "GET" && infoMatch) {
        if (infoMatch[1] !== pairingCode || !this.info) {
          sendJson(res, 404, { error: "配对码无效" })
          return
        }
        sendJson(res, 200, this.info)
        return
      }

      const eventsMatch = pathName.match(/^\/api\/s\/([0-9]{6})\/events$/)
      if (req.method === "GET" && eventsMatch) {
        if (eventsMatch[1] !== pairingCode) {
          sendJson(res, 404, { error: "配对码无效" })
          return
        }
        res.writeHead(200, {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-store",
          Connection: "keep-alive",
          "Access-Control-Allow-Origin": "*",
          "X-Accel-Buffering": "no",
        })
        res.write(":connected\n\n")
        this.sseClients.add(res)
        const heartbeat = setInterval(() => {
          try {
            res.write(":ping\n\n")
          } catch {
            this.sseClients.delete(res)
          }
        }, 25000)
        this.heartbeats.add(heartbeat)
        req.on("close", () => {
          clearInterval(heartbeat)
          this.heartbeats.delete(heartbeat)
          this.sseClients.delete(res)
        })
        return
      }

      const cmdMatch = pathName.match(/^\/api\/s\/([0-9]{6})\/cmd$/)
      if (req.method === "POST" && cmdMatch) {
        if (cmdMatch[1] !== pairingCode) {
          sendJson(res, 404, { error: "配对码无效" })
          return
        }
        const body = await readBody(req)
        let cmd = ""
        try {
          cmd = String((JSON.parse(body || "{}") || {}).cmd || "").trim()
        } catch {
          cmd = ""
        }
        if (!REMOTE_CMD_REGEX.test(cmd)) {
          sendJson(res, 400, { error: "不支持的指令" })
          return
        }
        broadcast("cmd", { cmd })
        sendJson(res, 200, { ok: true })
        return
      }

      const stateMatch = pathName.match(/^\/api\/s\/([0-9]{6})\/state$/)
      if (stateMatch) {
        if (stateMatch[1] !== pairingCode) {
          sendJson(res, 404, { error: "配对码无效" })
          return
        }
        if (req.method === "POST") {
          const body = await readBody(req)
          try {
            const st = JSON.parse(body || "{}") || {}
            this.lastState = {
              pageIndex: Number(st.pageIndex) || 0,
              totalPages: Number(st.totalPages) || 0,
              at: Date.now(),
            }
            broadcast("state", this.lastState)
            sendJson(res, 200, { ok: true })
          } catch {
            sendJson(res, 400, { error: "状态格式无效" })
          }
          return
        }
        sendJson(res, 200, this.lastState || {})
        return
      }

      if (req.method === "GET" && pathName === "/healthz") {
        sendJson(res, 200, { ok: true })
        return
      }

      sendJson(res, 404, { error: "not found" })
    })

    const boundPort = await new Promise<number>((resolve, reject) => {
      const tryListen = (port: number, left: number) => {
        server.removeAllListeners("error")
        server.once("error", (err: any) => {
          if (err?.code === "EADDRINUSE" && left > 0) {
            tryListen(port + 1, left - 1)
          } else {
            reject(err)
          }
        })
        server.listen(port, "0.0.0.0", () => {
          server.removeAllListeners("error")
          const addr = server.address()
          resolve(typeof addr === "object" && addr ? addr.port : port)
        })
      }
      tryListen(preferredPort, 50)
    })

    const lanIps = getRankedLanAddresses()
    const primaryIp = lanIps[0]
    const lanAddr = `${primaryIp}:${boundPort}`
    const remoteUrl = `http://${lanAddr}/r/${pairingCode}`
    const modules = qrEncodeText(remoteUrl)
    const svg = modules ? qrModulesToSvg(modules, 4) : ""
    const qrDataUri = svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : ""

    this.server = server
    this.info = {
      port: boundPort,
      code: pairingCode,
      primaryIp,
      lanIps,
      loopbackBaseUrl: `http://127.0.0.1:${boundPort}`,
      lanAddr,
      remoteUrl,
      qrDataUri,
    }
    return this.info
  }

  public stop(): void {
    for (const timer of this.heartbeats) {
      clearInterval(timer)
    }
    this.heartbeats.clear()
    for (const client of this.sseClients) {
      try {
        client.end?.()
      } catch {}
    }
    this.sseClients.clear()
    if (this.server) {
      try {
        this.server.close()
      } catch {}
      this.server = null
    }
    this.info = null
    this.lastState = null
  }
}
