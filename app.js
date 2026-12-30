// Add future apps anywhere in this array. The UI automatically sorts A-Z by name.
// Set `icon` to a direct icon URL, or leave "" to auto-detect the app's favicon.
const APPS = [
  {
    name: "CodeLab",
    description: "A simple workspace for coding experiments and snippets.",
    url: "https://piyush-chandak.github.io/codelab/",
    icon: "https://piyush-chandak.github.io/codelab/favicon.svg"
  },
  {
    name: "Greet Share",
    description: "Create and share personalized greetings and wishes in seconds.",
    url: "https://piyush-chandak.github.io/greet-share/",
    icon: "https://piyush-chandak.github.io/greet-share/icons/favicon.svg"
  },
  {
    name: "Gully Cricket",
    description: "A simple scoreboard for your gully cricket matches.",
    url: "https://piyush-chandak.github.io/gully-cricket/",
    icon: "https://piyush-chandak.github.io/gully-cricket/favicon.svg"
  },
  {
    name: "Loan Calculator",
    description: "Calculate EMIs, interest, repayment schedules and prepayments.",
    url: "https://piyush-chandak.github.io/loan-calculator/",
    icon: "https://piyush-chandak.github.io/loan-calculator/favicon.svg"
  },
  {
    name: "Splitwise",
    description: "Split group expenses effortlessly and track who owes whom.",
    url: "https://piyush-chandak.github.io/splitwise/",
    icon: "https://piyush-chandak.github.io/splitwise/favicon.svg"
  },
  {
    name: "TimeLock",
    description: "Precision timing game where your goal is to stop the timer at exactly the target duration without watching the clock.",
    url: "https://piyush-chandak.github.io/timelock/",
    icon: "https://piyush-chandak.github.io/timelock/favicon.svg"
  },
  {
    name: "Trip Tracker",
    description: "Track your trips and keep your travel details organised.",
    url: "https://piyush-chandak.github.io/trip-tracker/",
    icon: "https://piyush-chandak.github.io/trip-tracker/logo.svg"
  },
  {
    name: "VoicePad",
    description: "Capture your thoughts and notes with your voice.",
    url: "https://piyush-chandak.github.io/voicepad/",
    icon: "https://piyush-chandak.github.io/voicepad/favicon.svg"
  }
];

// Paste your deployed Google Apps Script Web App URL here (see google-apps-script.gs).
const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxzVve6jyFhvw9JRSUGCz5mrsGbpH8OJmS7hPAr7OGZvgwe7a1GV_aMxnofhbMEnLk/exec";

// Always keep apps sorted alphabetically by name, even if new entries are appended out of order.
const SORTED_APPS = [...APPS].sort((a, b) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
);

const BADGE_GRADIENTS = [
  "from-indigo-500 to-violet-600",
  "from-fuchsia-500 to-pink-600",
  "from-sky-500 to-cyan-600",
  "from-emerald-500 to-teal-600",
  "from-amber-500 to-orange-600",
  "from-rose-500 to-red-600"
];

const listEl = document.getElementById("appsList");
const emptyEl = document.getElementById("emptyState");
const searchInput = document.getElementById("searchInput");
const clearSearchBtn = document.getElementById("clearSearchBtn");
const searchShortcut = document.getElementById("searchShortcut");
const emptyClearBtn = document.getElementById("emptyClearBtn");

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[char]);
}

function safeUrl(value) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : "#";
  } catch {
    return "#";
  }
}
function getIconCandidates(app) {
  const candidates = [];
  if (app.icon) candidates.push(safeUrl(app.icon));
  if (app.favicon) candidates.push(safeUrl(app.favicon));
  const base = safeUrl(app.url);
  if (base !== "#") {
    const normalized = base.endsWith("/") ? base : `${base}/`;
    candidates.push(`${normalized}favicon.svg`);
    candidates.push(`${normalized}favicon.png`);
    candidates.push(`${normalized}favicon.ico`);
    candidates.push(`https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(normalized)}&sz=128`);
  }
  return [...new Set(candidates.filter(url => url !== "#"))];
}

const DEFAULT_APP_ICON_SVG = `
  <svg class="h-5 w-5 text-white" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="3" y="3" width="8" height="8" rx="2.2" />
    <rect x="13" y="3" width="8" height="8" rx="2.2" opacity="0.85" />
    <rect x="3" y="13" width="8" height="8" rx="2.2" opacity="0.85" />
    <rect x="13" y="13" width="8" height="8" rx="2.2" opacity="0.7" />
  </svg>
`;

