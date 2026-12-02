#!/usr/bin/env node
/**
 * 手机遥控放映伴生服务（P2-5，零依赖 Node HTTP/SSE）
 *
 * 用法：node remote-server.mjs [--port 58970] [--host 0.0.0.0] [--code 123456]
 *   --port  监听端口，默认 58970 起，被占用时自动顺延（最多尝试 50 个）；传 0 由系统分配
 *   --host  监听地址，默认 0.0.0.0（局域网可达；6 位配对码握手保护）
 *   --code  固定配对码（默认随机生成 6 位数字）
 *
 * 端点：
 *   GET  /r/{code}                 手机端单页遥控器（本脚本内嵌 HTML）
 *   POST /api/s/{code}/cmd         遥控指令（next/prev/jump:N/black/white/exit）
 *   GET  /api/s/{code}/events      SSE 事件流（放映页接 cmd、遥控器接 state）
 *   POST /api/s/{code}/state       放映页上报状态（页码/总页数），广播给遥控器
 *   GET  /api/s/{code}/state       最近一次放映页状态（遥控器初始加载）
 *   GET  /qr.svg?text=...          配对二维码 SVG（内嵌零依赖 QR 编码器）
 *
 * 安全边界：仅放映指令无写操作；配对码校验；CORS 全开放（局域网工具属性）。
 */
import http from "node:http"
import crypto from "node:crypto"
import os from "node:os"

// ── CLI 参数 ──
function parseArgs(argv) {
  const args = { port: 58970, host: "0.0.0.0", code: "" }
  for (let i = 2; i < argv.length; i++) {
    const key = argv[i]
    if (key === "--port") args.port = parseInt(argv[++i], 10)
    else if (key === "--host") args.host = argv[++i]
    else if (key === "--code") args.code = String(argv[++i] || "")
  }
  if (!Number.isFinite(args.port) || args.port < 0 || args.port > 65535) args.port = 58970
  return args
}

function generatePairingCode() {
  return String(crypto.randomInt(0, 1000000)).padStart(6, "0")
}

function isValidCode(code) {
  return /^[0-9]{6}$/.test(String(code || ""))
}

// ── 配对码会话：命令广播 + 状态广播 + 最近状态缓存 ──
// 安全边界：本服务仅认可启动时确定的唯一配对码（6 位码即握手凭据），其余码一律 404
const sessions = new Map() // code -> { sseClients: Set, lastState: object }

function getSession(code) {
  if (!isValidCode(code) || String(code) !== pairingCode) return null
  let s = sessions.get(code)
  if (!s) {
    s = { sseClients: new Set(), lastState: null }
    sessions.set(code, s)
  }
  return s
}

