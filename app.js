
"use strict";

// PS4 LAB - Firmware 14.04 Research Dashboard

const STORAGE = {
  entries: "ps4lab_entries_v1",
  logs: "ps4lab_logs_v1"
};

const $ = (id) => document.getElementById(id);

function readData(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function saveData(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch {
    showToast("Storage unavailable or full.");
    return false;
  }
}

function makeId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

// NAVIGATION

const pageNames = {
  dashboard: "Firmware Dashboard",
  diagnostics: "WebKit Diagnostics",
  database: "Vulnerability Database",
  logs: "Research Logs"
};

function navigate(page) {
  if (!pageNames[page]) return;

  document.querySelectorAll(".page").forEach(section => {
    section.classList.toggle("active", section.id === page);
  });

  document.querySelectorAll(".nav-item").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  $("currentPage").textContent =
    pageNames[page].replace("Firmware ", "");

  $("pageTitle").textContent = pageNames[page];

  history.replaceState(null, "", "#" + page);
}

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    navigate(button.dataset.page);
  });
});

// DASHBOARD

function updateDashboard() {
  $("entryCount").textContent = readData(STORAGE.entries).length;
  $("logCount").textContent = readData(STORAGE.logs).length;

  const ua = navigator.userAgent;

  let engine = "Unknown";

  if (/AppleWebKit/i.test(ua)) {
    engine = "WebKit";
  } else if (/Gecko/i.test(ua)) {
    engine = "Gecko";
  }

  $("browserEngine").textContent = engine;
}

// BROWSER DIAGNOSTICS

function runDiagnostics() {
  const ua = navigator.userAgent;

  let browser = "Unknown";

  if (/Edg/i.test(ua)) browser = "Microsoft Edge";
  else if (/Chrome/i.test(ua)) browser = "Chromium";
  else if (/Firefox/i.test(ua)) browser = "Firefox";
  else if (/Safari/i.test(ua)) browser = "Safari / WebKit";
  else if (/AppleWebKit/i.test(ua)) browser = "WebKit-based";

  const js = typeof window !== "undefined";
  const wasm = typeof WebAssembly !== "undefined";

  let storage = false;

  try {
    const testKey = "__ps4lab_test__";
    localStorage.setItem(testKey, "ok");
    storage = localStorage.getItem(testKey) === "ok";
    localStorage.removeItem(testKey);
  } catch {
    storage = false;
  }

  const checks = [
    ["Browser", browser],
    ["JavaScript runtime", js ? "Available" : "Unavailable"],
    ["WebAssembly API", wasm ? "Available" : "Unavailable"],
    ["Local storage", storage ? "Available" : "Unavailable"],
    ["Secure context", window.isSecureContext ? "Yes" : "No"],
    ["Online status", navigator.onLine ? "Online" : "Offline"],
    ["Screen resolution", `${screen.width} × ${screen.height}`],
    ["Platform", navigator.platform || "Unknown"],
    ["User agent", ua]
  ];

  $("diagBrowser").textContent = browser;
  $("diagJS").textContent = js ? "Available" : "Unavailable";
  $("diagWasm").textContent = wasm ? "Available" : "Unavailable";
  $("diagStorage").textContent = storage ? "Available" : "Unavailable";

  const report = $("diagnosticReport");
  report.replaceChildren();

  checks.forEach(([label, value]) => {
    const row = document.createElement("div");
    row.className = "report-item";

    const name = document.createElement("span");
    name.textContent = label;

    const result = document.createElement("b");
    result.textContent = value;

    row.append(name, result);
    report.appendChild(row);
  });

  $("diagStatus").textContent = "COMPLETED";
  showToast("Browser diagnostics completed.");

  updateDashboard();
}

$("runDiagnostics").addEventListener("click", runDiagnostics);

// VULNERABILITY RESEARCH DATABASE

