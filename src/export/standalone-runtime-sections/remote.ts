/**
 * 手机遥控放映客户端（P2-5）：SSE 接收遥控指令映射到放映导航函数
 *
 * 受构建期 remote 开关条件拼装（关闭时整节不拼装）。M 键唤起配对浮层（服务地址 + 6 位配对码），
 * 连接后 EventSource 监听 /api/s/{code}/events 指令流，断线自动重连；翻页经 renderSlide 钩子
 * 上报状态供遥控器显示。仅接收放映指令（next/prev/jump/black/white/exit），无任何写操作。
 */
export function getRemoteSection(): string {
  return `      // ===== 手机遥控放映客户端（P2-5）=====
      let remoteEventSource = null;
      let remoteReconnectTimer = null;
      let remotePaired = false;
      let remoteBase = "";
      let remoteCode = "";
      let remoteOverlayEl = null;
      let remoteStatusEl = null;

      function remoteBuildOverlay() {
        if (remoteOverlayEl) return remoteOverlayEl;
        remoteOverlayEl = document.createElement("div");
        remoteOverlayEl.className = "slides-remote-overlay";
        remoteOverlayEl.style.display = "none";
        remoteOverlayEl.innerHTML =
          '<div class="slides-remote-panel">' +
          '<div class="slides-remote-title">手机遥控放映</div>' +
          '<div class="slides-remote-status" id="slides-remote-status">未连接</div>' +
          '<input class="slides-remote-input" id="slides-remote-addr" placeholder="服务地址，如 192.168.1.100:58970" />' +
          '<input class="slides-remote-input" id="slides-remote-code" placeholder="6 位配对码" maxlength="6" inputmode="numeric" />' +
          '<div class="slides-remote-actions">' +
          '<button class="slides-remote-btn slides-remote-btn--primary" id="slides-remote-connect">连接</button>' +
          '<button class="slides-remote-btn" id="slides-remote-disconnect">断开</button>' +
          '<button class="slides-remote-btn" id="slides-remote-close">关闭 (M)</button>' +
          "</div>" +
          '<div class="slides-remote-qr" id="slides-remote-qr"></div>' +
          '<div class="slides-remote-hint">手机浏览器打开上方二维码/遥控地址即可翻页、跳页与黑白屏；仅放映指令、无写入操作</div>' +
          "</div>";
        document.body.appendChild(remoteOverlayEl);
        remoteStatusEl = remoteOverlayEl.querySelector("#slides-remote-status");
        remoteOverlayEl.querySelector("#slides-remote-connect").addEventListener("click", () => {
          const addr = remoteOverlayEl.querySelector("#slides-remote-addr").value.trim();
          const code = remoteOverlayEl.querySelector("#slides-remote-code").value.trim();
          remoteConnect(addr, code);
        });
        remoteOverlayEl.querySelector("#slides-remote-disconnect").addEventListener("click", () => remoteDisconnect());
        remoteOverlayEl.querySelector("#slides-remote-close").addEventListener("click", () => remoteToggleOverlay(false));
        return remoteOverlayEl;
      }

      function remoteSetStatus(text, ok) {
        if (remoteStatusEl) remoteStatusEl.textContent = text;
        if (remoteStatusEl) remoteStatusEl.style.color = ok ? "#22c55e" : "#f59e0b";
      }

      function isRemoteOverlayOpen() {
        return Boolean(remoteOverlayEl && remoteOverlayEl.style.display !== "none");
      }

      function remoteToggleOverlay(show) {
        const overlay = remoteBuildOverlay();
        overlay.style.display = show ? "flex" : "none";
        if (show) {
          const addrInput = overlay.querySelector("#slides-remote-addr");
          if (!addrInput.value) {
            try {
              addrInput.value = window.localStorage.getItem("slides-remote-addr") || "127.0.0.1:58970";
            } catch (e) {
              addrInput.value = "127.0.0.1:58970";
            }
          }
          const codeInput = overlay.querySelector("#slides-remote-code");
          if (!codeInput.value && remoteCode) codeInput.value = remoteCode;
          if (remotePaired) remoteShowPairingInfo();
        }
      }

      // 配对信息展示：遥控器地址 + 服务端二维码（手机扫描直达）
      function remoteShowPairingInfo() {
        const qrBox = remoteOverlayEl.querySelector("#slides-remote-qr");
        if (!qrBox || !remoteBase) return;
        const remoteUrl = remoteBase + "/r/" + remoteCode;
        qrBox.innerHTML = "";
        const urlEl = document.createElement("div");
        urlEl.className = "slides-remote-url";
        urlEl.textContent = remoteUrl;
        qrBox.appendChild(urlEl);
        const img = document.createElement("img");
        img.alt = "配对二维码";
        img.src = remoteBase + "/qr.svg?text=" + encodeURIComponent(remoteUrl);
        img.onerror = function() {
          img.style.display = "none";
        };
        qrBox.appendChild(img);
      }

      function remoteDispatchCommand(cmd) {
        if (cmd === "next") {
          goNext();
        } else if (cmd === "prev") {
          goPrev();
        } else if (cmd.indexOf("jump:") === 0) {
          const target = parseInt(cmd.slice(5), 10);
          if (Number.isFinite(target) && target >= 1) {
            renderSlide(Math.min(Math.max(target - 1, 0), slides.length - 1));
          }
        } else if (cmd === "black" || cmd === "white" || cmd === "exit") {
          if (typeof setScreenShield === "function") {
            setScreenShield(cmd === "exit" ? "" : cmd);
          }
        }
      }

      function remoteConnect(addr, code) {
        if (!addr || !/^[0-9]{6}$/.test(code)) {
          remoteSetStatus("请输入服务地址与 6 位配对码", false);
          return;
        }
        // 归一化服务地址：容错 http(s):// 前缀与末尾斜杠
        remoteBase = String(addr).replace(/^https?:\\/\\//i, "").replace(/\\/+$/, "");
        remoteBase = "http://" + remoteBase;
        remoteCode = code;
        remoteDisconnect(true);
        remotePaired = true;
        try {
          window.localStorage.setItem("slides-remote-addr", remoteBase.replace(/^http:\\/\\//, ""));
        } catch (e) {}
        remoteOpenStream();
        // 立即上报一次状态，遥控器打开即可看到当前页
        onRemotePageChanged();
      }

      function remoteOpenStream() {
        if (!remotePaired || !remoteBase) return;
        try {
          remoteEventSource = new EventSource(remoteBase + "/api/s/" + remoteCode + "/events");
        } catch (e) {
          remoteScheduleReconnect();
          return;
        }
        remoteEventSource.addEventListener("cmd", (ev) => {
          try {
            const payload = JSON.parse(ev.data || "{}");
            if (payload && payload.cmd) remoteDispatchCommand(String(payload.cmd));
          } catch (e) {}
        });
        remoteEventSource.onopen = () => {
          remoteSetStatus("已连接 · 配对码 " + remoteCode, true);
          if (remoteOverlayEl && remoteOverlayEl.style.display !== "none") remoteShowPairingInfo();
        };
        remoteEventSource.onerror = () => {
          remoteSetStatus("连接中断，自动重连中…", false);
          remoteScheduleReconnect();
        };
      }

      function remoteScheduleReconnect() {
        if (!remotePaired || remoteReconnectTimer) return;
        if (remoteEventSource) {
          remoteEventSource.close();
          remoteEventSource = null;
        }
        // SSE 断线自动重试：3s 退避重连
        remoteReconnectTimer = setTimeout(() => {
          remoteReconnectTimer = null;
          remoteOpenStream();
        }, 3000);
      }

      function remoteDisconnect(keepOverlay) {
        if (remoteEventSource) {
          remoteEventSource.close();
          remoteEventSource = null;
        }
        if (remoteReconnectTimer) {
          clearTimeout(remoteReconnectTimer);
          remoteReconnectTimer = null;
        }
        remotePaired = false;
        if (!keepOverlay) {
          remoteSetStatus("未连接", false);
          const qrBox = remoteOverlayEl && remoteOverlayEl.querySelector("#slides-remote-qr");
          if (qrBox) qrBox.innerHTML = "";
        }
      }

      // 翻页状态上报钩子：renderSlide 尾部 typeof 守卫调用，遥控器据此显示当前页
      function onRemotePageChanged() {
        if (!remotePaired || !remoteBase) return;
        try {
          fetch(remoteBase + "/api/s/" + remoteCode + "/state", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pageIndex: currentIndex + 1, totalPages: slides.length }),
          }).catch(() => {});
        } catch (e) {}
      }

      // M 键唤起/关闭配对浮层：可输入元素、总览与灯箱态不拦截
      window.addEventListener("keydown", (e) => {
        if (String(e.key || "").toLowerCase() !== "m") return;
        const t = e.target;
        if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
        if (typeof isLightboxOpen !== "undefined" && isLightboxOpen) return;
        if (typeof overviewOpen !== "undefined" && overviewOpen) return;
        e.preventDefault();
        remoteToggleOverlay(remoteOverlayEl === null || remoteOverlayEl.style.display === "none");
      });

      remoteBuildOverlay();
      // 深链配对：#remote=地址@配对码（如导出包内固定服务场景）
      try {
        const m = (window.location.hash || "").match(/remote=([^@&]+)@([0-9]{6})/);
        if (m) {
          remoteConnect(decodeURIComponent(m[1]), m[2]);
        }
      } catch (e) {}

`;
}
