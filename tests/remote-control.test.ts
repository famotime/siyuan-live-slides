import { describe, expect, it, afterAll, beforeAll } from "vitest"
import { spawn } from "child_process"
import http from "http"
import fs from "fs"
import path from "path"
import { getStandaloneClientRuntimeScript } from "../src/export/standalone-client-runtime"
import { getRemoteSection } from "../src/export/standalone-runtime-sections/remote"
import { getStandaloneExtraStyles } from "../src/export/styles/standalone-extra-styles"
import { FEATURE_FLAGS, isFeatureEnabled } from "../src/feature-flags/feature-flags"

/**
 * P2-5 手机遥控放映测试
 * 覆盖：remote-server.mjs 真实进程集成（启动横幅/配对码校验/遥控器页/SSE 指令与状态/
 * 二维码 SVG/端口顺延与零依赖声明）、standalone 遥控分节（flag 门控/指令映射/M 键/
 * 断线重连/深链配对/状态上报钩子）、配对浮层样式与打印排除
 */

const SERVER_SCRIPT = path.resolve(__dirname, "../public/scripts/remote-server.mjs")
const TEST_CODE = "246810"
let serverChild: ReturnType<typeof spawn> | null = null
let serverPort = 0

function httpRequest(method: string, reqPath: string, body?: string): Promise<{ status: number; body: string; headers: http.IncomingHttpHeaders }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: "127.0.0.1", port: serverPort, path: reqPath, method, headers: body ? { "Content-Type": "application/json" } : {} },
      (res) => {
        const chunks: Buffer[] = []
        res.on("data", (c) => chunks.push(c))
        res.on("end", () => resolve({ status: res.statusCode || 0, body: Buffer.concat(chunks).toString("utf-8"), headers: res.headers }))
      },
    )
    req.on("error", reject)
    if (body) req.write(body)
    req.end()
  })
}

/** SSE 流式读取指定事件（监听 serverPort 上的 events 端点，收到目标事件即返回） */
function readSseEvent(eventName: string, timeoutMs = 3000): Promise<string> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      req.destroy()
      reject(new Error(`SSE 等待 ${eventName} 超时`))
    }, timeoutMs)
    const req = http.request({ host: "127.0.0.1", port: serverPort, path: `/api/s/${TEST_CODE}/events`, method: "GET" }, (res) => {
      let buffer = ""
      res.on("data", (chunk) => {
        buffer += chunk.toString("utf-8")
        // 按 SSE 事件块切分（event: xxx\ndata: yyy\n\n）
        const blocks = buffer.split("\n\n")
        for (const block of blocks.slice(0, -1)) {
          const evMatch = block.match(/^event: (.+)$/m)
          const dataMatch = block.match(/^data: (.+)$/m)
          if (evMatch && dataMatch && evMatch[1] === eventName) {
            clearTimeout(timer)
            req.destroy()
            resolve(dataMatch[1])
            return
          }
        }
        buffer = blocks[blocks.length - 1]
      })
    })
    req.on("error", (err) => {
      clearTimeout(timer)
      reject(err)
    })
    req.end()
  })
}

