const sidebar = document.getElementById("sidebar");
const toggleSidebarBtn = document.getElementById("toggleSidebarBtn");
const closeSidebarBtn = document.getElementById("closeSidebarBtn");
const newChatBtn = document.getElementById("newChatBtn");
const chatListEl = document.getElementById("chatList");
const messagesEl = document.getElementById("messages");
const composerEl = document.getElementById("composer");
const promptInput = document.getElementById("promptInput");
const sendBtn = document.getElementById("sendBtn");
const modelSelect = document.getElementById("modelSelect");

const settingsModal = document.getElementById("settingsModal");
const openSettingsBtn = document.getElementById("openSettingsBtn");
const quickSettingsBtn = document.getElementById("quickSettingsBtn");
const closeModalBtn = document.getElementById("closeModalBtn");
const apiUrlInput = document.getElementById("apiUrl");
const apiKeyInput = document.getElementById("apiKey");
const testConnBtn = document.getElementById("testConnBtn");
const saveSettingsBtn = document.getElementById("saveSettingsBtn");
const testResultEl = document.getElementById("testResult");
const connStatusEl = document.getElementById("connStatus");

const FENCE = String.fromCharCode(96).repeat(3);
const CODE_RE = new RegExp(FENCE + "(\\w*)\\n([\\s\\S]*?)" + FENCE, "g");
const INLINE_RE = new RegExp(String.fromCharCode(96) + "([^" + String.fromCharCode(96) + "]+)" + String.fromCharCode(96), "g");

let chats = JSON.parse(localStorage.getItem("canvil_chats") || "[]");
let activeChatId = null;

function getConfig() {
  return {
    url: (localStorage.getItem("canvil_url") || "http://127.0.0.1:8000").trim().replace(/\/+$/, ""),
    key: (localStorage.getItem("canvil_key") || "canvil-local-secret").trim(),
  };
}

function saveChats() {
  localStorage.setItem("canvil_chats", JSON.stringify(chats));
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

function renderMarkdown(text) {
  let html = escapeHtml(text);
  const blocks = [];
  html = html.replace(CODE_RE, (_, lang, code) => {
    const id = blocks.length;
    const label = lang || "code";
    blocks.push(
      '<div class="code-block"><div class="code-header"><span>' + label +
      '</span><button type="button" class="copy-btn" data-copy="' + id + '">Kopiuj</button></div>' +
      '<pre><code data-code-id="' + id + '">' + code + '</code></pre></div>'
    );
    return "@@CODEBLOCK_" + id + "@@";
  });
  html = html.replace(INLINE_RE, '<code class="inline">$1</code>');
  html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/\n/g, "<br>");
  blocks.forEach((b, i) => {
    html = html.replace("@@CODEBLOCK_" + i + "@@", b);
  });
  return html;
}

messagesEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".copy-btn");
  if (!btn) return;
  const pre = btn.closest(".code-block").querySelector("code");
  navigator.clipboard.writeText(pre.textContent || "");
  btn.textContent = "Skopiowano!";
  setTimeout(() => (btn.textContent = "Kopiuj"), 1500);
});

function renderSidebar() {
  chatListEl.innerHTML = "";
  chats.forEach(c => {
    const item = document.createElement("div");
    item.className = "chat-item" + (c.id === activeChatId ? " active" : "");
    item.innerHTML =
      '<span class="chat-item-title">' + escapeHtml(c.title) + '</span>' +
      '<button class="chat-del-btn" title="Usuń">✕</button>';
    item.onclick = (e) => {
      if (e.target.classList.contains("chat-del-btn")) {
        chats = chats.filter(x => x.id !== c.id);
        if (activeChatId === c.id) activeChatId = null;
        saveChats();
        renderSidebar();
        renderMessages();
        return;
      }
      activeChatId = c.id;
      renderSidebar();
      renderMessages();
    };
    chatListEl.appendChild(item);
  });
}

function renderWelcome() {
  messagesEl.innerHTML =
    '<div class="welcome">' +
      '<div class="welcome-logo">C</div>' +
      '<h2>W czym mogę Ci dzisiaj pomóc?</h2>' +
      '<p>Wybierz model <strong>CM 1.0 Code</strong>, <strong>CM 1.0</strong> lub <strong>CM 2.0 Code</strong>.</p>' +
      '<div class="starters">' +
        '<div class="starter-card" data-prompt="Napisz szybki LRU Cache z TTL w Pythonie (złożoność O(1)) i dodaj testy."><strong>Algorytm w Pythonie</strong><span>LRU Cache z TTL i pełnymi testami</span></div>' +
        '<div class="starter-card" data-prompt="Znajdź i napraw wyciek pamięci oraz błędy współbieżności w poniższym kodzie: "><strong>Debugowanie kodu</strong><span>Analiza błędów i poprawiona wersja</span></div>' +
        '<div class="starter-card" data-prompt="Zaprojektuj architekturę szybkiego REST API w Ruście (Axum) z obsługą JWT."><strong>Architektura backendu</strong><span>Projekt API w Ruście lub Pythonie</span></div>' +
        '<div class="starter-card" data-prompt="Rozwiąż krok po kroku trudną zagadkę logiczną i uzasadnij wynik."><strong>Logika i analiza</strong><span>Dedukcja krok po kroku</span></div>' +
      '</div>' +
    '</div>';

  messagesEl.querySelectorAll(".starter-card").forEach(card => {
    card.onclick = () => {
      promptInput.value = card.getAttribute("data-prompt");
      promptInput.focus();
    };
  });
}

