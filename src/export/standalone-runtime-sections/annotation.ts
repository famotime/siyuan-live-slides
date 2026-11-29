/**
 * 放映批注工具（P1-4）：激光笔拖尾与画笔批注
 * 双 canvas（激光笔独立 canvas + 批注笔 canvas）、strokes 按页 Map 存储、快捷键接线。
 * 批注为会话内存态：不写入思源块属性、不进入打印与任何导出。
 */
export function getAnnotationSection(): string {
  return `      // ===== 放映批注工具（P1-4）=====
      // 6 色批注循环色板
      const SLIDES_PEN_COLORS = ["#ff5a5a", "#ffb84d", "#ffe066", "#5ad19b", "#5aa9ff", "#e05aff"];
      const SLIDES_LASER_TTL_MS = 240;
      let laserActive = false;
      let penActive = false;
      let penColorIdx = 0;
      let lastColorKeyAt = 0;
      // strokes 按页存储：Map<pageIndex, Path[]>，翻页保留、Ctrl+Z 逐笔撤销、双击 C 清当前页
      const penStrokesByPage = new Map();
      let penCurrentStroke = null;
      let laserPoints = [];
      let laserRafId = 0;

      const laserCanvas = document.createElement("canvas");
      const penCanvas = document.createElement("canvas");
      laserCanvas.id = "slides-laser";
      penCanvas.id = "slides-pen";
      laserCanvas.className = "slides-annot-canvas slides-annot-canvas--laser";
      penCanvas.className = "slides-annot-canvas slides-annot-canvas--pen";
      document.body.appendChild(laserCanvas);
      document.body.appendChild(penCanvas);

      // 批注颜色指示角标（画笔开启时显示当前色）
      const penColorBadge = document.createElement("div");
      penColorBadge.className = "slides-annot-color-badge";
      penColorBadge.style.display = "none";
      document.body.appendChild(penColorBadge);

      function resizeAnnotCanvases() {
        const dpr = window.devicePixelRatio || 1;
        for (const c of [laserCanvas, penCanvas]) {
          c.width = Math.round(window.innerWidth * dpr);
          c.height = Math.round(window.innerHeight * dpr);
          const ctx = c.getContext("2d");
          if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        redrawPenStrokes();
      }
      window.addEventListener("resize", resizeAnnotCanvases);
      resizeAnnotCanvases();

      function isAnnotationPointerMode() {
        return laserActive || penActive;
      }

      function isAnnotIgnoredTarget(target) {
        return !!(target && target.closest && target.closest(".controls, .controls-bar, .slides-toc, .slides-overview, .slides-lightbox, button, a, input, textarea, select, .slides-annot-color-badge, .jump-page-indicator"));
      }

      function setPenColorBadge() {
        penColorBadge.style.background = SLIDES_PEN_COLORS[penColorIdx];
        penColorBadge.style.display = penActive ? "block" : "none";
      }

      // 激光笔拖尾渲染：rAF 循环重绘，拖尾点按 240ms 生命周期透明度衰减
      function renderLaserFrame() {
        const ctx = laserCanvas.getContext("2d");
        const now = performance.now();
        laserPoints = laserPoints.filter((p) => now - p.t <= SLIDES_LASER_TTL_MS);
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        for (let i = 1; i < laserPoints.length; i++) {
          const a = laserPoints[i - 1];
          const b = laserPoints[i];
          const alpha = Math.max(0, 1 - (now - b.t) / SLIDES_LASER_TTL_MS);
          ctx.strokeStyle = "rgba(255, 64, 64, " + alpha.toFixed(3) + ")";
          ctx.lineWidth = 3 + 5 * alpha;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        if (laserActive) {
          laserRafId = requestAnimationFrame(renderLaserFrame);
        } else {
          laserRafId = 0;
          ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        }
      }

      function setLaserActive(on) {
        laserActive = on;
        laserCanvas.classList.toggle("is-active", on);
        document.body.classList.toggle("slides-annot-laser", on);
        if (!on) {
          laserPoints = [];
          if (laserRafId) cancelAnimationFrame(laserRafId);
          laserRafId = 0;
          const ctx = laserCanvas.getContext("2d");
          ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        } else if (!laserRafId) {
          laserRafId = requestAnimationFrame(renderLaserFrame);
        }
        if (on) setPenActive(false);
      }

      function setPenActive(on) {
        penActive = on;
        penCanvas.classList.toggle("is-active", on);
        document.body.classList.toggle("slides-annot-pen", on);
        if (!on) penCurrentStroke = null;
        if (on) setLaserActive(false);
        setPenColorBadge();
      }

      // 画笔增量线段绘制（pointermove 逐段落笔）
      function drawPenSegment(from, to, color) {
        const ctx = penCanvas.getContext("2d");
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = color;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
      }

      // 全量重放当前页批注（翻页/撤销/清空后调用）
      function redrawPenStrokes() {
        const ctx = penCanvas.getContext("2d");
        if (!ctx) return;
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        const strokes = penStrokesByPage.get(currentIndex) || [];
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        for (const s of strokes) {
          if (s.points.length === 1) {
            // 单点笔画：落点圆点
            ctx.fillStyle = s.color;
            ctx.beginPath();
            ctx.arc(s.points[0].x, s.points[0].y, 2.2, 0, Math.PI * 2);
            ctx.fill();
            continue;
          }
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(s.points[0].x, s.points[0].y);
          for (let i = 1; i < s.points.length; i++) ctx.lineTo(s.points[i].x, s.points[i].y);
          ctx.stroke();
        }
      }

      // 翻页同步钩子：重放当前页批注（renderSlide 末尾 typeof 守卫调用，flag 关闭时分节不拼装）
      function onStandalonePageRendered() {
        redrawPenStrokes();
      }

      function undoPenStroke() {
        const list = penStrokesByPage.get(currentIndex);
        if (list && list.length > 0) {
          list.pop();
          redrawPenStrokes();
        }
      }

      function clearPenPage() {
        if (penStrokesByPage.delete(currentIndex)) {
          redrawPenStrokes();
        }
      }

      // 激光笔指针采样：getCoalescedEvents 提升高频采样密度
      window.addEventListener("pointermove", (e) => {
        if (laserActive) {
          const coalesced = (e.getCoalescedEvents && e.getCoalescedEvents()) || [e];
          for (const pe of coalesced) {
            laserPoints.push({ x: pe.clientX, y: pe.clientY, t: performance.now() });
          }
        }
        if (penActive && penCurrentStroke) {
          const coalesced = (e.getCoalescedEvents && e.getCoalescedEvents()) || [e];
          for (const pe of coalesced) {
            const arr = penCurrentStroke.points;
            const last = arr[arr.length - 1];
            const p = { x: pe.clientX, y: pe.clientY };
            if (last && Math.abs(p.x - last.x) + Math.abs(p.y - last.y) < 1.2) continue;
            arr.push(p);
            if (last) drawPenSegment(last, p, penCurrentStroke.color);
          }
        }
      }, { passive: true });

      window.addEventListener("pointerdown", (e) => {
        if (!penActive) return;
        if (isAnnotIgnoredTarget(e.target)) return;
        penCurrentStroke = { color: SLIDES_PEN_COLORS[penColorIdx], points: [{ x: e.clientX, y: e.clientY }] };
        const list = penStrokesByPage.get(currentIndex) || [];
        list.push(penCurrentStroke);
        penStrokesByPage.set(currentIndex, list);
        e.preventDefault();
      }, { passive: false });

      window.addEventListener("pointerup", () => { penCurrentStroke = null; }, { passive: true });
      window.addEventListener("pointercancel", () => { penCurrentStroke = null; }, { passive: true });

      // 批注快捷键：L 激光笔 / D 画笔 / C 换色（双击 C 清当前页）/ Ctrl+Z 撤销 / Esc 退出
      window.addEventListener("keydown", (e) => {
        if (isLightboxOpen || overviewOpen) return;
        const t = e.target;
        if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
        const k = String(e.key || "").toLowerCase();
        if (k === "l") {
          e.preventDefault();
          setLaserActive(!laserActive);
        } else if (k === "d") {
          e.preventDefault();
          setPenActive(!penActive);
        } else if (k === "c") {
          e.preventDefault();
          const now = Date.now();
          if (now - lastColorKeyAt < 400) {
            clearPenPage();
            lastColorKeyAt = 0;
          } else {
            penColorIdx = (penColorIdx + 1) % SLIDES_PEN_COLORS.length;
            setPenColorBadge();
            lastColorKeyAt = now;
          }
        } else if ((e.ctrlKey || e.metaKey) && k === "z") {
          if (penActive) {
            e.preventDefault();
            undoPenStroke();
          }
        } else if (e.key === "Escape" || e.key === "Esc") {
          if (laserActive || penActive) {
            setLaserActive(false);
            setPenActive(false);
            e.preventDefault();
          }
        }
      });

`;
}
