/**
 * 页面 3D 鼠标视差（P2-1）：mousemove 归一化指针位置 → rAF 节流 + lerp 平滑微旋转
 *
 * 受构建期 parallax 开关条件拼装（关闭时整节不拼装，renderSlide 内经 typeof 守卫调用安全降级）。
 * 视差页 transform 由本节合成（zoom 前缀 + rotateX/rotateY 内联写入）；翻页归零复位，
 * 转场期间（isTransitioning）暂停写入避免与幽灵节点转场动画撕裂；触屏/无精确指针设备
 * 与 prefers-reduced-motion 自动禁用。
 */
export function getParallaxSection(): string {
  return `      // ===== 页面 3D 鼠标视差（P2-1）=====
      let parallaxEnabled = false;
      let parallaxIntensity = 1;
      let parallaxZoomPrefix = "";
      let parallaxTargetRx = 0;
      let parallaxTargetRy = 0;
      let parallaxCurRx = 0;
      let parallaxCurRy = 0;
      let parallaxRafId = null;

      // 触屏 / 无精确指针设备自动禁用视差（避免触摸设备无意义的指针跟随）
      function isCoarsePointerDevice() {
        try {
          return !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
        } catch (e) { return false; }
      }

      // 每页渲染后调用：解析视差强度（"on" 或 1~10）、挂类并归零复位角度
      function setupStandaloneParallax(slide, zoomScale) {
        parallaxRafReset();
        parallaxEnabled = false;
        const raw = slide && slide.frontmatter ? slide.frontmatter.parallax : undefined;
        let intensity = null;
        if (raw === true || raw === "on" || raw === "true" || raw === "") {
          intensity = 1;
        } else if (raw !== undefined && raw !== null && raw !== false && raw !== "false" && raw !== "off" && raw !== "none") {
          const n = typeof raw === "number" ? raw : parseFloat(String(raw).trim());
          if (isFinite(n) && n > 0) intensity = Math.max(1, Math.min(10, Math.round(n)));
        }
        if (intensity === null || prefersReducedMotion() || isCoarsePointerDevice()) {
          container.classList.remove("slides-parallax");
          if (viewport) viewport.classList.remove("slides-parallax-stage");
          return;
        }
        parallaxEnabled = true;
        parallaxIntensity = intensity;
        parallaxZoomPrefix = (zoomScale && zoomScale !== 1) ? "scale(" + zoomScale + ") " : "";
        container.classList.add("slides-parallax");
        if (viewport) viewport.classList.add("slides-parallax-stage");
        applyParallaxTransform();
      }

      function applyParallaxTransform() {
        container.style.transform = parallaxZoomPrefix + "rotateX(" + parallaxCurRx.toFixed(3) + "deg) rotateY(" + parallaxCurRy.toFixed(3) + "deg)";
      }

      function parallaxRafReset() {
        parallaxTargetRx = 0;
        parallaxTargetRy = 0;
        parallaxCurRx = 0;
        parallaxCurRy = 0;
        if (parallaxRafId !== null) {
          cancelAnimationFrame(parallaxRafId);
          parallaxRafId = null;
        }
      }

      // rAF 节流 + lerp 平滑：当前角度逐帧逼近目标角度，收敛后停止循环（下次 mousemove 重新拉起）
      function parallaxFrame() {
        parallaxRafId = null;
        if (!parallaxEnabled || isTransitioning) return;
        parallaxCurRx += (parallaxTargetRx - parallaxCurRx) * 0.12;
        parallaxCurRy += (parallaxTargetRy - parallaxCurRy) * 0.12;
        if (Math.abs(parallaxTargetRx - parallaxCurRx) < 0.01 && Math.abs(parallaxTargetRy - parallaxCurRy) < 0.01) {
          parallaxCurRx = parallaxTargetRx;
          parallaxCurRy = parallaxTargetRy;
        }
        applyParallaxTransform();
        if (parallaxCurRx !== parallaxTargetRx || parallaxCurRy !== parallaxTargetRy) {
          parallaxRafId = requestAnimationFrame(parallaxFrame);
        }
      }

      // 全局指针追踪：仅精确指针设备注册；默认角度系数 ±1.5° × 强度档位
      if (!isCoarsePointerDevice()) {
        window.addEventListener("mousemove", (e) => {
          if (!parallaxEnabled || isTransitioning || prefersReducedMotion()) return;
          if (!viewport) return;
          const rect = viewport.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
          const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
          parallaxTargetRy = nx * 1.5 * parallaxIntensity;
          parallaxTargetRx = -ny * 1.5 * parallaxIntensity;
          if (parallaxRafId === null) {
            parallaxRafId = requestAnimationFrame(parallaxFrame);
          }
        }, { passive: true });
      }

`;
}
