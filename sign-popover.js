(function () {
  const scriptEl = document.currentScript;
  const basePath = scriptEl && scriptEl.getAttribute("src") && scriptEl.getAttribute("src").startsWith("../") ? "../" : "";

  const cacheMap = { sign: null, mark: null, rule: null };
  const fetchPromises = { sign: null, mark: null, rule: null };
  let activeLink = null;
  let hoverTimer = null;
  let hideTimer = null;
  let isModalMode = false;

  function normNum(s) {
    return String(s || "").trim().toLowerCase().replace(/\./g, "-");
  }

  function cleanDesc(raw) {
    let text = String(raw || "");
    text = text.split(/[-]{5,}|<\*>|Наказание за нарушение/i)[0];
    text = text.replace(/\s+/g, " ").trim();
    if (text.length > 340) {
      text = text.slice(0, 337).replace(/\s+\S*$/, "") + "…";
    }
    return text;
  }

  function loadData(kind) {
    if (cacheMap[kind]) return Promise.resolve(cacheMap[kind]);
    if (fetchPromises[kind]) return fetchPromises[kind];
    const file = kind === "mark" ? "data/markings.json" : kind === "rule" ? "data/rules.json" : "data/signs.json";
    const label = kind === "mark" ? "Разметка" : kind === "rule" ? "ПДД РФ, п." : "Знак";
    fetchPromises[kind] = fetch(basePath + file)
      .then((r) => r.json())
      .then((groups) => {
        const map = Object.create(null);
        (groups || []).forEach((g) => {
          (g.items || []).forEach((item) => {
            map[normNum(item.number)] = {
              label,
              number: item.number,
              title: item.title || g.category || "Правила дорожного движения",
              desc: cleanDesc(item.description || item.text),
              image: item.image ? basePath + item.image : ""
            };
          });
        });
        cacheMap[kind] = map;
        return map;
      })
      .catch(() => null);
    return fetchPromises[kind];
  }

  let styleInjected = false;
  let backdropEl = null;
  let cardEl = null;

  function ensureUI() {
    if (!styleInjected) {
      styleInjected = true;
      const st = document.createElement("style");
      st.textContent = `
        .sp-backdrop {
          position: fixed; inset: 0; background: rgba(5, 10, 20, 0.65);
          z-index: 9998; display: none; align-items: flex-end; justify-content: center;
          padding: 12px; backdrop-filter: blur(4px);
        }
        .sp-backdrop.is-open { display: flex; }
        .sp-card {
          position: fixed; z-index: 9999; width: min(370px, calc(100vw - 24px));
          background: var(--surface, #131b2b); color: var(--text, #f1f5f9);
          border: 1px solid var(--border-hi, rgba(96, 165, 250, 0.45));
          border-radius: var(--radius-sm, 14px);
          box-shadow: var(--elev-3, 0 18px 44px rgba(0, 0, 0, 0.52));
          padding: 14px 16px; font-family: inherit; font-size: 14px; line-height: 1.45;
          display: none; box-sizing: border-box;
        }
        .sp-card.is-open { display: block; animation: spFade .16s ease-out; }
        .sp-card.is-modal {
          position: relative; width: min(440px, 100%); max-height: 82vh;
          overflow-y: auto; margin-bottom: env(safe-area-inset-bottom, 8px);
        }
        @keyframes spFade { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
        .sp-head { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
        .sp-img-wrap {
          flex: 0 0 64px; width: 64px; height: 64px; border-radius: 10px;
          background: #ffffff; border: 1px solid var(--border, rgba(148, 163, 184, 0.2));
          display: flex; align-items: center; justify-content: center; padding: 6px; box-sizing: border-box;
        }
        .sp-img-wrap img { max-width: 100%; max-height: 100%; object-fit: contain; display: block; }
        .sp-meta { flex: 1; min-width: 0; }
        .sp-badge {
          display: inline-block; font-size: 12px; font-weight: 700;
          padding: 2px 8px; border-radius: 6px;
          background: var(--accent-soft, rgba(59, 130, 246, 0.16));
          color: var(--accent, #3b82f6); margin-bottom: 4px;
        }
        .sp-title {
          font-weight: 700; font-size: 15px; line-height: 1.3; margin: 0;
          color: var(--text, #f1f5f9);
        }
        .sp-close {
          align-self: flex-start; background: var(--surface-2, #1a2438);
          border: 1px solid var(--border, rgba(148, 163, 184, 0.15));
          border-radius: 8px; color: var(--muted, #94a3b8);
          font-size: 16px; line-height: 1; cursor: pointer; padding: 6px 9px; display: none;
        }
        .sp-card.is-modal .sp-close { display: block; }
        .sp-desc { margin: 0 0 12px; color: var(--muted, #94a3b8); font-size: 13.5px; line-height: 1.5; }
        .sp-foot {
          display: flex; justify-content: flex-end; padding-top: 8px;
          border-top: 1px solid var(--border, rgba(148, 163, 184, 0.15));
        }
        .sp-more {
          display: inline-flex; align-items: center; gap: 4px;
          font-size: 13px; font-weight: 600; color: var(--accent, #3b82f6); text-decoration: none;
        }
        .sp-more:hover { text-decoration: underline; }
      `;
      document.head.appendChild(st);
    }

    if (!backdropEl) {
      backdropEl = document.createElement("div");
      backdropEl.className = "sp-backdrop";
      cardEl = document.createElement("div");
      cardEl.className = "sp-card";
      cardEl.setAttribute("role", "dialog");
      backdropEl.appendChild(cardEl);
      document.body.appendChild(backdropEl);

      backdropEl.addEventListener("click", (e) => {
        if (e.target === backdropEl) closeUI();
      });
      cardEl.addEventListener("mouseenter", () => {
        if (!isModalMode) clearTimeout(hideTimer);
      });
      cardEl.addEventListener("mouseleave", () => {
        if (!isModalMode) scheduleHide();
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeUI();
      });
    }
  }

  function closeUI() {
    clearTimeout(hoverTimer);
    clearTimeout(hideTimer);
    activeLink = null;
    if (!cardEl) return;
    cardEl.classList.remove("is-open", "is-modal");
    backdropEl.classList.remove("is-open");
    if (cardEl.parentNode !== backdropEl) {
      backdropEl.appendChild(cardEl);
    }
  }

  function scheduleHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      if (!isModalMode) closeUI();
    }, 180);
  }

  function positionPopover(link) {
    const rect = link.getBoundingClientRect();
    const cw = cardEl.offsetWidth || 340;
    const ch = cardEl.offsetHeight || 180;
    let left = rect.left + rect.width / 2 - cw / 2;
    left = Math.max(12, Math.min(window.innerWidth - cw - 12, left));
    let top = rect.bottom + 8;
    if (top + ch > window.innerHeight - 12 && rect.top - ch - 8 > 12) {
      top = rect.top - ch - 8;
    }
    cardEl.style.left = Math.round(left) + "px";
    cardEl.style.top = Math.round(top) + "px";
  }

  function renderCard(item, href, modal) {
    ensureUI();
    isModalMode = modal;
    cardEl.innerHTML = `
      <div class="sp-head">
        ${item.image ? `<div class="sp-img-wrap"><img src="${item.image}" alt="${item.label || 'Знак'} ${item.number}"></div>` : ""}
        <div class="sp-meta">
          <span class="sp-badge">${item.label || 'Знак'} ${item.number}</span>
          <h4 class="sp-title">${item.title}</h4>
        </div>
        <button type="button" class="sp-close" aria-label="Закрыть">✕</button>
      </div>
      ${item.desc ? `<p class="sp-desc">${item.desc}</p>` : ""}
      <div class="sp-foot">
        <a href="${href}" target="_blank" rel="noopener" class="sp-more">Подробнее в справочнике →</a>
      </div>
    `;
    cardEl.querySelector(".sp-close").addEventListener("click", closeUI);

    if (modal) {
      cardEl.style.left = "";
      cardEl.style.top = "";
      if (cardEl.parentNode !== backdropEl) backdropEl.appendChild(cardEl);
      backdropEl.classList.add("is-open");
      cardEl.classList.add("is-open", "is-modal");
    } else {
      backdropEl.classList.remove("is-open");
      cardEl.classList.remove("is-modal");
      if (cardEl.parentNode !== document.body) document.body.appendChild(cardEl);
      cardEl.classList.add("is-open");
      positionPopover(activeLink);
    }
  }

  function getSignLink(target) {
    const a = target && target.closest ? target.closest("a[href*='#sign-'], a[href*='#mark-'], a[href*='#p-']") : null;
    if (!a || (cardEl && cardEl.contains(a))) return null;
    return a;
  }

  function extractKey(a) {
    const hash = a.getAttribute("href").split("#")[1] || "";
    return { kind: hash.startsWith("mark-") ? "mark" : hash.startsWith("p-") ? "rule" : "sign", key: hash.replace(/^(?:sign|mark|p)-/, "") };
  }

  const isTouchLike = () => window.matchMedia("(hover: none), (pointer: coarse)").matches;

  // Десктоп: наведение мышкой
  document.addEventListener("mouseover", (e) => {
    if (isTouchLike()) return;
    const a = getSignLink(e.target);
    if (!a) return;
    clearTimeout(hideTimer);
    if (activeLink === a && cardEl && cardEl.classList.contains("is-open")) return;
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(async () => {
      activeLink = a;
      const info = extractKey(a);
      const map = await loadData(info.kind);
      if (!map || activeLink !== a) return;
      const item = map[info.key];
      if (item) renderCard(item, a.getAttribute("href"), false);
    }, 120);
  });

  document.addEventListener("mouseout", (e) => {
    if (isTouchLike()) return;
    const a = getSignLink(e.target);
    if (!a) return;
    clearTimeout(hoverTimer);
    scheduleHide();
  });

  // Мобилка / тач: клик открывает модалку
  document.addEventListener("click", async (e) => {
    const a = getSignLink(e.target);
    if (!a) return;
    if (!isTouchLike()) return; // На ПК обычный клик переходит в справочник
    e.preventDefault();
    const info = extractKey(a);
    const map = await loadData(info.kind);
    if (!map) {
      window.open(a.getAttribute("href"), "_blank", "noopener");
      return;
    }
    const item = map[info.key];
    if (item) {
      activeLink = a;
      renderCard(item, a.getAttribute("href"), true);
    } else {
      window.open(a.getAttribute("href"), "_blank", "noopener");
    }
  });
})();