function broadcast(session, eventName, payload) {
  const chunk = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`
  for (const res of session.sseClients) {
    try {
      res.write(chunk)
    } catch {
      session.sseClients.delete(res)
    }
  }
}

// ── 零依赖 QR 编码器（byte 模式，版本 1-10 自动选择，ECC L/M 降级，借鉴 Nayuki QR Generator 结构）──
const QR_TOTAL_CODEWORDS = [-1, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346]
const QR_EC_PER_BLOCK = {
  L: [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18],
  M: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26],
}
const QR_NUM_BLOCKS = {
  L: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4],
  M: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5],
}
const QR_ALIGNMENT_POS = [-1, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]]

const GF_EXP = new Array(512)
const GF_LOG = new Array(256)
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
const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]])

function rsGenerator(deg) {
  let poly = [1]
  for (let i = 0; i < deg; i++) {
    const next = new Array(poly.length + 1).fill(0)
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= gfMul(poly[j], GF_EXP[i])
      next[j + 1] ^= poly[j]
    }
    poly = next
  }
  // poly[0] 为常数项 x^0，poly[deg] 为首一最高次项 x^deg；rsRemainder 按降幂 [1, ..., x^0] 读取
  return poly.reverse()
}

function rsRemainder(data, deg) {
  const divisor = rsGenerator(deg)
  const buf = new Array(data.length + deg).fill(0)
  for (let i = 0; i < data.length; i++) buf[i] = data[i]
  for (let i = 0; i < data.length; i++) {
    const factor = buf[i]
    if (factor === 0) continue
    for (let j = 1; j < divisor.length; j++) {
      buf[i + j] ^= gfMul(divisor[j], factor)
    }
  }
  return buf.slice(data.length)
}

function qrEncodeSegments(dataBytes, version, ecl) {
  // byte 模式位流：0100 + 字符数（v1-9 为 8 位，v10 起为 16 位）+ 数据
  const bits = []
  const pushBits = (val, n) => {
    for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1)
  }
  pushBits(0b0100, 4)
  pushBits(dataBytes.length, version >= 10 ? 16 : 8)
  for (const b of dataBytes) pushBits(b, 8)
  const totalDataCodewords = QR_TOTAL_CODEWORDS[version] - QR_EC_PER_BLOCK[ecl][version] * QR_NUM_BLOCKS[ecl][version]
  const capacityBits = totalDataCodewords * 8
  // 终止符至多 4 个 0，补齐到字节边界
  for (let i = 0; i < 4 && bits.length < capacityBits; i++) bits.push(0)
  while (bits.length % 8 !== 0) bits.push(0)
  const codewords = []
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j]
    codewords.push(b)
  }
  for (let pad = 0xEC; codewords.length < totalDataCodewords; pad ^= 0xEC ^ 0x11) codewords.push(pad)
  // 分块 Reed-Solomon 纠错码字并交织
  const numBlocks = QR_NUM_BLOCKS[ecl][version]
  const shortLen = Math.floor(codewords.length / numBlocks)
  const blocks = []
  for (let i = 0; i < numBlocks; i++) {
    const len = shortLen + (i < codewords.length % numBlocks ? 1 : 0)
    const off = blocks.reduce((acc, b) => acc + b.data.length, 0)
    blocks.push({ data: codewords.slice(off, off + len), ec: [] })
  }
  // 数据块长度可能不等（余数块多 1 字节），纠错码字长度统一
  const ecLen = QR_EC_PER_BLOCK[ecl][version]
  for (const blk of blocks) blk.ec = rsRemainder(blk.data, ecLen)
  const maxDataLen = Math.max(...blocks.map((b) => b.data.length))
  const out = []
  for (let i = 0; i < maxDataLen; i++) for (const blk of blocks) if (i < blk.data.length) out.push(blk.data[i])
  for (let i = 0; i < ecLen; i++) for (const blk of blocks) out.push(blk.ec[i])
  return out
}

function qrFormatBits(ecl, mask) {
  const eclBits = ecl === "L" ? 1 : 0 // M=0, L=1
  const data = (eclBits << 3) | mask
  let rem = data
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537)
  return ((data << 10) | rem) ^ 0x5412
}

function qrBuildMatrix(finalCodewords, version, ecl, mask) {
  const size = 17 + 4 * version
  const modules = Array.from({ length: size }, () => new Array(size).fill(false))
  const isFunction = Array.from({ length: size }, () => new Array(size).fill(false))
  const setFn = (x, y, dark) => {
    // 边界裁剪：finder 等功能图案绘制坐标可能越界（如 3-4=-1）
    if (x < 0 || x >= size || y < 0 || y >= size) return
    modules[y][x] = dark
    isFunction[y][x] = true
  }
  const drawFinder = (cx, cy) => {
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
  // 时序图案
  for (let i = 8; i < size - 8; i++) {
    const dark = i % 2 === 0
    if (!isFunction[6][i]) setFn(i, 6, dark)
    if (!isFunction[i][6]) setFn(6, i, dark)
  }
  // 校正图形
  const pos = QR_ALIGNMENT_POS[version]
  for (let i = 0; i < pos.length; i++) {
    for (let j = 0; j < pos.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) continue
      const cy = pos[i], cx = pos[j]
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          setFn(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
        }
      }
    }
  }
  // 格式信息（双份）+ 恒暗模块
  const fmt = qrFormatBits(ecl, mask)
  const bit = (i) => ((fmt >>> i) & 1) !== 0
  for (let i = 0; i <= 5; i++) setFn(8, i, bit(i))
  setFn(8, 7, bit(6))
  setFn(8, 8, bit(7))
  setFn(7, 8, bit(8))
  for (let i = 9; i < 15; i++) setFn(14 - i, 8, bit(i))
  for (let i = 0; i < 8; i++) setFn(size - 1 - i, 8, bit(i))
  for (let i = 8; i < 15; i++) setFn(8, size - 15 + i, bit(i))
  setFn(8, size - 8, true)
  // 版本信息（v≥7）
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
  // 数据之字形放置（右至左双列，跳过第 6 列）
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
  // 掩码 0-7
  const maskApplies = (x, y) => {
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

function qrPenalty(modules) {
  const size = modules.length
  let result = 0
  // 规则 1：行/列连续同色 ≥5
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
  // 规则 2：2×2 同色块
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      const c = modules[y][x]
      if (c === modules[y][x + 1] && c === modules[y + 1][x] && c === modules[y + 1][x + 1]) result += 3
    }
  }
  // 规则 4：黑白数量均衡
  let dark = 0
  for (const row of modules) for (const cell of row) if (cell) dark++
  const total = size * size
  const k = Math.ceil((Math.abs(dark * 20 - total * 10) / total)) - 10
  result += Math.max(0, k) * 10
  return result
}

function qrEncode(text) {
  const dataBytes = Array.from(Buffer.from(text, "utf-8"))
  // 优先同一最小版本下选择 M 级纠错（15% 容错），屏幕反光与摩尔纹下扫码更稳；溢出时回退 L 级
  for (let version = 1; version <= 10; version++) {
    for (const ecl of ["M", "L"]) {
      const totalData = QR_TOTAL_CODEWORDS[version] - QR_EC_PER_BLOCK[ecl][version] * QR_NUM_BLOCKS[ecl][version]
      // bit 流开销：4 模式位 + 字符数位 + 至多 4 终止位（按字节取整后仍有 1 字节余量即满足）
      const overheadBits = 4 + (version >= 10 ? 16 : 8)
      const capacityBytes = Math.floor((totalData * 8 - overheadBits) / 8)
      if (dataBytes.length > capacityBytes) continue
      const codewords = qrEncodeSegments(dataBytes, version, ecl)
      let best = null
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
  return null // 超出 v10-L 容量（URI 过长）
}

function qrToSvg(modules, scale) {
  const size = modules.length
  const quiet = 4
  const dim = (size + quiet * 2) * scale
  const pathParts = []
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (modules[y][x]) {
        pathParts.push(`M${(x + quiet) * scale},${(y + quiet) * scale}h${scale}v${scale}h-${scale}z`)
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="${dim}" height="${dim}" shape-rendering="crispEdges"><rect width="${dim}" height="${dim}" fill="#ffffff"/><path d="${pathParts.join("")}" fill="#000000"/></svg>`
}