window.handleIconError = function (img) {
  const candidates = JSON.parse(img.dataset.candidates || "[]");
  const nextIdx = Number(img.dataset.idx || "0") + 1;
  if (nextIdx < candidates.length) {
    img.dataset.idx = String(nextIdx);
    img.src = candidates[nextIdx];
  } else {
    img.classList.add("hidden");
    const fallback = img.nextElementSibling;
    if (fallback) fallback.classList.remove("hidden");
  }
};

function renderApps(query = "") {
  const q = query.trim().toLowerCase();
  const filtered = q
    ? SORTED_APPS.filter(app =>
      app.name.toLowerCase().includes(q) ||
      app.description.toLowerCase().includes(q)
    )
    : SORTED_APPS;

  if (filtered.length === 0) {
    listEl.innerHTML = "";
    emptyEl.classList.remove("hidden");
    return;
  }

  emptyEl.classList.add("hidden");

  listEl.innerHTML = filtered.map((app, index) => {
    const url = safeUrl(app.url);
    const candidates = getIconCandidates(app);
    const primaryIcon = candidates[0] || "";
    const gradient = BADGE_GRADIENTS[index % BADGE_GRADIENTS.length];

    return `
      <article class="app-card group flex items-center gap-3 rounded-2xl border border-white/80 bg-white/80 p-3.5 shadow-sm backdrop-blur-md hover:border-indigo-200/90 hover:bg-white">
        <div class="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200/70 bg-white shadow-sm">
          ${primaryIcon
        ? `<img
                  src="${escapeHtml(primaryIcon)}"
                  alt="${escapeHtml(app.name)} icon"
                  loading="lazy"
                  data-idx="0"
                  data-candidates="${escapeHtml(JSON.stringify(candidates))}"
                  onerror="handleIconError(this)"
                  class="h-6 w-6 object-contain"
                />
                <span class="hidden flex h-full w-full items-center justify-center bg-gradient-to-br ${gradient}">${DEFAULT_APP_ICON_SVG}</span>`
        : `<span class="flex h-full w-full items-center justify-center bg-gradient-to-br ${gradient}">${DEFAULT_APP_ICON_SVG}</span>`
      }
        </div>

        <div class="min-w-0 flex-1">
          <h3 class="truncate text-sm font-bold text-slate-900 group-hover:text-indigo-700">${escapeHtml(app.name)}</h3>
          <p class="mt-0.5 line-clamp-2 text-xs leading-5 text-slate-500">${escapeHtml(app.description)}</p>
        </div>

        <a
          href="${url}"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open ${escapeHtml(app.name)}"
          class="inline-flex shrink-0 items-center gap-1 rounded-full border border-indigo-100 bg-indigo-50/70 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:border-indigo-300 hover:bg-indigo-600 hover:text-white ${url === "#" ? "pointer-events-none opacity-40" : ""}"
        >
          Open
          <span aria-hidden="true" class="text-[11px]">↗</span>
        </a>
      </article>
    `;
  }).join("");
}

function updateSearchUI() {
  const hasQuery = searchInput.value.trim().length > 0;
  clearSearchBtn.classList.toggle("hidden", !hasQuery);
  searchShortcut.classList.toggle("hidden", hasQuery);
  renderApps(searchInput.value);
}

searchInput.addEventListener("input", updateSearchUI);

function clearSearch() {
  searchInput.value = "";
  updateSearchUI();
  searchInput.focus();
}

clearSearchBtn.addEventListener("click", clearSearch);
emptyClearBtn.addEventListener("click", clearSearch);

// Keyboard shortcuts: '/' to focus search, 'Escape' to close modal or clear search.
document.addEventListener("keydown", event => {
  const modalOpen = !suggestModal.classList.contains("hidden");
  if (event.key === "Escape") {
    if (modalOpen) {
      closeModal();
    } else if (document.activeElement === searchInput && searchInput.value) {
      clearSearch();
    }
    return;
  }

  if (
    event.key === "/" &&
    !modalOpen &&
    !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)
  ) {
    event.preventDefault();
    searchInput.focus();
  }
});

