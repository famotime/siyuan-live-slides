/**
 * 幻灯片页内动效编排（stagger 交错、描线准备、CountUp/Typewriter/Marquee/Odo、自动播视频同步）
 */
export function getSlideAnimationsSection(): string {
  return `      // P2-4 翻牌滚轮（odo）：目标文本逐字符竖向滚轮——数字位 strip 逐步滚动到位（左起逐位错峰，
      // 全部在 duration 内收敛），非数字字符（汉字/符号）直接淡入（开放问题决议）
      function runStandaloneOdo(el, text, duration) {
        if (!el) return;
        el.textContent = "";
        const display = document.createElement("span");
        display.className = "slides-odo-display";
        const chars = Array.from(String(text));
        const timers = [];
        chars.forEach((ch, idx) => {
          const col = document.createElement("span");
          col.className = "slides-odo-char";
          if (/[0-9]/.test(ch)) {
            const target = parseInt(ch, 10);
            const strip = document.createElement("span");
            strip.className = "slides-odo-strip";
            for (let d = 0; d <= target; d++) {
              const item = document.createElement("span");
              item.className = "slides-odo-item";
              item.textContent = String(d);
              strip.appendChild(item);
            }
            col.appendChild(strip);
            const stepMs = Math.max(40, Math.floor(duration / Math.max(target + 1, 1)));
            let cur = 0;
            const stepFn = () => {
              if (cur >= target) return;
              cur++;
              strip.style.transform = "translateY(-" + (cur * 1.25).toFixed(2) + "em)";
              timers.push(setTimeout(stepFn, stepMs));
            };
            // 逐位错峰启动：左侧数字先起滚，营造里程感
            timers.push(setTimeout(stepFn, 30 + idx * 40));
          } else {
            // 非数字字符直接淡入
            col.classList.add("slides-odo-fadein");
            col.textContent = ch;
          }
          display.appendChild(col);
        });
        el.appendChild(display);
        return () => {
          for (const t of timers) clearTimeout(t);
        };
      }

      function triggerStandaloneBlockReveal(el) {
        if (!el) return;
        if (el.classList.contains("slides-motion-draw")) {
          const shapes = el.querySelectorAll("svg path, svg circle, svg line, svg polyline, svg rect, svg ellipse, svg polygon");
          let prepared = 0;
          shapes.forEach(shape => {
            let len = 0;
            try {
              if (typeof shape.getTotalLength === "function") len = shape.getTotalLength();
            } catch (e) { len = 0; }
            if (!isFinite(len) || len <= 0) len = 1200;
            shape.style.setProperty("--len", String(Math.ceil(len)));
            prepared++;
          });
          if (prepared === 0) {
            el.classList.remove("slides-motion-draw");
            el.classList.add("slides-motion-fade-in");
          }
        }
        if (el.hasAttribute("data-slides-anim")) {
          runSlideAnimationsForList([el]);
        }
      }

      function runSlideAnimationsForList(animNodes) {
        animNodes.forEach(node => {
          if (node.classList.contains("v-click-hidden")) return;
          const animType = node.getAttribute("data-slides-anim");
          if (animType === "marquee") {
            // P2-4 跑马灯轨道装配：目标文本写入 data-marquee-text（::after 经 attr() 双份拼接无缝循环）
            if (node.classList.contains("slides-anim-marquee")) {
              const trackEl = node.querySelector("p, h1, h2, h3, h4, h5, h6, span, strong") || node;
              const trackText = (trackEl.textContent || "").trim();
              if (trackText) {
                trackEl.setAttribute("data-marquee-text", trackText);
                trackEl.classList.add("slides-marquee-track");
              }
            }
            return;
          }
          if (animType === "countup") {
            const targetEl = node.querySelector(".slides-countup-target") || node.querySelector("p, h1, h2, h3, h4, h5, h6, span, strong") || node;
            if (!targetEl.getAttribute("data-anim-original")) {
              targetEl.setAttribute("data-anim-original", targetEl.textContent || "");
            }
            const toVal = parseFloat(node.getAttribute("data-countup-to") || "0");
            const fromVal = parseFloat(node.getAttribute("data-countup-from") || "0");
            const durationVal = parseInt(node.getAttribute("data-anim-duration") || "1500", 10);
            const decimalsVal = parseInt(node.getAttribute("data-countup-decimals") || "0", 10);
            const prefixVal = node.getAttribute("data-countup-prefix") || "";
            const suffixVal = node.getAttribute("data-countup-suffix") || "";
            const startTime = performance.now();
            const easeOutExpo = t => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t));
            function update(now) {
              const elapsed = now - startTime;
              const progress = Math.min(1, Math.max(0, elapsed / durationVal));
              const current = fromVal + (toVal - fromVal) * easeOutExpo(progress);
              targetEl.textContent = prefixVal + current.toFixed(decimalsVal) + suffixVal;
              if (progress < 1) {
                requestAnimationFrame(update);
              }
            }
            targetEl.textContent = prefixVal + fromVal.toFixed(decimalsVal) + suffixVal;
            requestAnimationFrame(update);
          } else if (animType === "typewriter") {
            const targetEl = node.querySelector("p, h1, h2, h3, h4, h5, h6, span, code") || node;
            if (targetEl !== node) {
              node.classList.remove("slides-typewriter-cursor");
              targetEl.classList.add("slides-typewriter-cursor");
            }
            if (!targetEl.getAttribute("data-anim-original")) {
              targetEl.setAttribute("data-anim-original", targetEl.textContent || "");
            }
            const fullText = targetEl.getAttribute("data-anim-original") || targetEl.textContent || "";
            const durationVal = parseInt(node.getAttribute("data-anim-duration") || "1500", 10);
            const stepMs = durationVal / Math.max(fullText.length, 1);
            let idx = 0;
            targetEl.textContent = "";
            function step() {
              idx++;
              targetEl.textContent = fullText.slice(0, idx);
              if (idx < fullText.length) {
                setTimeout(step, stepMs);
              }
            }
            setTimeout(step, stepMs);
          } else if (animType === "odo") {
            // P2-4 翻牌滚轮：目标文本逐字符竖向滚轮（数字位滚动、非数字位淡入）
            const targetEl = node.querySelector(".slides-countup-target") || node.querySelector("p, h1, h2, h3, h4, h5, h6, span, strong") || node;
            if (!targetEl.getAttribute("data-anim-original")) {
              targetEl.setAttribute("data-anim-original", targetEl.textContent || "");
            }
            const odoText = targetEl.getAttribute("data-anim-original") || targetEl.textContent || "";
            const odoDuration = parseInt(node.getAttribute("data-anim-duration") || "1500", 10);
            runStandaloneOdo(targetEl, odoText, odoDuration);
          }
        });
      }

      function runSlideAnimations(container) {
        if (!container) return;
        const drawNodes = container.querySelectorAll(".slides-motion-draw");
        drawNodes.forEach(node => {
          const shapes = node.querySelectorAll("svg path, svg circle, svg line, svg polyline, svg rect, svg ellipse, svg polygon");
          let prepared = 0;
          shapes.forEach(shape => {
            let len = 0;
            try {
              if (typeof shape.getTotalLength === "function") len = shape.getTotalLength();
            } catch (e) { len = 0; }
            if (!isFinite(len) || len <= 0) len = 1200;
            shape.style.setProperty("--len", String(Math.ceil(len)));
            prepared++;
          });
          if (prepared === 0) {
            node.classList.remove("slides-motion-draw");
            node.classList.add("slides-motion-fade-in");
          }
        });
        runSlideAnimationsForList(container.querySelectorAll("[data-slides-anim]"));
      }

      function syncAutoplayVideos(targetContainer) {
        const host = targetContainer || container;
        if (!host) return;
        const doSync = () => {
          const videos = host.querySelectorAll("video");
          videos.forEach((v) => {
            const box = v.closest("[data-autoplay]");
            const isAuto = v.hasAttribute("autoplay") || v.autoplay || (box && box.getAttribute("data-autoplay") === "true");
            if (isAuto) {
              v.muted = true;
              v.defaultMuted = true;
              v.setAttribute("muted", "");
              v.playsInline = true;
              v.setAttribute("playsinline", "");
              const playFn = () => {
                if (!v.paused) return;
                v.muted = true;
                v.defaultMuted = true;
                const p = v.play();
                if (p !== undefined) {
                  p.catch(() => {
                    v.muted = true;
                    v.defaultMuted = true;
                    setTimeout(() => { if (v.paused) v.play().catch(() => {}); }, 150);
                  });
                }
              };
              playFn();
              if (!v.__autoplayBound) {
                v.__autoplayBound = true;
                v.addEventListener("loadedmetadata", playFn);
                v.addEventListener("canplay", playFn);
              }
            }
          });
        };
        setTimeout(doSync, 60);
        setTimeout(doSync, 200);
      }

      // 页面级交错入场（stagger）：按 DOM 顺序为入场动效块写入递增 --stagger-i，
      // 延迟在 CSS 层合成为 calc(--motion-delay + i * --stagger-step)；显式设置 --motion-delay 的块跳过自动交错。
      // 页面未配置 stagger 时回退文档级 config.stagger；两者均无则不启用。
      function applySlideStagger(rootEl, slideData, globalConfig) {
        if (!rootEl) return;
        const pageStagger = slideData && slideData.frontmatter ? slideData.frontmatter.stagger : undefined;
        const rawStagger = pageStagger !== undefined && pageStagger !== null ? pageStagger : (globalConfig ? globalConfig.stagger : undefined);
        if (rawStagger === undefined || rawStagger === null || rawStagger === "") return;
        if (rawStagger === "false" || rawStagger === false || rawStagger === "off" || rawStagger === "none") return;
        let stepMs = 100;
        if (rawStagger !== "auto" && rawStagger !== "true" && rawStagger !== true) {
          const n = parseFloat(String(rawStagger));
          if (!isFinite(n) || n <= 0) return;
          stepMs = Math.min(2000, Math.round(n));
        }
        // fact 数据条卡片参与交错：与入场动效块按 DOM 顺序统一编号（卡片上的 --stagger-i 由数据条动画继承）
        const motionNodes = rootEl.querySelectorAll('[class*="slides-motion-"], .fact-stat-card');
        let idx = 0;
        motionNodes.forEach((node) => {
          if (node.classList.contains("v-click-hidden")) return;
          // 显式延迟优先：已内联设置 --motion-delay 的块不参与自动交错编号
          if (node.style && node.style.getPropertyValue("--motion-delay")) return;
          node.style.setProperty("--stagger-i", String(idx));
          idx++;
        });
        if (idx > 0) {
          rootEl.style.setProperty("--stagger-step", stepMs + "ms");
        }
      }

`;
}