function qrToTerminalAscii(modules) {
  const size = modules.length
  const quiet = 2
  const fullW = size + quiet * 2
  const fullH = size + quiet * 2
  const isDark = (x, y) => {
    const mx = x - quiet
    const my = y - quiet
    return mx >= 0 && mx < size && my >= 0 && my < size && modules[my][mx]
  }
  const useAnsi = Boolean(process.stdout && process.stdout.isTTY)
  const lines = []
  for (let y = 0; y < fullH; y += 2) {
    let line = ""
    for (let x = 0; x < fullW; x++) {
      const top = isDark(x, y)
      const bottom = y + 1 < fullH ? isDark(x, y + 1) : false
      if (useAnsi) {
        // 亮白底(\x1B[107m) + 纯黑前景色(\x1B[30m)：手机相机扫黑字白底二维码识别率远高于反色黑白
        line += top && bottom ? "█" : top ? "▀" : bottom ? "▄" : " "
      } else {
        line += top && bottom ? "█" : top ? "▀" : bottom ? "▄" : " "
      }
    }
    lines.push(useAnsi ? `\x1B[107;30m${line}\x1B[0m` : line)
  }
  return lines.join("\n")
}

// ── 遥控器页面（单页内嵌，移动端优先）──
function renderRemotePage(code) {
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
  <div id="state-line">未连接放映页 · 配对码 ${code}</div>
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

// ── HTTP 服务 ──
const args = parseArgs(process.argv)
const pairingCode = isValidCode(args.code) ? args.code : generatePairingCode()
const MAX_BODY = 4096

function sendJson(res, status, obj) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "no-store",
  })
  res.end(JSON.stringify(obj))
}

