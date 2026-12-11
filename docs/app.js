const chatEl = document.getElementById("chat");
const composerEl = document.getElementById("composer");
const promptInput = document.getElementById("promptInput");
const sendBtn = document.getElementById("sendBtn");
const modelSelect = document.getElementById("modelSelect");
const settingsBtn = document.getElementById("settingsBtn");
const settingsPanel = document.getElementById("settingsPanel");
const apiUrlInput = document.getElementById("apiUrl");
const apiKeyInput = document.getElementById("apiKey");
const saveSettingsBtn = document.getElementById("saveSettings");
const clearBtn = document.getElementById("clearBtn");

let history = [];
const FENCE = String.fromCharCode(96).repeat(3);
const CODE_RE = new RegExp(FENCE + "(\\w*)\\n([\\s\\S]*?)" + FENCE, "g");

apiUrlInput.value = localStorage.getItem("canvil_url") || "http://127.0.0.1:8000";
apiKeyInput.value = localStorage.getItem("canvil_key") || "canvil-local-secret";

settingsBtn.onclick = () => settingsPanel.classList.toggle("hidden");
saveSettingsBtn.onclick = () => {
  localStorage.setItem("canvil_url", apiUrlInput.value.trim().replace(/\/+$/, ""));
  localStorage.setItem("canvil_key", apiKeyInput.value.trim());
  settingsPanel.classList.add("hidden");
};

clearBtn.onclick = () => {
  history = [];
  chatEl.innerHTML = '<div class="empty-state"><h2>Canvil</h2><p>Rozmowa wyczyszczona. Wpisz nowe polecenie.</p></div>';
};

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

function renderMarkdown(text) {
  return escapeHtml(text).replace(CODE_RE, (_, lang, code) => "<pre><code>" + code + "</code></pre>");
}

function appendMessage(role, label, content = "") {
  const empty = chatEl.querySelector(".empty-state");
  if (empty) empty.remove();
  const div = document.createElement("div");
  div.className = "msg " + role;
  div.innerHTML = '<div class="meta">' + label + '</div><div class="body">' + renderMarkdown(content) + '</div>';
  chatEl.appendChild(div);
  chatEl.scrollTop = chatEl.scrollHeight;
  return div.querySelector(".body");
}

promptInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    composerEl.requestSubmit();
  }
});

composerEl.addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = promptInput.value.trim();
  if (!text) return;

  const baseUrl = (localStorage.getItem("canvil_url") || apiUrlInput.value).trim().replace(/\/+$/, "");
  const apiKey = (localStorage.getItem("canvil_key") || apiKeyInput.value).trim();
  const model = modelSelect.value;

  promptInput.value = "";
  sendBtn.disabled = true;
  appendMessage("user", "Ty", text);
  history.push({ role: "user", content: text });

  const bodyEl = appendMessage("assistant", "Canvil • " + model, "Przetwarzanie...");
  let fullReply = "";

  try {
    const res = await fetch(baseUrl + "/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + apiKey },
      body: JSON.stringify({ model, messages: history, stream: true }),
    });
    if (!res.ok) throw new Error("HTTP " + res.status + ": " + await res.text());

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop();

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (payload === "[DONE]") break;
        try {
          const json = JSON.parse(payload);
          const delta = json.choices?.[0]?.delta?.content || "";
          if (delta) {
            fullReply += delta;
            bodyEl.innerHTML = renderMarkdown(fullReply);
            chatEl.scrollTop = chatEl.scrollHeight;
          }
        } catch {}
      }
    }
    history.push({ role: "assistant", content: fullReply });
  } catch (err) {
    bodyEl.innerHTML = '<span style="color:#f87171">Błąd połączenia z serwerem Canvil: ' + escapeHtml(err.message) + '</span>';
  } finally {
    sendBtn.disabled = false;
  }
});
