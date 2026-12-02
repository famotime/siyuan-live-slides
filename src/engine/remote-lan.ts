/**
 * 手机遥控局域网选优、指令白名单与移动端遥控器页面模板
 */
import { getRuntimeModule } from "./runtime-node"

/** 手机遥控合法指令白名单正则（与 remote-server.mjs 对齐） */
export const REMOTE_CMD_REGEX = /^(next|prev|black|white|exit|jump:[0-9]{1,4})$/

const VIRTUAL_IFACE_RE = /vethernet|vmware|virtualbox|vbox|wsl|hyper-v|docker|podman|tun|tap|clash|mihomo|sing-box|utun|tailscale|zerotier|wireguard|bridge|npcap|vpn/i

/** 局域网 IPv4 优先级评分：数值越小越优先，降权虚拟网卡与代理 TUN 网段 */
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

/** 采集本机非回环 IPv4 地址并按局域网可达性排序 */
export function getRankedLanAddresses(): string[] {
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

/** 生成移动端单页遥控器 HTML */
export function renderMobileRemoteHtml(code: string): string {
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