function readBody(req) {
  return new Promise((resolve) => {
    let size = 0
    const chunks = []
    req.on("data", (c) => {
      size += c.length
      if (size > MAX_BODY) {
        resolve(null)
        req.destroy()
        return
      }
      chunks.push(c)
    })
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf-8")))
    req.on("error", () => resolve(null))
  })
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://localhost")
  const pathName = decodeURIComponent(url.pathname)
  // CORS 预检
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    })
    res.end()
    return
  }

  // 手机端遥控器页面（仅唯一配对码可达，错误码 404）
  const remoteMatch = pathName.match(/^\/r\/([0-9]{6})\/?$/)
  if (req.method === "GET" && remoteMatch) {
    if (remoteMatch[1] !== pairingCode) {
      sendJson(res, 404, { error: "配对码无效" })
      return
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" })
    res.end(renderRemotePage(remoteMatch[1]))
    return
  }

  // 配对二维码 SVG
  if (req.method === "GET" && pathName === "/qr.svg") {
    const text = String(url.searchParams.get("text") || "").slice(0, 300)
    const modules = qrEncode(text)
    if (!modules) {
      sendJson(res, 400, { error: "QR 文本过长" })
      return
    }
    res.writeHead(200, {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-store",
    })
    res.end(qrToSvg(modules, 4))
    return
  }

  // SSE 事件流：放映页接 cmd、遥控器接 state
  const eventsMatch = pathName.match(/^\/api\/s\/([0-9]{6})\/events$/)
  if (req.method === "GET" && eventsMatch) {
    const session = getSession(eventsMatch[1])
    if (!session) {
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
    session.sseClients.add(res)
    const heartbeat = setInterval(() => {
      try {
        res.write(":ping\n\n")
      } catch {
        /* 断开时由 close 清理 */
      }
    }, 25000)
    req.on("close", () => {
      clearInterval(heartbeat)
      session.sseClients.delete(res)
    })
    return
  }

  // 遥控指令：仅放映指令，无写操作
  const cmdMatch = pathName.match(/^\/api\/s\/([0-9]{6})\/cmd$/)
  if (req.method === "POST" && cmdMatch) {
    const session = getSession(cmdMatch[1])
    if (!session) {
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
    broadcast(session, "cmd", { cmd })
    sendJson(res, 200, { ok: true })
    return
  }

  // 放映页状态上报与读取
  const stateMatch = pathName.match(/^\/api\/s\/([0-9]{6})\/state$/)
  if (stateMatch) {
    const session = getSession(stateMatch[1])
    if (!session) {
      sendJson(res, 404, { error: "配对码无效" })
      return
    }
    if (req.method === "POST") {
      const body = await readBody(req)
      try {
        const st = JSON.parse(body || "{}") || {}
        session.lastState = { pageIndex: Number(st.pageIndex) || 0, totalPages: Number(st.totalPages) || 0, at: Date.now() }
        broadcast(session, "state", session.lastState)
        sendJson(res, 200, { ok: true })
      } catch {
        sendJson(res, 400, { error: "状态格式无效" })
      }
      return
    }
    sendJson(res, 200, session.lastState || {})
    return
  }

  // 房间信息（已校验 6 位配对码）：供本机连接端查询真实局域网地址以生成手机二维码
  const infoMatch = pathName.match(/^\/api\/s\/([0-9]{6})\/info$/)
  if (req.method === "GET" && infoMatch) {
    if (!getSession(infoMatch[1])) {
      sendJson(res, 404, { error: "配对码无效" })
      return
    }
    const lan = getLanAddresses()
    const port = actualBoundPort || args.port
    const primaryIp = lan[0]
    sendJson(res, 200, {
      port,
      primaryIp,
      lanIps: lan,
      remoteUrl: `http://${primaryIp}:${port}/r/${pairingCode}`,
    })
    return
  }

  // 健康探针（供放映页连通性检测）
  if (req.method === "GET" && pathName === "/healthz") {
    sendJson(res, 200, { ok: true })
    return
  }

  sendJson(res, 404, { error: "not found" })
})

let actualBoundPort = 0

// 端口自动顺延：默认 58970 起，被占用时向上重试最多 50 次
function listenAt(port, attemptsLeft) {
  server.removeAllListeners("error")
  server.once("error", (err) => {
    if (err.code === "EADDRINUSE" && attemptsLeft > 0) {
      listenAt(port + 1, attemptsLeft - 1)
    } else if (err.code === "EADDRINUSE") {
      console.error(`\x1B[31m端口 ${port} 被占用且顺延额度已用尽，可用 --port 指定其他端口\x1B[0m`)
      process.exit(1)
    } else {
      throw err
    }
  })
  server.listen(port, args.host, () => {
    server.removeAllListeners("error")
    const actualPort = server.address().port
    actualBoundPort = actualPort
    printBanner(actualPort)
    if (process.env.REMOTE_SERVER_JSON) {
      console.log(`__REMOTE_SERVER__${JSON.stringify({ port: actualPort, code: pairingCode })}`)
    }
  })
}

const VIRTUAL_IFACE_RE = /vethernet|vmware|virtualbox|vbox|wsl|hyper-v|docker|podman|tun|tap|clash|mihomo|sing-box|utun|tailscale|zerotier|wireguard|bridge|npcap|vpn/i

function scoreLanAddress(ifaceName, ip) {
  let score = 0
  if (VIRTUAL_IFACE_RE.test(String(ifaceName || ""))) score += 1000
  // 198.18.0.0/15（Clash/Mihomo TUN 常用基准测试段）、169.254/16（APIPA）、100.64/10（CGNAT/Tailscale）降权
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

function getLanAddresses() {
  const candidates = []
  const ifaces = os.networkInterfaces()
  for (const name of Object.keys(ifaces)) {
    for (const info of ifaces[name] || []) {
      if (info.family === "IPv4" && !info.internal) {
        candidates.push({ ip: info.address, score: scoreLanAddress(name, info.address) })
      }
    }
  }
  candidates.sort((a, b) => a.score - b.score)
  const seen = new Set()
  const result = []
  for (const c of candidates) {
    if (!seen.has(c.ip)) {
      seen.add(c.ip)
      result.push(c.ip)
    }
  }
  return result.length > 0 ? result : ["127.0.0.1"]
}

function printBanner(port) {
  const lan = getLanAddresses()
  const primary = lan[0]
  const remoteUrl = `http://${primary}:${port}/r/${pairingCode}`
  console.log("")
  console.log("\x1B[36m══════════ 思源幻灯片手机遥控服务 ══════════\x1B[0m")
  console.log("")
  console.log(`  配对码   : \x1B[33m${pairingCode}\x1B[0m`)
  console.log(`  遥控地址 : ${remoteUrl}`)
  for (const ip of lan.slice(1)) console.log(`  （备选） : http://${ip}:${port}/r/${pairingCode}`)
  console.log("")
  console.log("  手机与电脑需在同一局域网（优先选择 Wi-Fi 网段如 192.168.x.x）；")
  console.log(`  放映页按 \x1B[32mM\x1B[0m 键输入上方 IP:端口 与配对码即可配对；若手机无法访问请检查系统防火墙是否放行端口 ${port}。`)
  console.log("  安全边界：仅翻页/跳页/黑白屏指令，无写操作；仅建议在可信局域网使用。")
  console.log("")
  const modules = qrEncode(remoteUrl)
  if (modules) {
    console.log("  手机扫码直达遥控器：")
    console.log("")
    console.log(qrToTerminalAscii(modules).split("\n").map((l) => "  " + l).join("\n"))
    console.log("")
  }
  console.log("\x1B[36m════════════════════════════════════════════\x1B[0m")
}

listenAt(args.port, 50)