function renderEntries() {
  const list = $("entryList");
  const entries = readData(STORAGE.entries);

  const query = $("searchEntries").value.toLowerCase();

  list.replaceChildren();

  const filtered = entries.filter(entry => {
    const text = [
      entry.title,
      entry.category,
      entry.description,
      entry.status
    ].join(" ").toLowerCase();

    return text.includes(query);
  });

  if (!filtered.length) {
    list.textContent = entries.length
      ? "No matching research entries."
      : "No research entries yet.";
    return;
  }

  filtered.slice().reverse().forEach(entry => {
    const card = document.createElement("article");
    card.className = "entry-card";

    const title = document.createElement("h4");
    title.textContent = entry.title;

    const meta = document.createElement("div");
    meta.className = "entry-meta";
    meta.textContent =
      `${entry.category} · ${entry.status} · ${entry.date}`;

    const description = document.createElement("p");
    description.textContent = entry.description;

    card.append(title, meta, description);

    if (entry.reference) {
      const link = document.createElement("a");
      link.href = entry.reference;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Open research reference ↗";
      card.appendChild(link);
    }

    const actions = document.createElement("div");
    actions.className = "entry-actions";

    const remove = document.createElement("button");
    remove.className = "delete-btn";
    remove.textContent = "Delete entry";

    remove.addEventListener("click", () => {
      if (!confirm("Delete this research entry?")) return;

      const updated = readData(STORAGE.entries)
        .filter(item => item.id !== entry.id);

      if (saveData(STORAGE.entries, updated)) {
        renderEntries();
        updateDashboard();
        showToast("Research entry deleted.");
      }
    });

    actions.appendChild(remove);
    card.appendChild(actions);
    list.appendChild(card);
  });
}

$("entryForm").addEventListener("submit", event => {
  event.preventDefault();

  const title = $("entryTitle").value.trim();
  const description = $("entryDescription").value.trim();
  const reference = $("entryReference").value.trim();

  if (!title || !description) return;

  if (reference) {
    try {
      const url = new URL(reference);
      if (!["http:", "https:"].includes(url.protocol)) {
        showToast("Reference must use HTTP or HTTPS.");
        return;
      }
    } catch {
      showToast("Please enter a valid reference URL.");
      return;
    }
  }

  const entry = {
    id: makeId(),
    title,
    category: $("entryCategory").value,
    description,
    reference,
    status: $("entryStatus").value,
    date: new Date().toLocaleString()
  };

  const entries = readData(STORAGE.entries);
  entries.push(entry);

  if (!saveData(STORAGE.entries, entries)) return;

  event.target.reset();
  renderEntries();
  updateDashboard();

  showToast("Research entry saved.");
});

$("searchEntries").addEventListener("input", renderEntries);

// RESEARCH LOGS

function renderLogs() {
  const list = $("logList");
  const logs = readData(STORAGE.logs);

  list.replaceChildren();

  if (!logs.length) {
    list.textContent = "No research logs yet.";
    return;
  }

  logs.slice().reverse().forEach(log => {
    const card = document.createElement("article");
    card.className = "entry-card";

    const title = document.createElement("h4");
    title.textContent = log.title;

    const meta = document.createElement("div");
    meta.className = "entry-meta";
    meta.textContent = log.date;

    const content = document.createElement("p");
    content.textContent = log.content;

    const actions = document.createElement("div");
    actions.className = "entry-actions";

    const remove = document.createElement("button");
    remove.className = "delete-btn";
    remove.textContent = "Delete log";

    remove.addEventListener("click", () => {
      if (!confirm("Delete this research log?")) return;

      const updated = readData(STORAGE.logs)
        .filter(item => item.id !== log.id);

      if (saveData(STORAGE.logs, updated)) {
        renderLogs();
        updateDashboard();
        showToast("Research log deleted.");
      }
    });

    actions.appendChild(remove);
    card.append(title, meta, content, actions);
    list.appendChild(card);
  });
}

$("logForm").addEventListener("submit", event => {
  event.preventDefault();

  const title = $("logTitle").value.trim();
  const content = $("logContent").value.trim();

  if (!title || !content) return;

  const logs = readData(STORAGE.logs);

  logs.push({
    id: makeId(),
    title,
    content,
    date: new Date().toLocaleString()
  });

  if (!saveData(STORAGE.logs, logs)) return;

  event.target.reset();
  renderLogs();
  updateDashboard();

  showToast("Research log saved.");
});

// EXPORT RESEARCH DATA

$("exportData").addEventListener("click", () => {
  const exportObject = {
    project: "PS4 LAB",
    target: "PS4 Slim firmware 14.04",
    exportedAt: new Date().toISOString(),
    entries: readData(STORAGE.entries),
    logs: readData(STORAGE.logs)
  };

  const blob = new Blob(
    [JSON.stringify(exportObject, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "ps4-lab-research-backup.json";
  link.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);

  showToast("Research backup exported.");
});

// INITIALIZATION

function initialize() {
  const requestedPage = location.hash.replace("#", "");

  navigate(pageNames[requestedPage] ? requestedPage : "dashboard");

  updateDashboard();
  renderEntries();
  renderLogs();
}

initialize();
