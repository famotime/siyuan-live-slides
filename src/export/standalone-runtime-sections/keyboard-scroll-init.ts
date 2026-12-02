/**
 * 滚轮/键盘事件处理、触摸滑动翻页、idle 光标隐藏、B/W 黑白屏与启动初始化
 */
export function getKeyboardScrollInitSection(): string {
  return `      function canElementScrollY(el, deltaY) {
        let cur = el;
        while (cur && cur !== document.body && cur !== document.documentElement) {
          if (cur.classList && (cur.classList.contains("slides-viewport") || cur.classList.contains("slides-stage") || cur.classList.contains("slide-container"))) {
            break;
          }
          const style = window.getComputedStyle(cur);
          const overflowY = style.overflowY;
          if (overflowY === "auto" || overflowY === "scroll") {
            const maxScroll = cur.scrollHeight - cur.clientHeight;
            if (maxScroll > 2) {
              if (deltaY > 0 && cur.scrollTop < maxScroll - 1) return true;
              if (deltaY < 0 && cur.scrollTop > 1) return true;
            }
          }
          cur = cur.parentElement;
        }
        return false;
      }

      // 滚轮累加器（P1-4）：350ms 窗口内累计 deltaY，阈值 40 触发翻页；窗口滚动+清零共同防连发
      const WHEEL_ACC_THRESHOLD = 40;
      const WHEEL_WINDOW_MS = 350;
      let wheelAcc = 0;
      let wheelWindowStart = 0;

      window.addEventListener("wheel", (e) => {
        if (isLightboxOpen) {
          if (typeof handleLightboxWheel === "function") {
            handleLightboxWheel(e);
          }
          return;
        }
        // 遥控配对浮层或总览打开时禁止滚轮触发翻页
        if (typeof isRemoteOverlayOpen === "function" && isRemoteOverlayOpen()) {
          e.preventDefault();
          return;
        }
        // 总览打开时滚轮交给总览列表原生滚动，不触发翻页
        if (overviewOpen) return;
        if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;

        const target = e.target instanceof Element ? e.target : e.target?.parentElement;
        if (target && canElementScrollY(target, e.deltaY)) return;

        e.preventDefault();
        const now = Date.now();
        if (now - wheelWindowStart > WHEEL_WINDOW_MS) {
          wheelAcc = 0;
          wheelWindowStart = now;
        }
        wheelAcc += e.deltaY;
        if (Math.abs(wheelAcc) >= WHEEL_ACC_THRESHOLD) {
          const dir = wheelAcc > 0 ? 1 : -1;
          wheelAcc = 0;
          if (dir > 0) {
            goNext();
          } else {
            goPrev();
          }
        }
      }, { passive: false });

      // 触摸滑动翻页（P1-4）：横向位移 >50px 且 >1.2× 纵向分量判定
      let touchStartX = 0;
      let touchStartY = 0;
      let touchTracking = false;
      window.addEventListener("touchstart", (e) => {
        if (isLightboxOpen || overviewOpen) {
          touchTracking = false;
          return;
        }
        if (!e.touches || e.touches.length !== 1) {
          touchTracking = false;
          return;
        }
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        touchTracking = true;
      }, { passive: true });
      window.addEventListener("touchend", (e) => {
        if (!touchTracking || isLightboxOpen || overviewOpen) return;
        touchTracking = false;
        const t = e.changedTouches && e.changedTouches[0];
        if (!t) return;
        const dx = t.clientX - touchStartX;
        const dy = t.clientY - touchStartY;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          if (dx < 0) goNext();
          else goPrev();
        }
      }, { passive: true });

      // idle 光标隐藏（P1-4）：2.6s 无输入 body.slides-idle；批注指针模式（激光笔/画笔）永不 idle
      const SLIDES_IDLE_HIDE_MS = 2600;
      let idleHideTimer = 0;
      function armIdleHideTimer() {
        document.body.classList.remove("slides-idle");
        if (idleHideTimer) clearTimeout(idleHideTimer);
        if (typeof isAnnotationPointerMode === "function" && isAnnotationPointerMode()) return;
        idleHideTimer = setTimeout(() => {
          if (typeof isAnnotationPointerMode === "function" && isAnnotationPointerMode()) return;
          document.body.classList.add("slides-idle");
        }, SLIDES_IDLE_HIDE_MS);
      }
      window.addEventListener("mousemove", armIdleHideTimer, { passive: true });
      window.addEventListener("keydown", armIdleHideTimer, { passive: true });
      armIdleHideTimer();

      // B/W 黑白屏遮罩（P1-4，standalone）：B 键黑屏 / W 键白屏，再按同键或翻页自动退出
      const screenShieldEl = document.createElement("div");
      screenShieldEl.className = "slides-screen-shield";
      screenShieldEl.style.display = "none";
      document.body.appendChild(screenShieldEl);
      let screenShieldMode = "";
      function setScreenShield(mode) {
        screenShieldMode = mode;
        if (!mode) {
          screenShieldEl.style.display = "none";
          screenShieldEl.className = "slides-screen-shield";
          return;
        }
        screenShieldEl.className = "slides-screen-shield slides-screen-shield--" + mode;
        screenShieldEl.style.display = "block";
      }
      function clearScreenShield() {
        if (screenShieldMode) setScreenShield("");
      }
      function isShieldEditableTarget(t) {
        return !!(t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable));
      }

      document.addEventListener("click", (e) => {
        if (isLightboxOpen) {
          if (typeof lightboxHasMoved !== "undefined" && lightboxHasMoved) {
            lightboxHasMoved = false;
            e.stopPropagation();
            return;
          }
          const target = e.target instanceof Element ? e.target : e.target?.parentElement;
          const isMediaItself = target && target.closest && target.closest(".slides-lightbox-img, .slides-lightbox-video");
          if (!isMediaItself) {
            e.stopPropagation();
            closeLightbox();
          }
          return;
        }
        // 总览打开时空白点击由总览层自身处理，不触发底层翻页
        if (overviewOpen) return;
        // 遥控配对浮层打开时不触发底层空白点击翻页
        if (typeof isRemoteOverlayOpen === "function" && isRemoteOverlayOpen()) return;
        // 批注指针模式（激光笔/画笔）下点击不触发翻页与跳转
        if (typeof isAnnotationPointerMode === "function" && isAnnotationPointerMode()) return;
        if (e.button !== 0) return;
        const targetEl = e.target instanceof Element ? e.target : e.target?.parentElement;
        if (!targetEl || !targetEl.closest) return;

        const hasPendingMask = currentMaskConfig && (currentMaskStep < currentMaskConfig.totalSteps);
        if (hasPendingMask) {
          const isBottomControls = targetEl.closest(".controls-bar, .controls, .slides-toc");
          if (isBottomControls) return;
          e.preventDefault();
          e.stopPropagation();
          goNext();
          return;
        }

        const refEl = targetEl.closest("[data-ref-id]");
        if (refEl) {
          const id = refEl.getAttribute("data-ref-id");
          if (id) {
            window.open("siyuan://blocks/" + id, "_blank");
            return;
          }
        }

        // 媒体点击唤起 Lightbox 放大模态
        const mediaEl = targetEl.closest(".slide-content img, .slide-content video");
        if (mediaEl && !mediaEl.closest(".controls, .controls-bar, button, a")) {
          e.stopPropagation();
          const isVideo = mediaEl.tagName.toLowerCase() === "video";
          const src = isVideo ? (mediaEl.currentSrc || mediaEl.src || mediaEl.querySelector("source")?.src) : mediaEl.src;
          if (src) {
            openLightbox(isVideo ? "video" : "image", src, mediaEl.alt || "");
            return;
          }
        }

        const selection = window.getSelection ? window.getSelection().toString().trim() : "";
        if (selection.length > 0) return;

        const isComponent = targetEl.closest(
          ".slide-block, .controls-bar, .image-right-img-container, .image-left-img-container, .controls, img, video, audio, button, a, input, textarea, select, [data-clickable], [data-ref-id], .slides-toc, .empty-state"
        );
        if (isComponent) return;

        const isLeft = e.clientX < window.innerWidth / 2;
        if (isLeft) {
          goPrev();
        } else {
          goNext();
        }
      });

      // B/W 键位：可输入元素与修饰键组合中不拦截
      window.addEventListener("keydown", (e) => {
        if (isLightboxOpen || overviewOpen) return;
        if (isShieldEditableTarget(e.target)) return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const k = String(e.key || "").toLowerCase();
        if (k === "b") {
          e.preventDefault();
          setScreenShield(screenShieldMode === "black" ? "" : "black");
        } else if (k === "w") {
          e.preventDefault();
          setScreenShield(screenShieldMode === "white" ? "" : "white");
        } else if (e.key === "Escape" || e.key === "Esc") {
          if (screenShieldMode) setScreenShield("");
        }
      });

      // 页面隐藏时节能暂停常驻动态背景动画（P1-4）
      function syncStandaloneBgMotionPause() {
        document.body.classList.toggle("slides-bg-paused", Boolean(document.hidden));
      }
      document.addEventListener("visibilitychange", syncStandaloneBgMotionPause);
      syncStandaloneBgMotionPause();

      renderSlide(0);
      updateScale();
    })();`;
}
