const sidebar = document.getElementById("sidebar");
const collapseSidebarBtn = document.getElementById("collapseSidebarBtn");
const expandSidebarBtn = document.getElementById("expandSidebarBtn");
const newChatBtn = document.getElementById("newChatBtn");
const chatListEl = document.getElementById("chatList");
const chatTitleBar = document.getElementById("chatTitleBar");
const threadEl = document.getElementById("thread");
const composerEl = document.getElementById("composer");
const promptInput = document.getElementById("promptInput");
const sendBtn = document.getElementById("sendBtn");

const modelTrigger = document.getElementById("modelTrigger");
const modelDropdown = document.getElementById("modelDropdown");
const currentModelLabel = document.getElementById("currentModelLabel");

const settingsModal = document.getElementById("settingsModal");
const openSettingsBtn = document.getElementById("openSettingsBtn");
const topSettingsBtn = document.getElementById("topSettingsBtn");
const closeModalBtn = document.getElementById("closeModalBtn");
const apiUrlInput = document.getElementById("apiUrl");
const apiKeyInput = document.getElementById("apiKey");
const testConnBtn = document.getElementById("testConnBtn");
const saveSettingsBtn = document.getElementById("saveSettingsBtn");
const testResultEl = document.getElementById("testResult");
const statusDot = document.getElementById("statusDot");
const pillDot = document.getElementById("pillDot");
const connSub = document.getElementById("connSub");

const SPARK_SVG = '<svg viewBox="0 0 24 24" fill="none"><path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" fill="currentColor"/></svg>';
const COPY_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
const TRASH_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>';

let chats = JSON.parse(localStorage.getItem("canvil_chats") || "[]");
let activeChatId = null;
let selectedModel = localStorage.getItem("canvil_model") || "CM 1.0 Code";

function getConfig() {
  return {
    url: (localStorage.getItem("canvil_url") || "http://127.0.0.1:8000").trim().replace(/\/+$/, ""),
    key: (localStorage.getItem("canvil_key") || "canvil-local-secret").trim(),
  };
}

function saveChats() {
  localStorage.setItem("canvil_chats", JSON.stringify(chats));
}

function setStatus(state, label) {
  statusDot.className = "status-dot " + state;
  pillDot.className = "pill-dot " + state;
  connSub.textContent = label;
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

// Configure Marked + Highlight.js
if (window.marked) {
  marked.setOptions({ breaks: true, gfm: true });
}

function renderMarkdown(text) {
  if (!window.marked) return escapeHtml(text).replace(/\n/g, "<br>");
  const rawHtml = marked.parse(text || "");
  const temp = document.createElement("div");
  temp.innerHTML = rawHtml;

  temp.querySelectorAll("pre").forEach(pre => {
    const codeEl = pre.querySelector("code");
    const langMatch = (codeEl?.className || "").match(/language-([\w-]+)/);
    const lang = langMatch ? langMatch : "code";
    if (codeEl && window.hljs) {
      hljs.highlightElement(codeEl);
    }
    const wrap = document.createElement("div");
    wrap.className = "code-wrap";
    wrap.innerHTML =
      '<div class="code-bar"><span>' + escapeHtml(lang) + '</span>' +
      '<button type="button" class="copy-code-btn">' + COPY_SVG + '<span>Copy</span></button></div>';
    pre.parentNode.insertBefore(wrap, pre);
    wrap.appendChild(pre);
  });

  return temp.innerHTML;
}

threadEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".copy-code-btn");
  if (!btn) return;
  const code = btn.closest(".code-wrap").querySelector("code")?.textContent || "";
  navigator.clipboard.writeText(code);
  const span = btn.querySelector("span");
  if (span) {
    span.textContent = "Copied";
    setTimeout(() => (span.textContent = "Copy"), 1400);
  }
});

// Model dropdown
function updateModelUI() {
  currentModelLabel.textContent = selectedModel;
  modelDropdown.querySelectorAll(".model-option").forEach(opt => {
    opt.classList.toggle("active", opt.dataset.model === selectedModel);
  });
}
updateModelUI();

modelTrigger.onclick = (e) => {
  e.stopPropagation();
  modelDropdown.classList.toggle("hidden");
};
modelDropdown.querySelectorAll(".model-option").forEach(opt => {
  opt.onclick = () => {
    selectedModel = opt.dataset.model;
    localStorage.setItem("canvil_model", selectedModel);
    updateModelUI();
    modelDropdown.classList.add("hidden");
  };
});
document.addEventListener("click", () => modelDropdown.classList.add("hidden"));

// Sidebar toggle
function setSidebar(collapsed) {
  sidebar.classList.toggle("collapsed", collapsed);
  expandSidebarBtn.classList.toggle("hidden", !collapsed);
}
collapseSidebarBtn.onclick = () => setSidebar(true);
expandSidebarBtn.onclick = () => setSidebar(false);

function renderSidebar() {
  chatListEl.innerHTML = "";
  chats.forEach(c => {
    const item = document.createElement("div");
    item.className = "chat-item" + (c.id === activeChatId ? " active" : "");
    item.innerHTML =
      '<span class="chat-item-title">' + escapeHtml(c.title) + '</span>' +
      '<button class="chat-del" title="Delete chat">' + TRASH_SVG + '</button>';
    item.onclick = (e) => {
      if (e.target.closest(".chat-del")) {
        chats = chats.filter(x => x.id !== c.id);
        if (activeChatId === c.id) activeChatId = null;
        saveChats();
        renderSidebar();
        renderThread();
        return;
      }
      activeChatId = c.id;
      renderSidebar();
      renderThread();
    };
    chatListEl.appendChild(item);
  });
}