function appendMessageDom(role, content, modelLabel = "") {
  const row = document.createElement("div");
  row.className = "msg-row " + role;
  if (role === "user") {
    row.innerHTML = '<div class="msg-bubble">' + escapeHtml(content) + '</div>';
  } else {
    row.innerHTML =
      '<div class="msg-avatar">C</div>' +
      '<div class="msg-bubble">' +
        '<div class="msg-model-tag">' + escapeHtml(modelLabel || "Canvil") + '</div>' +
        '<div class="msg-content">' + renderMarkdown(content) + '</div>' +
      '</div>';
  }
  messagesEl.appendChild(row);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return row.querySelector(".msg-content");
}

function renderMessages() {
  const chat = chats.find(c => c.id === activeChatId);
  if (!chat || chat.messages.length === 0) {
    renderWelcome();
    return;
  }
  messagesEl.innerHTML = "";
  chat.messages.forEach(m => appendMessageDom(m.role, m.content, m.model));
}

// Modal i test połączenia
function openModal() {
  const cfg = getConfig();
  apiUrlInput.value = cfg.url;
  apiKeyInput.value = cfg.key;
  testResultEl.textContent = "";
  settingsModal.classList.remove("hidden");
}
openSettingsBtn.onclick = openModal;
quickSettingsBtn.onclick = openModal;
closeModalBtn.onclick = () => settingsModal.classList.add("hidden");

async function testConnection(url, key) {
  testResultEl.style.color = "#9b9b9b";
  testResultEl.textContent = "Sprawdzanie połączenia...";
  try {
    const res = await fetch(url + "/v1/models", {
      headers: { "Authorization": "Bearer " + key },
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    const count = (data.data || []).length;
    testResultEl.style.color = "#22c55e";
    testResultEl.textContent = "Połączono z Canvil! Dostępne modele: " + count;
    connStatusEl.textContent = "● Połączono";
    connStatusEl.className = "conn-status ok";
    return true;
  } catch (err) {
    testResultEl.style.color = "#ef4444";
    testResultEl.textContent = "Brak połączenia (" + err.message + "). Sprawdź, czy Colab/serwer działa.";
    connStatusEl.textContent = "● Rozłączono";
    connStatusEl.className = "conn-status err";
    return false;
  }
}

testConnBtn.onclick = () => {
  testConnection(apiUrlInput.value.trim().replace(/\/+$/, ""), apiKeyInput.value.trim());
};

saveSettingsBtn.onclick = async () => {
  const url = apiUrlInput.value.trim().replace(/\/+$/, "");
  const key = apiKeyInput.value.trim();
  localStorage.setItem("canvil_url", url);
  localStorage.setItem("canvil_key", key);
  await testConnection(url, key);
  settingsModal.classList.add("hidden");
};

toggleSidebarBtn.onclick = () => sidebar.classList.toggle("collapsed");
closeSidebarBtn.onclick = () => sidebar.classList.add("collapsed");
newChatBtn.onclick = () => {
  activeChatId = null;
  renderSidebar();
  renderWelcome();
  promptInput.focus();
};

promptInput.addEventListener("input", () => {
  promptInput.style.height = "auto";
  promptInput.style.height = Math.min(promptInput.scrollHeight, 180) + "px";
});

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

  const model = modelSelect.value;
  let chat = chats.find(c => c.id === activeChatId);
  if (!chat) {
    chat = { id: "c_" + Date.now(), title: text.slice(0, 36), messages: [] };
    chats.unshift(chat);
    activeChatId = chat.id;
  }

  chat.messages.push({ role: "user", content: text });
  saveChats();
  renderSidebar();
  if (chat.messages.length === 1) messagesEl.innerHTML = "";
  appendMessageDom("user", text);

  promptInput.value = "";
  promptInput.style.height = "auto";
  sendBtn.disabled = true;

  const contentEl = appendMessageDom("assistant", "Generowanie odpowiedzi...", "Canvil • " + model);
  const cfg = getConfig();
  let fullReply = "";

  try {
    const res = await fetch(cfg.url + "/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + cfg.key,
      },
      body: JSON.stringify({
        model,
        messages: chat.messages.map(m => ({ role: m.role, content: m.content })),
        stream: true,
      }),
    });
    if (!res.ok) throw new Error("HTTP " + res.status + ": " + await res.text());

    connStatusEl.textContent = "● Połączono";
    connStatusEl.className = "conn-status ok";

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
            contentEl.innerHTML = renderMarkdown(fullReply);
            messagesEl.scrollTop = messagesEl.scrollHeight;
          }
        } catch {}
      }
    }

    chat.messages.push({ role: "assistant", content: fullReply, model: "Canvil • " + model });
    saveChats();
  } catch (err) {
    connStatusEl.textContent = "● Błąd połączenia";
    connStatusEl.className = "conn-status err";
    contentEl.innerHTML = '<span style="color:#ef4444">Błąd połączenia z serwerem Canvil: ' + escapeHtml(err.message) + '<br><br>Kliknij <strong>⚙ Połączenie</strong> i wklej aktualny link z Google Colab (lub uruchom serwer lokalnie).</span>';
  } finally {
    sendBtn.disabled = false;
  }
});

// Start
renderSidebar();
renderMessages();