// Modal & Google Apps Script Form Logic
const suggestModal = document.getElementById("suggestModal");
const modalBackdrop = document.getElementById("modalBackdrop");
const footerSuggestBtn = document.getElementById("footerSuggestBtn");
const closeModalBtn = document.getElementById("closeModalBtn");
const cancelModalBtn = document.getElementById("cancelModalBtn");
const reviewSuggestBtn = document.getElementById("reviewSuggestBtn");
const backToEditBtn = document.getElementById("backToEditBtn");
const doneSuccessBtn = document.getElementById("doneSuccessBtn");
const suggestForm = document.getElementById("suggestForm");
const formStepFields = document.getElementById("formStepFields");
const formStepConfirm = document.getElementById("formStepConfirm");
const formStepSuccess = document.getElementById("formStepSuccess");
const userNameInput = document.getElementById("userNameInput");
const emailInput = document.getElementById("emailInput");
const appDescInput = document.getElementById("appDescInput");
const websiteTrap = document.getElementById("websiteTrap");
const confirmName = document.getElementById("confirmName");
const confirmEmail = document.getElementById("confirmEmail");
const confirmDesc = document.getElementById("confirmDesc");
const submitSuggestBtn = document.getElementById("submitSuggestBtn");
const submitBtnText = document.getElementById("submitBtnText");
const formStatus = document.getElementById("formStatus");

let modalOpenedAt = 0;

function setFormStatus(message, type) {
  formStatus.textContent = message;
  formStatus.className = "rounded-xl px-4 py-3 text-sm font-medium";
  if (type === "success") {
    formStatus.classList.add("bg-emerald-50", "text-emerald-800", "border", "border-emerald-200");
  } else if (type === "error") {
    formStatus.classList.add("bg-rose-50", "text-rose-800", "border", "border-rose-200");
  } else {
    formStatus.classList.add("bg-amber-50", "text-amber-800", "border", "border-amber-200");
  }
}

function showFormStep(step) {
  formStepFields.classList.toggle("hidden", step !== "fields");
  formStepConfirm.classList.toggle("hidden", step !== "confirm");
  formStepSuccess.classList.toggle("hidden", step !== "success");
}

function openModal() {
  modalOpenedAt = Date.now();
  formStatus.className = "hidden";
  showFormStep("fields");
  suggestModal.classList.remove("hidden");
  suggestModal.classList.add("flex");
  document.body.classList.add("overflow-hidden");
  setTimeout(() => userNameInput.focus(), 50);
}

function closeModal() {
  suggestModal.classList.add("hidden");
  suggestModal.classList.remove("flex");
  document.body.classList.remove("overflow-hidden");
}

footerSuggestBtn.addEventListener("click", openModal);
closeModalBtn.addEventListener("click", closeModal);
cancelModalBtn.addEventListener("click", closeModal);
doneSuccessBtn.addEventListener("click", () => {
  suggestForm.reset();
  closeModal();
});
modalBackdrop.addEventListener("click", closeModal);

reviewSuggestBtn.addEventListener("click", () => {
  if (!suggestForm.reportValidity()) return;

  confirmName.textContent = userNameInput.value.trim();
  confirmEmail.textContent = emailInput.value.trim();
  confirmDesc.textContent = appDescInput.value.trim();
  formStatus.className = "hidden";
  showFormStep("confirm");
});

backToEditBtn.addEventListener("click", () => {
  formStatus.className = "hidden";
  showFormStep("fields");
});

suggestForm.addEventListener("submit", async event => {
  event.preventDefault();

  if (!APPS_SCRIPT_URL || APPS_SCRIPT_URL.includes("REPLACE_WITH")) {
    setFormStatus(
      "Setup needed: deploy google-apps-script.gs as a Web App and paste its URL into APPS_SCRIPT_URL in app.js.",
      "warning"
    );
    return;
  }

  const payload = {
    userName: userNameInput.value.trim(),
    email: emailInput.value.trim(),
    description: appDescInput.value.trim(),
    website: websiteTrap.value,
    elapsedMs: Date.now() - modalOpenedAt
  };

  submitSuggestBtn.disabled = true;
  submitBtnText.textContent = "Submitting...";
  formStatus.className = "hidden";

  try {
    // Use text/plain + no-cors so Google Apps Script accepts the POST without a CORS preflight failure.
    await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });

    suggestForm.reset();
    showFormStep("success");
  } catch (err) {
    setFormStatus("Could not submit right now. Please try again in a moment.", "error");
  } finally {
    submitSuggestBtn.disabled = false;
    submitBtnText.textContent = "Confirm & Submit";
  }
});

// Initial render
renderApps();