beforeAll(async () => {
  serverChild = spawn(process.execPath, [SERVER_SCRIPT, "--port", "0", "--code", TEST_CODE], {
    cwd: path.resolve(__dirname, ".."),
    env: { ...process.env, REMOTE_SERVER_JSON: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  })
  // 轮询 __REMOTE_SERVER__ JSON 行获取实际端口
  const started = await new Promise<{ port: number; code: string }>((resolve, reject) => {
    let buffer = ""
    const timer = setTimeout(() => reject(new Error("服务启动超时")), 10000)
    serverChild!.stdout!.on("data", (c) => {
      buffer += c.toString("utf-8")
      const m = buffer.match(/__REMOTE_SERVER__(\{[^\n]+\})/)
      if (m) {
        clearTimeout(timer)
        resolve(JSON.parse(m[1]))
      }
    })
    serverChild!.on("exit", () => {
      clearTimeout(timer)
      reject(new Error("服务进程异常退出: " + buffer))
    })
  })
  serverPort = started.port
  expect(started.code).toBe(TEST_CODE)
}, 15000)

afterAll(() => {
  if (serverChild) {
    serverChild.kill()
    serverChild = null
  }
})

describe("remote-server.mjs 集成（真实进程）", () => {
  it("启动横幅输出局域网遥控地址与配对码，脚本零依赖（仅 node: 内置模块）", async () => {
    const scriptSrc = fs.readFileSync(SERVER_SCRIPT, "utf-8")
    // 零依赖声明：仅允许 node: 前缀内置模块导入
    const imports = [...scriptSrc.matchAll(/^import (.+) from ["'](.+)["'];?$/gm)].map((m) => m[2])
    expect(imports.length).toBeGreaterThan(0)
    for (const spec of imports) {
      expect(spec.startsWith("node:")).toBe(true)
    }
    const health = await httpRequest("GET", "/healthz")
    expect(health.status).toBe(200)
    expect(JSON.parse(health.body).ok).toBe(true)
  })

  it("GET /r/{code} 返回遥控器页面，错误配对码 404", async () => {
    const page = await httpRequest("GET", `/r/${TEST_CODE}`)
    expect(page.status).toBe(200)
    expect(page.headers["content-type"]).toContain("text/html")
    expect(page.body).toContain("放映遥控器")
    expect(page.body).toContain(`配对码 ${TEST_CODE}`)
    const bad = await httpRequest("GET", "/r/999999")
    expect(bad.status).toBe(404)
    const malformed = await httpRequest("GET", "/r/abc123")
    expect(malformed.status).toBe(404)
  })

  it("POST /api/s/{code}/cmd 指令白名单校验并广播 SSE，SSE 客户端可收到 cmd 事件", async () => {
    const ssePromise = readSseEvent("cmd")
    const ok = await httpRequest("POST", `/api/s/${TEST_CODE}/cmd`, JSON.stringify({ cmd: "next" }))
    expect(ok.status).toBe(200)
    expect(JSON.parse(ok.body).ok).toBe(true)
    const payload = JSON.parse(await ssePromise)
    expect(payload.cmd).toBe("next")

    const invalid = await httpRequest("POST", `/api/s/${TEST_CODE}/cmd`, JSON.stringify({ cmd: "format-disk" }))
    expect(invalid.status).toBe(400)
    const badCode = await httpRequest("POST", "/api/s/111111/cmd", JSON.stringify({ cmd: "next" }))
    expect(badCode.status).toBe(404)
    // jump 指令带页码参数合法
    const jump = await httpRequest("POST", `/api/s/${TEST_CODE}/cmd`, JSON.stringify({ cmd: "jump:3" }))
    expect(jump.status).toBe(200)
  })

  it("POST /api/s/{code}/state 上报并广播，GET 读取最近状态，SSE 收到 state 事件", async () => {
    const ssePromise = readSseEvent("state")
    const post = await httpRequest("POST", `/api/s/${TEST_CODE}/state`, JSON.stringify({ pageIndex: 2, totalPages: 5 }))
    expect(post.status).toBe(200)
    const payload = JSON.parse(await ssePromise)
    expect(payload.pageIndex).toBe(2)
    expect(payload.totalPages).toBe(5)
    const get = await httpRequest("GET", `/api/s/${TEST_CODE}/state`)
    expect(JSON.parse(get.body).pageIndex).toBe(2)
  })

  it("GET /qr.svg 返回二维码 SVG，超长文本 400", async () => {
    const qr = await httpRequest("GET", `/qr.svg?text=${encodeURIComponent("http://192.168.1.100:58970/r/" + TEST_CODE)}`)
    expect(qr.status).toBe(200)
    expect(qr.headers["content-type"]).toContain("image/svg+xml")
    expect(qr.body).toContain("<svg")
    expect(qr.body).toContain("<rect")
    const tooLong = await httpRequest("GET", `/qr.svg?text=${encodeURIComponent("x".repeat(400))}`)
    expect(tooLong.status).toBe(400)
  })
})

describe("standalone 遥控分节", () => {
  const script = getStandaloneClientRuntimeScript()
  const extraStyles = getStandaloneExtraStyles()

  it("分节受 remote 构建期开关条件拼装（默认 12 节）", () => {
    expect(isFeatureEnabled("remote")).toBe(true)
    expect(script).toContain(getRemoteSection())
  })

  it("指令映射覆盖 next/prev/jump:N/黑白屏，跳页钳制到页数范围", () => {
    expect(script).toMatch(/function remoteDispatchCommand\(cmd\) \{[\s\S]*?cmd === "next"\) \{\s*goNext\(\);[\s\S]*?cmd === "prev"\) \{\s*goPrev\(\);/)
    expect(script).toMatch(/cmd\.indexOf\("jump:"\) === 0[\s\S]*?Math\.min\(Math\.max\(target - 1, 0\), slides\.length - 1\)/)
    expect(script).toMatch(/cmd === "black" \|\| cmd === "white" \|\| cmd === "exit"[\s\S]*?typeof setScreenShield === "function"[\s\S]*?setScreenShield\(cmd === "exit" \? "" : cmd\)/)
  })

  it("SSE 断线 3s 自动重连，配对地址经 localStorage 记忆", () => {
    expect(script).toContain("remoteScheduleReconnect")
    expect(script).toMatch(/setTimeout\(\(\) => \{\s*remoteReconnectTimer = null;\s*remoteOpenStream\(\);\s*\}, 3000\)/)
    expect(script).toContain('window.localStorage.setItem("slides-remote-addr"')
  })

  it("M 键唤起配对浮层：可输入元素与总览/灯箱态不拦截", () => {
    expect(script).toMatch(/String\(e\.key \|\| ""\)\.toLowerCase\(\) !== "m"[\s\S]*?t\.tagName === "INPUT"[\s\S]*?typeof isLightboxOpen !== "undefined" && isLightboxOpen[\s\S]*?typeof overviewOpen !== "undefined" && overviewOpen/)
  })

  it("翻页状态上报钩子为 typeof 守卫调用，深链 #remote=地址@配对码 自动配对", () => {
    expect(script).toContain("function onRemotePageChanged()")
    expect(script).toContain('fetch(remoteBase + "/api/s/" + remoteCode + "/state"')
    // 深链配对：#remote=地址@配对码
    expect(script).toContain("match(/remote=([^@&]+)@([0-9]{6})/)")
    // renderSlide 尾部钩子
    expect(script).toContain('typeof onRemotePageChanged === "function") onRemotePageChanged()')
  })

  it("配对浮层样式：居中面板/二维码白底/打印排除", () => {
    expect(extraStyles).toContain(".slides-remote-overlay {")
    expect(extraStyles).toMatch(/\.slides-remote-overlay \{[\s\S]*?z-index: 1100;/)
    expect(extraStyles).toMatch(/\.slides-remote-qr img \{[\s\S]*?background: #ffffff;/)
    expect(extraStyles).toMatch(/@media print \{\s*\.slides-remote-overlay \{\s*display: none !important;/)
  })

  it("HTML 导出支持 enableRemote=false 剥离遥控分节，全局设置默认开启并支持 Dock/Settings 配置", async () => {
    const { getStandaloneClientRuntimeSectionList, getStandaloneClientRuntimeScript } = await import("../src/export/standalone-client-runtime")
    const { buildStandaloneHtml } = await import("../src/export/single-html-exporter")
    const { DEFAULT_GLOBAL_SETTINGS } = await import("../src/settings")

    expect(DEFAULT_GLOBAL_SETTINGS.enableRemoteInHtmlExport).toBe(true)
    expect(getStandaloneClientRuntimeSectionList({ enableRemote: false }).length).toBe(12)
    expect(getStandaloneClientRuntimeScript({ enableRemote: false })).not.toContain("slides-remote-overlay")

    const sampleDoc: any = {
      docId: "remote-toggle-doc",
      config: { theme: "apple-basic", aspectRatio: "16/9", defaultTransition: "none", colorSchema: "light" },
      slides: [{ id: "s1", pageIndex: 1, frontmatter: { layout: "default" }, blocks: [] }],
    }
    const htmlWithRemote = buildStandaloneHtml(sampleDoc, { title: "with-remote", enableRemote: true })
    const htmlWithoutRemote = buildStandaloneHtml(sampleDoc, { title: "without-remote", enableRemote: false })
    expect(htmlWithRemote).toContain("remoteConnect")
    expect(htmlWithoutRemote).not.toContain("remoteConnect")
  })

  it("沙箱客户端接入 M 键配对浮层、remoteEnabled 配置透传与 SSE 状态同步", () => {
    const sandboxHtml = fs.readFileSync(path.resolve(__dirname, "../public/slides-client/index.html"), "utf-8")
    const bridgeSrc = fs.readFileSync(path.resolve(__dirname, "../src/engine/web-sandbox-bridge.ts"), "utf-8")
    expect(bridgeSrc).toContain('remoteEnabled: isFeatureEnabled("remote")')
    expect(bridgeSrc).toContain("remoteProxyEnabled: hasNodeRemoteHttp()")
    expect(sandboxHtml).toContain("isRemoteEnabled")
    expect(sandboxHtml).toContain("remoteConnect")
    expect(sandboxHtml).toContain("REMOTE_EVENT")
    expect(sandboxHtml).toContain("REMOTE_CONNECT")
    expect(sandboxHtml).toContain("onRemotePageChanged")
    expect(sandboxHtml).toContain('e.key === "m" || e.key === "M"')
  })

  it("服务端 /api/s/{code}/info 与虚拟网卡 IP 降权：192.168.x.x 优先于 198.18.0.1/Clash", async () => {
    const serverSrc = fs.readFileSync(SERVER_SCRIPT, "utf-8")
    const infoRes = await httpRequest("GET", `/api/s/${TEST_CODE}/info`)
    expect(infoRes.status).toBe(200)
    const info = JSON.parse(infoRes.body)
    expect(info.port).toBe(serverPort)
    expect(Array.isArray(info.lanIps)).toBe(true)
    expect(info.remoteUrl).toContain(`/r/${TEST_CODE}`)

    const badInfo = await httpRequest("GET", "/api/s/000000/info")
    expect(badInfo.status).toBe(404)

    // 验证 scoreLanAddress 对 198.18.x.x（TUN 代理网段）与虚拟网卡名的降权排序逻辑
    expect(serverSrc).toContain("VIRTUAL_IFACE_RE")
    expect(serverSrc).toMatch(/\^198\\\.\(18\|19\)\\\./)
    const fnMatch = serverSrc.match(/const VIRTUAL_IFACE_RE[\s\S]*?function scoreLanAddress\([\s\S]*?\n\}/)
    expect(fnMatch).not.toBeNull()
    const scoreFn = new Function(`${fnMatch![0]}; return scoreLanAddress`)() as (n: string, ip: string) => number
    expect(scoreFn("WLAN", "192.168.3.97")).toBeLessThan(scoreFn("Meta", "198.18.0.1"))
    expect(scoreFn("Ethernet", "10.0.0.8")).toBeLessThan(scoreFn("vEthernet (WSL)", "172.24.80.1"))
  })

  it("宿主 RemoteProxyClient 能直连真实服务完成 SSE 指令透传、内联 SVG 二维码与状态上报", async () => {
    const { RemoteProxyClient } = await import("../src/engine/remote-proxy")
    const events: any[] = []
    let resolveOpen: () => void
    let resolveQr: () => void
    let resolveCmd: () => void
    const opened = new Promise<void>(r => { resolveOpen = r })
    const gotQr = new Promise<void>(r => { resolveQr = r })
    const gotCmd = new Promise<void>(r => { resolveCmd = r })

    const client = new RemoteProxyClient((ev) => {
      events.push(ev)
      if (ev.type === "open") resolveOpen()
      if (ev.type === "qr") resolveQr()
      if (ev.type === "cmd" && ev.cmd === "next") resolveCmd()
    })

    client.connect({
      baseUrl: `http://127.0.0.1:${serverPort}`,
      code: TEST_CODE,
      qrUrl: `http://127.0.0.1:${serverPort}/r/${TEST_CODE}`,
    })

    await opened
    await gotQr

    await httpRequest("POST", `/api/s/${TEST_CODE}/cmd`, JSON.stringify({ cmd: "next" }))
    await gotCmd

    client.sendState(3, 12)
    await new Promise(r => setTimeout(r, 80))
    const stateRes = await httpRequest("GET", `/api/s/${TEST_CODE}/state`)
    expect(JSON.parse(stateRes.body).pageIndex).toBe(3)
    expect(JSON.parse(stateRes.body).totalPages).toBe(12)

    client.disconnect(false)

    const qrEvent = events.find(e => e.type === "qr")
    expect(qrEvent.qrDataUri).toMatch(/^data:image\/svg\+xml;charset=utf-8,/)
    expect(decodeURIComponent(qrEvent.qrDataUri)).toContain("<svg")
    expect(qrEvent.remoteUrl).toContain(`/r/${TEST_CODE}`)
  })

  it("二维码编码器的 Reed-Solomon 纠错生成多项式必须符合 ISO 18004 标准向量（不可逆序）", () => {
    const serverSrc = fs.readFileSync(SERVER_SCRIPT, "utf-8")
    const qrPart = serverSrc.slice(serverSrc.indexOf("const QR_TOTAL_CODEWORDS"), serverSrc.indexOf("// ── 遥控器页面"))
    const fn = new Function(`${qrPart}; return { rsRemainder, qrToSvg, qrEncode }`)
    const { rsRemainder, qrToSvg, qrEncode } = fn()
    const isoHelloWorldData = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17]
    expect(rsRemainder(isoHelloWorldData, 10)).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23])
    const svg = qrToSvg(qrEncode("http://192.168.3.97:58970/r/083516"), 4)
    expect(svg).toContain('<rect width="148" height="148" fill="#ffffff"/>')
    expect(svg).toContain('<path d="M')
  })

  it("宿主 EmbeddedRemoteServer 支持免命令行一键开服、真实 LAN 选优与内联 QR 生成", async () => {
    const { EmbeddedRemoteServer, scoreEmbeddedLanIp } = await import("../src/engine/embedded-remote-server")
    expect(scoreEmbeddedLanIp("WLAN", "192.168.3.97")).toBeLessThan(scoreEmbeddedLanIp("Clash", "198.18.0.1"))

    const embedded = new EmbeddedRemoteServer()
    try {
      const info = await embedded.start(0)
      expect(info.port).toBeGreaterThan(0)
      expect(info.code).toMatch(/^[0-9]{6}$/)
      expect(info.remoteUrl).toContain(`/r/${info.code}`)
      expect(info.qrDataUri).toMatch(/^data:image\/svg\+xml;charset=utf-8,/)
      expect(decodeURIComponent(info.qrDataUri)).toContain("<path d=\"M")
    } finally {
      embedded.stop()
    }
  })

  it("沙箱与 standalone 在遥控配对浮层打开时均锁定键盘翻页与滚轮翻页，沙箱提供一键开服与复制按钮", () => {
    const sandboxHtml = fs.readFileSync(path.resolve(__dirname, "../public/slides-client/index.html"), "utf-8")
    expect(sandboxHtml).toMatch(/function onKeyDown\(e\) \{[\s\S]*?if \(showRemoteOverlay\.value\)/)
    expect(sandboxHtml).toMatch(/function onWheel\(e\) \{[\s\S]*?if \(showRemoteOverlay\.value\)/)
    expect(sandboxHtml).toMatch(/function onDocumentClick\(e\) \{[\s\S]*?if \(showRemoteOverlay\.value\) return/)
    expect(sandboxHtml).toContain("startEmbeddedRemote")
    expect(sandboxHtml).toContain("copyRemoteUrl")

    const standaloneScript = getStandaloneClientRuntimeScript()
    expect(standaloneScript).toContain("function isRemoteOverlayOpen()")
    expect(standaloneScript).toMatch(/if \(typeof isRemoteOverlayOpen === "function" && isRemoteOverlayOpen\(\)\)/)
  })

  it("预览窗口顶部工具栏与沙箱悬浮条提供独立手机遥控按钮，经 TOGGLE_REMOTE_OVERLAY 联动", () => {
    const previewTabSrc = fs.readFileSync(path.resolve(__dirname, "../src/ui/tab/SlidesPreviewTab.vue"), "utf-8")
    const bridgeSrc = fs.readFileSync(path.resolve(__dirname, "../src/engine/web-sandbox-bridge.ts"), "utf-8")
    const sandboxHtml = fs.readFileSync(path.resolve(__dirname, "../public/slides-client/index.html"), "utf-8")

    expect(previewTabSrc).toContain("v-if=\"isFeatureEnabled('remote')\"")
    expect(previewTabSrc).toContain("@click=\"onToggleRemote\"")
    expect(previewTabSrc).toContain("<SlidesIcon name=\"smartphone\" />")
    expect(bridgeSrc).toContain("toggleRemoteOverlay()")
    expect(bridgeSrc).toContain("\"TOGGLE_REMOTE_OVERLAY\"")
    expect(sandboxHtml).toMatch(/case "TOGGLE_REMOTE_OVERLAY":[\s\S]*?remoteToggleOverlay\(\)/)
  })

  it("RF-047: qr-encoder 与 remote-lan 独立模块输出应与 remote-server.mjs 跨脚本契约一致", async () => {
    const { qrEncodeText, qrModulesToSvg, rsRemainder } = await import("../src/engine/qr-encoder")
    const { scoreEmbeddedLanIp, renderMobileRemoteHtml, REMOTE_CMD_REGEX } = await import("../src/engine/remote-lan")

    // 1. ISO 18004 RS 标准向量与 SVG 输出应与 remote-server.mjs 完全字节一致
    const isoHelloWorldData = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17]
    expect(rsRemainder(isoHelloWorldData, 10)).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23])

    const serverSrc = fs.readFileSync(SERVER_SCRIPT, "utf-8")
    const qrPart = serverSrc.slice(serverSrc.indexOf("const QR_TOTAL_CODEWORDS"), serverSrc.indexOf("// ── 遥控器页面"))
    const cliQr = new Function(`${qrPart}; return { qrToSvg, qrEncode }`)()
    const sampleUrl = "http://192.168.3.97:58970/r/083516"
    expect(qrModulesToSvg(qrEncodeText(sampleUrl)!, 4)).toBe(cliQr.qrToSvg(cliQr.qrEncode(sampleUrl), 4))
    expect(qrEncodeText("x".repeat(400))).toBeNull()

    // 2. LAN IP 评分规则应与 remote-server.mjs 完全一致
    const fnMatch = serverSrc.match(/const VIRTUAL_IFACE_RE[\s\S]*?function scoreLanAddress\([\s\S]*?\n\}/)
    expect(fnMatch).not.toBeNull()
    const scoreCli = new Function(`${fnMatch![0]}; return scoreLanAddress`)() as (n: string, ip: string) => number
    const cases: [string, string][] = [
      ["WLAN", "192.168.1.25"],
      ["Ethernet", "10.0.0.8"],
      ["Meta", "198.18.0.1"],
      ["vEthernet (WSL)", "172.24.80.1"],
      ["docker0", "172.17.0.1"],
      ["Tailscale", "100.64.12.3"],
      ["Local", "169.254.10.2"],
    ]
    for (const [iface, ip] of cases) {
      expect(scoreEmbeddedLanIp(iface, ip)).toBe(scoreCli(iface, ip))
    }

    // 3. 遥控 HTML 与指令白名单校验
    const html = renderMobileRemoteHtml("123456")
    expect(html).toContain("配对码 123456")
    expect(html).toContain("/api/s/")
    expect(REMOTE_CMD_REGEX.test("next")).toBe(true)
    expect(REMOTE_CMD_REGEX.test("jump:12")).toBe(true)
    expect(REMOTE_CMD_REGEX.test("rm -rf")).toBe(false)
    expect(serverSrc).toContain(REMOTE_CMD_REGEX.source)
  })
})
