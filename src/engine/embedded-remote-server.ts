/**
 * 宿主内置手机遥控 HTTP+SSE 服务（免命令行一键开服）
 *
 * 在思源桌面端 Electron/Node 宿主环境直接随预览按需启停本地零依赖 HTTP+SSE+QR 服务，
 * 避免用户打开终端手动启动 `node public/scripts/remote-server.mjs` 并手动抄写 IP/配对码。
 */
import { getRuntimeModule } from "./runtime-node"

const QR_TOTAL_CODEWORDS = [-1, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346]
const QR_EC_PER_BLOCK: Record<"L" | "M", number[]> = {
  L: [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18],
  M: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26],
}
const QR_NUM_BLOCKS: Record<"L" | "M", number[]> = {
  L: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4],
  M: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5],
}
const QR_ALIGNMENT_POS: number[][] = [
  [-1],
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
]

const GF_EXP = new Array<number>(512)
const GF_LOG = new Array<number>(256)
;(function initGf() {
  let x = 1
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x
    GF_LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255]
})()

function gfMul(a: number, b: number): number {
  return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]]
}

function rsGenerator(deg: number): number[] {
  let poly = [1]
  for (let i = 0; i < deg; i++) {
    const next = new Array<number>(poly.length + 1).fill(0)
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= gfMul(poly[j], GF_EXP[i])
      next[j + 1] ^= poly[j]
    }
    poly = next
  }
  return poly.reverse()
}

function rsRemainder(data: number[], deg: number): number[] {
  const divisor = rsGenerator(deg)
  const buf = new Array<number>(data.length + deg).fill(0)
  for (let i = 0; i < data.length; i++) buf[i] = data[i]
  for (let i = 0; i < data.length; i++) {
    const factor = buf[i]
    if (factor === 0) continue
    for (let j = 1; j < divisor.length; j++) buf[i + j] ^= gfMul(divisor[j], factor)
  }
  return buf.slice(data.length)
}

function qrEncodeSegments(dataBytes: number[], version: number, ecl: "L" | "M"): number[] {
  const bits: number[] = []
  const pushBits = (val: number, n: number) => {
    for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1)
  }
  pushBits(0b0100, 4)
  pushBits(dataBytes.length, version >= 10 ? 16 : 8)
  for (const b of dataBytes) pushBits(b, 8)
  const totalDataCodewords = QR_TOTAL_CODEWORDS[version] - QR_EC_PER_BLOCK[ecl][version] * QR_NUM_BLOCKS[ecl][version]
  const capacityBits = totalDataCodewords * 8
  for (let i = 0; i < 4 && bits.length < capacityBits; i++) bits.push(0)
  while (bits.length % 8 !== 0) bits.push(0)
  const codewords: number[] = []
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j]
    codewords.push(b)
  }
  for (let pad = 0xec; codewords.length < totalDataCodewords; pad ^= 0xec ^ 0x11) codewords.push(pad)

  const numBlocks = QR_NUM_BLOCKS[ecl][version]
  const shortLen = Math.floor(codewords.length / numBlocks)
  const blocks: { data: number[]; ec: number[] }[] = []
  for (let i = 0; i < numBlocks; i++) {
    const len = shortLen + (i < codewords.length % numBlocks ? 1 : 0)
    const off = blocks.reduce((acc, blk) => acc + blk.data.length, 0)
    blocks.push({ data: codewords.slice(off, off + len), ec: [] })
  }
  const ecLen = QR_EC_PER_BLOCK[ecl][version]
  for (const blk of blocks) blk.ec = rsRemainder(blk.data, ecLen)
  const maxDataLen = Math.max(...blocks.map(b => b.data.length))
  const out: number[] = []
  for (let i = 0; i < maxDataLen; i++) for (const blk of blocks) if (i < blk.data.length) out.push(blk.data[i])
  for (let i = 0; i < ecLen; i++) for (const blk of blocks) out.push(blk.ec[i])
  return out
}

