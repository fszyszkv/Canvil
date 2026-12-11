(function () {
  const DEFAULT_API = localStorage.getItem("canvil_usage_api") || "";
  const STYLE_ID = "canvil-usage-style";

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent = `
      .canvil-usage-overlay {
        position: fixed; inset: 0; z-index: 99999;
        background: rgba(0, 0, 0, 0.65); backdrop-filter: blur(4px);
        display: grid; place-items: center; padding: 16px;
        font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      }
      .canvil-usage-card {
        width: 100%; max-width: 440px; border-radius: 16px;
        background: #1f1f1f; color: #ececec; border: 1px solid rgba(255,255,255,0.12);
        box-shadow: 0 24px 60px rgba(0,0,0,0.55); overflow: hidden;
      }
      .canvil-usage-head {
        display: flex; justify-content: space-between; align-items: center;
        padding: 16px 20px; border-bottom: 1px solid rgba(255,255,255,0.08);
      }
      .canvil-usage-head h3 { margin: 0; font-size: 16px; font-weight: 600; }
      .canvil-usage-close {
        background: none; border: none; color: #9b9b9b; cursor: pointer;
        font-size: 18px; padding: 2px 6px; border-radius: 6px;
      }
      .canvil-usage-close:hover { background: rgba(255,255,255,0.08); color: #fff; }
      .canvil-usage-body { padding: 18px 20px; display: flex; flex-direction: column; gap: 16px; }
      .canvil-u-row { display: flex; flex-direction: column; gap: 7px; }
      .canvil-u-top { display: flex; justify-content: space-between; font-size: 13px; }
      .canvil-u-label { font-weight: 600; color: #ececec; }
      .canvil-u-val { color: #b5b5b5; font-variant-numeric: tabular-nums; }
      .canvil-bar-bg {
        height: 8px; border-radius: 999px; background: #2f2f2f; overflow: hidden;
      }
      .canvil-bar-fill {
        height: 100%; border-radius: 999px; background: #10a37f; transition: width 0.3s ease;
      }
      .canvil-bar-fill.warn { background: #f59e0b; }
      .canvil-bar-fill.full { background: #ef4444; }
      .canvil-u-reset { font-size: 11.5px; color: #8b8b8b; }
      .canvil-u-cfg {
        border-top: 1px solid rgba(255,255,255,0.08); padding-top: 12px;
        display: flex; flex-direction: column; gap: 6px;
      }
      .canvil-u-cfg label { font-size: 11.5px; color: #9b9b9b; }
      .canvil-u-cfg-row { display: flex; gap: 8px; }
      .canvil-u-cfg input {
        flex: 1; background: #141414; border: 1px solid #333; color: #ececec;
        border-radius: 8px; padding: 7px 10px; font-size: 12.5px; outline: none;
      }
      .canvil-u-cfg button {
        background: #10a37f; color: #fff; border: none; border-radius: 8px;
        padding: 7px 12px; font-size: 12.5px; font-weight: 600; cursor: pointer;
      }
      .canvil-u-cfg button:hover { background: #0d8c6d; }
      .canvil-u-err { font-size: 12px; color: #f87171; }
      .canvil-menu-item {
        display: flex; align-items: center; gap: 8px; width: 100%;
        padding: 8px 12px; border: none; background: transparent;
        color: inherit; font-size: 14px; text-align: left; cursor: pointer;
        border-radius: 6px;
      }
      .canvil-menu-item:hover { background: rgba(255,255,255,0.08); }
    `;
    document.head.appendChild(st);
  }

  function formatDuration(sec) {
    if (sec <= 0) return "za chwilę";
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    if (d > 0) return d + "d " + h + "h";
    if (h > 0) return h + "h " + m + "m";
    return Math.max(1, m) + " min";
  }

  async function getCurrentUserId() {
    try {
      const r = await fetch("/api/user", { credentials: "include" });
      if (r.ok) {
        const u = await r.json();
        return u._id || u.id || u.email || "default";
      }
    } catch {}
    return "default";
  }

  async function openUsageModal() {
    injectStyles();
    const existing = document.getElementById("canvil-usage-modal");
    if (existing) existing.remove();

    const overlay = document.createElement("div");
    overlay.id = "canvil-usage-modal";
    overlay.className = "canvil-usage-overlay";
    const savedApi = localStorage.getItem("canvil_usage_api") || DEFAULT_API;

    overlay.innerHTML = `
      <div class="canvil-usage-card">
        <div class="canvil-usage-head">
          <h3>Canvil • Usage</h3>
          <button class="canvil-usage-close" id="cu-close">✕</button>
        </div>
        <div class="canvil-usage-body">
          <div class="canvil-u-row">
            <div class="canvil-u-top">
              <span class="canvil-u-label">Limit 6-godzinny</span>
              <span class="canvil-u-val" id="cu-6h-val">Ładowanie...</span>
            </div>
            <div class="canvil-bar-bg"><div class="canvil-bar-fill" id="cu-6h-bar" style="width:0%"></div></div>
            <div class="canvil-u-reset" id="cu-6h-reset"></div>
          </div>

          <div class="canvil-u-row">
            <div class="canvil-u-top">
              <span class="canvil-u-label">Limit tygodniowy (7 dni)</span>
              <span class="canvil-u-val" id="cu-7d-val">Ładowanie...</span>
            </div>
            <div class="canvil-bar-bg"><div class="canvil-bar-fill" id="cu-7d-bar" style="width:0%"></div></div>
            <div class="canvil-u-reset" id="cu-7d-reset"></div>
          </div>

          <div id="cu-err" class="canvil-u-err"></div>

          <div class="canvil-u-cfg">
            <label for="cu-api-url">Adres serwera Canvil (np. https://xxxx.lhr.life)</label>
            <div class="canvil-u-cfg-row">
              <input id="cu-api-url" type="text" value="${savedApi}" placeholder="https://xxxx.lhr.life" />
              <button id="cu-refresh" type="button">Odśwież</button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    overlay.querySelector("#cu-close").onclick = () => overlay.remove();
    overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };

    async function loadStats() {
      const apiInput = overlay.querySelector("#cu-api-url");
      const errEl = overlay.querySelector("#cu-err");
      const base = apiInput.value.trim().replace(/\/+$/, "").replace(/\/v1$/, "");
      if (base) localStorage.setItem("canvil_usage_api", base);
      errEl.textContent = "";

      if (!base) {
        errEl.textContent = "Wklej adres serwera Canvil (np. z Google Colab) i kliknij Odśwież.";
        overlay.querySelector("#cu-6h-val").textContent = "—";
        overlay.querySelector("#cu-7d-val").textContent = "—";
        return;
      }

      try {
        const uid = await getCurrentUserId();
        const res = await fetch(base + "/v1/canvil/usage?user=" + encodeURIComponent(uid));
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = await res.json();

        const setBar = (prefix, w) => {
          const pct = Math.min(100, Math.round((w.used / Math.max(1, w.limit)) * 100));
          overlay.querySelector("#cu-" + prefix + "-val").textContent = w.used + " / " + w.limit + " (" + pct + "%)";
          const bar = overlay.querySelector("#cu-" + prefix + "-bar");
          bar.style.width = pct + "%";
          bar.className = "canvil-bar-fill" + (pct >= 100 ? " full" : pct >= 75 ? " warn" : "");
          overlay.querySelector("#cu-" + prefix + "-reset").textContent = "Reset za: " + formatDuration(w.reset_in_sec);
        };

        setBar("6h", data.window_6h);
        setBar("7d", data.window_7d);
      } catch (err) {
        errEl.textContent = "Nie udało się pobrać limitów (" + err.message + ").";
      }
    }

    overlay.querySelector("#cu-refresh").onclick = loadStats;
    loadStats();
  }

  // Automatyczne wstrzyknięcie przycisku "Usage" w menu profilu LibreChat
  const observer = new MutationObserver(() => {
    document.querySelectorAll('[role="menu"]').forEach((menu) => {
      if (menu.querySelector("[data-canvil-usage]")) return;
      const txt = (menu.textContent || "").toLowerCase();
      if (txt.includes("settings") || txt.includes("ustawienia") || txt.includes("log out") || txt.includes("wyloguj")) {
        injectStyles();
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "canvil-menu-item";
        btn.setAttribute("data-canvil-usage", "1");
        btn.innerHTML =
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M12 20V10"/><path d="M18 20V4"/><path d="M6 20v-4"/></svg>' +
          '<span>Usage (6h / 7d)</span>';
        btn.onclick = (e) => {
          e.stopPropagation();
          openUsageModal();
        };
        menu.insertBefore(btn, menu.firstChild);
      }
    });
  });

  observer.observe(document.documentElement, { childList: true, subtree: true });
})();