function renderWelcome() {
  chatTitleBar.textContent = "";
  threadEl.innerHTML =
    '<div class="welcome">' +
      '<div class="welcome-spark">' + SPARK_SVG + '</div>' +
      '<h1>How can Canvil help you?</h1>' +
      '<p>Select CM 1.0 Code, CM 1.0, or CM 2.0 Code below to begin.</p>' +
      '<div class="suggestions">' +
        '<div class="suggestion-card" data-prompt="Write an O(1) LRU Cache with TTL in Python and include edge-case tests."><strong>Build an algorithm</strong><span>O(1) LRU Cache with TTL &amp; unit tests</span></div>' +
        '<div class="suggestion-card" data-prompt="Review the following code for bugs, race conditions, and memory leaks: "><strong>Debug my code</strong><span>Find root causes and get a clean fix</span></div>' +
        '<div class="suggestion-card" data-prompt="Design a high-throughput Rust Axum API gateway with SSE streaming and JWT auth."><strong>System architecture</strong><span>Low-latency backend design in Rust</span></div>' +
        '<div class="suggestion-card" data-prompt="Break down a complex logic problem step by step and verify every assumption."><strong>Deep reasoning</strong><span>Structured deduction &amp; verification</span></div>' +
      '</div>' +
    '</div>';

  threadEl.querySelectorAll(".suggestion-card").forEach(card => {
    card.onclick = () => {
      promptInput.value = card.dataset.prompt;
      promptInput.focus();
      autoResize();
    };
  });
}

function appendMessage(role, content, modelLabel = "") {
  const el = document.createElement("div");
  el.className = "msg " + role;
  if (role === "user") {
    el.innerHTML = '<div class="msg-body">' + escapeHtml(content) + '</div>';
  } else {
    el.innerHTML =
      '<div class="assistant-badge">' + SPARK_SVG + '</div>' +
      '<div class="assistant-col">' +
        '<div class="assistant-meta">' + escapeHtml(modelLabel || "Canvil") + '</div>' +
        '<div class="markdown-body">' + renderMarkdown(content) + '</div>' +
      '</div>';
  }
  threadEl.appendChild(el);
  threadEl.scrollTop = threadEl.scrollHeight;
  return el.querySelector(".markdown-body");
}

function renderThread() {
  const chat = chats.find(c => c.id === activeChatId);
  if (!chat || chat.messages.length === 0) {
    renderWelcome();
    return;
  }
  chatTitleBar.textContent = chat.title;
  threadEl.innerHTML = "";
  chat.messages.forEach(m => appendMessage(m.role, m.content, m.model));
}

newChatBtn.onclick = () => {
  activeChatId = null;
  renderSidebar();
  renderWelcome();
  promptInput.focus();
};

// Settings modal
function openModal() {
  const cfg = getConfig();
  apiUrlInput.value = cfg.url;
  apiKeyInput.value = cfg.key;
  testResultEl.textContent = "";
  settingsModal.classList.remove("hidden");
}
openSettingsBtn.onclick = openModal;
topSettingsBtn.onclick = openModal;
closeModalBtn.onclick = () => settingsModal.classList.add("hidden");
settingsModal.onclick = (e) => { if (e.target === settingsModal) settingsModal.classList.add("hidden"); };

async function testConnection(url, key) {
  testResultEl.style.color = "var(--text-soft)";
  testResultEl.textContent = "Testing connection...";
  try {
    const res = await fetch(url + "/v1/models", {
      headers: { "Authorization": "Bearer " + key },
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    const count = (data.data || []).length;
    testResultEl.style.color = "var(--ok)";
    testResultEl.textContent = "Connected to Canvil (" + count + " models ready).";
    setStatus("ok", url.replace(/^https?:\/\//, ""));
    return true;
  } catch (err) {
    testResultEl.style.color = "var(--err)";
    testResultEl.textContent = "Connection failed (" + err.message + "). Make sure your Canvil server is running.";
    setStatus("err", "Disconnected");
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

function autoResize() {
  promptInput.style.height = "auto";
  promptInput.style.height = Math.min(promptInput.scrollHeight, 200) + "px";
}
promptInput.addEventListener("input", autoResize);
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

  let chat = chats.find(c => c.id === activeChatId);
  if (!chat) {
    chat = { id: "c_" + Date.now(), title: text.slice(0, 42), messages: [] };
    chats.unshift(chat);
    activeChatId = chat.id;
  }

  chat.messages.push({ role: "user", content: text });
  saveChats();
  renderSidebar();
  if (chat.messages.length === 1) {
    threadEl.innerHTML = "";
    chatTitleBar.textContent = chat.title;
  }
  appendMessage("user", text);

  promptInput.value = "";
  autoResize();
  sendBtn.disabled = true;

  const model = selectedModel;
  const contentEl = appendMessage("assistant", "_Thinking..._", "Canvil • " + model);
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

    setStatus("ok", cfg.url.replace(/^https?:\/\//, ""));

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
            threadEl.scrollTop = threadEl.scrollHeight;
          }
        } catch {}
      }
    }

    chat.messages.push({ role: "assistant", content: fullReply, model: "Canvil • " + model });
    saveChats();
  } catch (err) {
    setStatus("err", "Connection error");
    contentEl.innerHTML =
      '<p style="color:var(--err)">Could not reach Canvil server (' + escapeHtml(err.message) +
      '). Click <strong>Connect</strong> in the top-right corner and enter your running server URL.</p>';
  } finally {
    sendBtn.disabled = false;
  }
});

// Init
renderSidebar();
renderThread();