function qrFormatBits(ecl: "L" | "M", mask: number): number {
  const eclBits = ecl === "L" ? 1 : 0
  const data = (eclBits << 3) | mask
  let rem = data
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537)
  return ((data << 10) | rem) ^ 0x5412
}

function qrBuildMatrix(finalCodewords: number[], version: number, ecl: "L" | "M", mask: number): boolean[][] {
  const size = 17 + 4 * version
  const modules = Array.from({ length: size }, () => new Array<boolean>(size).fill(false))
  const isFunction = Array.from({ length: size }, () => new Array<boolean>(size).fill(false))
  const setFn = (x: number, y: number, dark: boolean) => {
    if (x < 0 || x >= size || y < 0 || y >= size) return
    modules[y][x] = dark
    isFunction[y][x] = true
  }
  const drawFinder = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy))
        setFn(cx + dx, cy + dy, dist !== 2 && dist !== 4)
      }
    }
  }
  drawFinder(3, 3)
  drawFinder(size - 4, 3)
  drawFinder(3, size - 4)
  for (let i = 8; i < size - 8; i++) {
    const dark = i % 2 === 0
    if (!isFunction[6][i]) setFn(i, 6, dark)
    if (!isFunction[i][6]) setFn(6, i, dark)
  }
  const pos = QR_ALIGNMENT_POS[version]
  for (let i = 0; i < pos.length; i++) {
    for (let j = 0; j < pos.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) continue
      const cy = pos[i]
      const cx = pos[j]
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          setFn(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
        }
      }
    }
  }
  const fmt = qrFormatBits(ecl, mask)
  const bit = (i: number) => ((fmt >>> i) & 1) !== 0
  for (let i = 0; i <= 5; i++) setFn(8, i, bit(i))
  setFn(8, 7, bit(6))
  setFn(8, 8, bit(7))
  setFn(7, 8, bit(8))
  for (let i = 9; i < 15; i++) setFn(14 - i, 8, bit(i))
  for (let i = 0; i < 8; i++) setFn(size - 1 - i, 8, bit(i))
  for (let i = 8; i < 15; i++) setFn(8, size - 15 + i, bit(i))
  setFn(8, size - 8, true)
  if (version >= 7) {
    let rem = version
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25)
    const vbits = (version << 12) | rem
    for (let i = 0; i < 18; i++) {
      const b = ((vbits >>> i) & 1) !== 0
      const a = size - 11 + (i % 3)
      const c = Math.floor(i / 3)
      setFn(a, c, b)
      setFn(c, a, b)
    }
  }
  let bi = 0
  const totalBits = finalCodewords.length * 8
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j
        const upward = ((right + 1) & 2) === 0
        const y = upward ? size - 1 - vert : vert
        if (!isFunction[y][x]) {
          modules[y][x] = bi < totalBits && ((finalCodewords[bi >>> 3] >>> (7 - (bi & 7))) & 1) !== 0
          bi++
        }
      }
    }
  }
  const maskApplies = (x: number, y: number): boolean => {
    switch (mask) {
      case 0: return (x + y) % 2 === 0
      case 1: return y % 2 === 0
      case 2: return x % 3 === 0
      case 3: return (x + y) % 3 === 0
      case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0
      case 5: return ((x * y) % 2) + ((x * y) % 3) === 0
      case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0
      default: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0
    }
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!isFunction[y][x] && maskApplies(x, y)) modules[y][x] = !modules[y][x]
    }
  }
  return modules
}

function qrPenalty(modules: boolean[][]): number {
  const size = modules.length
  let result = 0
  for (let y = 0; y < size; y++) {
    let run = 1
    for (let x = 1; x < size; x++) {
      if (modules[y][x] === modules[y][x - 1]) {
        run++
        if (run === 5) result += 3
        else if (run > 5) result += 1
      } else run = 1
    }
  }
  for (let x = 0; x < size; x++) {
    let run = 1
    for (let y = 1; y < size; y++) {
      if (modules[y][x] === modules[y - 1][x]) {
        run++
        if (run === 5) result += 3
        else if (run > 5) result += 1
      } else run = 1
    }
  }
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      const c = modules[y][x]
      if (c === modules[y][x + 1] && c === modules[y + 1][x] && c === modules[y + 1][x + 1]) result += 3
    }
  }
  let dark = 0
  for (const row of modules) for (const cell of row) if (cell) dark++
  const total = size * size
  const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 10
  return result + Math.max(0, k) * 10
}

export function qrEncodeText(text: string): boolean[][] | null {
  const dataBytes = Array.from(new TextEncoder().encode(text))
  for (let version = 1; version <= 10; version++) {
    for (const ecl of ["M", "L"] as const) {
      const totalData = QR_TOTAL_CODEWORDS[version] - QR_EC_PER_BLOCK[ecl][version] * QR_NUM_BLOCKS[ecl][version]
      const overheadBits = 4 + (version >= 10 ? 16 : 8)
      const capacityBytes = Math.floor((totalData * 8 - overheadBits) / 8)
      if (dataBytes.length > capacityBytes) continue
      const codewords = qrEncodeSegments(dataBytes, version, ecl)
      let best: boolean[][] | null = null
      let bestPenalty = Infinity
      for (let mask = 0; mask < 8; mask++) {
        const modules = qrBuildMatrix(codewords, version, ecl, mask)
        const p = qrPenalty(modules)
        if (p < bestPenalty) {
          bestPenalty = p
          best = modules
        }
      }
      return best
    }
  }
  return null
}

export function qrModulesToSvg(modules: boolean[][], scale = 4): string {
  const size = modules.length
  const quiet = 4
  const dim = (size + quiet * 2) * scale
  const pathParts: string[] = []
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (modules[y][x]) {
        pathParts.push(`M${(x + quiet) * scale},${(y + quiet) * scale}h${scale}v${scale}h-${scale}z`)
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="${dim}" height="${dim}" shape-rendering="crispEdges"><rect width="${dim}" height="${dim}" fill="#ffffff"/><path d="${pathParts.join("")}" fill="#000000"/></svg>`
}

const VIRTUAL_IFACE_RE = /vethernet|vmware|virtualbox|vbox|wsl|hyper-v|docker|podman|tun|tap|clash|mihomo|sing-box|utun|tailscale|zerotier|wireguard|bridge|npcap|vpn/i

export function scoreEmbeddedLanIp(ifaceName: string, ip: string): number {
  let score = 0
  if (VIRTUAL_IFACE_RE.test(String(ifaceName || ""))) score += 1000
  if (/^198\.(18|19)\./.test(ip) || /^169\.254\./.test(ip) || /^100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\./.test(ip)) {
    score += 1000
  } else if (/^192\.168\./.test(ip)) {
    score += 0
  } else if (/^10\./.test(ip)) {
    score += 10
  } else if (/^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(ip)) {
    score += /^172\.17\./.test(ip) ? 500 : 20
  } else {
    score += 30
  }
  return score
}

function getRankedLanAddresses(): string[] {
  const osMod = getRuntimeModule<typeof import("node:os")>("node:os")
  if (!osMod || typeof osMod.networkInterfaces !== "function") return ["127.0.0.1"]
  const ifaces = osMod.networkInterfaces()
  const list: { ip: string; score: number }[] = []
  for (const name of Object.keys(ifaces)) {
    for (const info of ifaces[name] || []) {
      if (info && info.family === "IPv4" && !info.internal) {
        list.push({ ip: info.address, score: scoreEmbeddedLanIp(name, info.address) })
      }
    }
  }
  list.sort((a, b) => a.score - b.score)
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of list) {
    if (!seen.has(item.ip)) {
      seen.add(item.ip)
      out.push(item.ip)
    }
  }
  return out.length > 0 ? out : ["127.0.0.1"]
}

function renderMobileRemoteHtml(code: string): string {
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title>放映遥控器 ${code}</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
  body { margin: 0; font-family: system-ui, sans-serif; background: #16181d; color: #f1f5f9; display: flex; flex-direction: column; min-height: 100vh; }
  header { padding: 14px 16px 8px; text-align: center; }
  header h1 { margin: 0; font-size: 15px; font-weight: 600; }
  #state-line { margin-top: 6px; font-size: 13px; color: #94a3b8; font-variant-numeric: tabular-nums; }
  #conn { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #ef4444; margin-right: 6px; vertical-align: middle; }
  #conn.ok { background: #22c55e; }
  main { flex: 1; display: flex; flex-direction: column; gap: 14px; padding: 14px 16px 28px; max-width: 480px; width: 100%; margin: 0 auto; }
  .row { display: flex; gap: 12px; }
  button { flex: 1; appearance: none; border: 1px solid #2e3440; border-radius: 14px; background: #23272f; color: #f1f5f9; font-size: 17px; font-weight: 600; padding: 22px 0; cursor: pointer; }
  button:active { background: #313845; }
  button.accent { background: #1d4ed8; border-color: #1d4ed8; }
  button.warn { color: #fca5a5; }
  .jump { display: flex; gap: 10px; align-items: center; }
  .jump input { flex: 1; height: 48px; border-radius: 12px; border: 1px solid #2e3440; background: #1b1f26; color: #f1f5f9; font-size: 16px; text-align: center; }
  .hint { text-align: center; font-size: 12px; color: #64748b; margin-top: 6px; }
</style>
</head>
<body>
<header>
  <h1><span id="conn"></span>放映遥控器</h1>
  <div id="state-line">等待放映页接入 · 配对码 ${code}</div>
</header>
<main>
  <div class="row">
    <button id="btn-prev">◀ 上一页</button>
    <button id="btn-next" class="accent">下一页 ▶</button>
  </div>
  <div class="jump">
    <input id="jump-input" type="number" min="1" inputmode="numeric" placeholder="页码">
    <button id="btn-jump" style="flex: 0 0 96px;">跳转</button>
  </div>
  <div class="row">
    <button id="btn-black" class="warn">黑屏</button>
    <button id="btn-white" class="warn">白屏</button>
  </div>
  <button id="btn-exit">退出黑白屏</button>
  <div class="hint">指令仅控制放映翻页与遮罩，无任何写入操作</div>
</main>
<script>
  var CODE = "${code}"
  var conn = document.getElementById("conn")
  var stateLine = document.getElementById("state-line")
  function send(cmd) {
    fetch("/api/s/" + CODE + "/cmd", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cmd: cmd })
    }).catch(function () {})
  }
  function fmtState(st) {
    if (!st || !st.pageIndex) return "等待放映页接入 · 配对码 " + CODE
    return "第 " + st.pageIndex + " / " + (st.totalPages || "?") + " 页 · 配对码 " + CODE
  }
  try {
    var es = new EventSource("/api/s/" + CODE + "/events")
    es.addEventListener("state", function (ev) {
      try { stateLine.textContent = fmtState(JSON.parse(ev.data)) } catch (e) {}
    })
    es.onopen = function () { conn.classList.add("ok") }
    es.onerror = function () { conn.classList.remove("ok") }
  } catch (e) {}
  fetch("/api/s/" + CODE + "/state").then(function (r) { return r.ok ? r.json() : null }).then(function (st) {
    if (st) stateLine.textContent = fmtState(st)
  }).catch(function () {})
  document.getElementById("btn-prev").addEventListener("click", function () { send("prev") })
  document.getElementById("btn-next").addEventListener("click", function () { send("next") })
  document.getElementById("btn-black").addEventListener("click", function () { send("black") })
  document.getElementById("btn-white").addEventListener("click", function () { send("white") })
  document.getElementById("btn-exit").addEventListener("click", function () { send("exit") })
  document.getElementById("btn-jump").addEventListener("click", function () {
    var v = parseInt(document.getElementById("jump-input").value, 10)
    if (Number.isFinite(v) && v >= 1) send("jump:" + v)
  })
</script>
</body>
</html>`
}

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
        if (!/^(next|prev|black|white|exit|jump:[0-9]{1,4})$/.test(cmd)) {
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
