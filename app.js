const STORAGE_KEYS = {
  GOAL: "kalorien_tracker_goal_v1",
  MEALS: "kalorien_tracker_meals_v1",
  RECENT_SCANS: "kalorien_tracker_recent_scans_v1",
};

const CATEGORIES = [
  { id: "fruehstueck", label: "Frühstück", emoji: "🥐" },
  { id: "mittag", label: "Mittagessen", emoji: "🥗" },
  { id: "abend", label: "Abendessen", emoji: "🍽️" },
  { id: "snack", label: "Snacks", emoji: "🍎" },
];

const RING_CIRCUMFERENCE = 2 * Math.PI * 84;

// State
let state = {
  activeTab: "diary",
  statsRange: 7,
  selectedDate: getTodayKey(),
  dailyGoal: loadGoal(),
  mealsByDate: loadMeals(),
  recentScans: loadRecentScans(),
  activeCategory: "fruehstueck",
  scanCategory: getDefaultCategoryByTime(),
  editingMealId: null,
  scannedProduct: null,
  recipeIngredients: [],
  recipePortions: 1,
};

// Runtime state
let html5QrCode = null;
let isScanning = false;
let isFetchingBarcode = false;
let toastTimer = null;
let undoHandler = null;

// DOM Elements
const els = {
  viewDiary: document.getElementById("view-diary"),
  viewStats: document.getElementById("view-stats"),
  tabItems: document.querySelectorAll(".tab-item[data-tab]"),
  tabScanBtn: document.getElementById("tab-scan-btn"),

  prevDayBtn: document.getElementById("prev-day-btn"),
  nextDayBtn: document.getElementById("next-day-btn"),
  dateLabelBtn: document.getElementById("date-label-btn"),
  headerGoalValue: document.getElementById("header-goal-value"),
  openGoalBtn: document.getElementById("open-goal-btn"),
  statGoalTrigger: document.getElementById("stat-goal-trigger"),

  ringProgress: document.getElementById("ring-progress"),
  remainingValue: document.getElementById("remaining-value"),
  remainingLabel: document.getElementById("remaining-label"),
  ringStatusBadge: document.getElementById("ring-status-badge"),
  consumedValue: document.getElementById("consumed-value"),
  goalValue: document.getElementById("goal-value"),
  percentValue: document.getElementById("percent-value"),

  openAddBtn: document.getElementById("open-add-btn"),
  openScanBtn: document.getElementById("open-scan-btn"),

  recentShortcuts: document.getElementById("recent-shortcuts"),
  lastMealCard: document.getElementById("last-meal-card"),
  lastMealName: document.getElementById("last-meal-name"),
  lastMealMeta: document.getElementById("last-meal-meta"),
  repeatLastMealBtn: document.getElementById("repeat-last-meal-btn"),
  lastScanCard: document.getElementById("last-scan-card"),
  lastScanName: document.getElementById("last-scan-name"),
  lastScanMeta: document.getElementById("last-scan-meta"),
  openLastScanBtn: document.getElementById("open-last-scan-btn"),

  mealsCount: document.getElementById("meals-count"),
  mealsList: document.getElementById("meals-list"),

  segBtns: document.querySelectorAll(".seg-btn"),
  statAvg: document.getElementById("stat-avg"),
  statOnTarget: document.getElementById("stat-on-target"),
  statMin: document.getElementById("stat-min"),
  statMax: document.getElementById("stat-max"),
  chartGoalBadge: document.getElementById("chart-goal-badge"),
  chartGoalLine: document.getElementById("chart-goal-line"),
  chartSelectedInfo: document.getElementById("chart-selected-info"),
  barChart: document.getElementById("bar-chart"),
  catTotalLabel: document.getElementById("cat-total-label"),
  categoryBreakdown: document.getElementById("category-breakdown"),
  storageSizeLabel: document.getElementById("storage-size-label"),
  exportBackupBtn: document.getElementById("export-backup-btn"),
  importBackupBtn: document.getElementById("import-backup-btn"),
  importFileInput: document.getElementById("import-file-input"),

  toast: document.getElementById("toast"),
  toastMessage: document.getElementById("toast-message"),
  toastUndoBtn: document.getElementById("toast-undo-btn"),

  backdrop: document.getElementById("sheet-backdrop"),
  mealSheet: document.getElementById("meal-sheet"),
  mealSheetTitle: document.getElementById("meal-sheet-title"),
  mealForm: document.getElementById("meal-form"),
  mealNameInput: document.getElementById("meal-name"),
  mealCaloriesInput: document.getElementById("meal-calories"),
  categoryPicker: document.getElementById("category-picker"),
  quickPicks: document.getElementById("quick-picks"),
  quickChips: document.getElementById("quick-chips"),
  deleteMealBtn: document.getElementById("delete-meal-btn"),

  goalSheet: document.getElementById("goal-sheet"),
  goalForm: document.getElementById("goal-form"),
  goalInput: document.getElementById("goal-input"),

  scannerSheet: document.getElementById("scanner-sheet"),
  cameraSection: document.getElementById("camera-section"),
  scannerStatus: document.getElementById("scanner-status"),
  manualBarcodeForm: document.getElementById("manual-barcode-form"),
  manualBarcodeInput: document.getElementById("manual-barcode-input"),
  recentScansSection: document.getElementById("recent-scans-section"),
  recentScansList: document.getElementById("recent-scans-list"),
  productCard: document.getElementById("product-card"),
  productName: document.getElementById("product-name"),
  productMeta: document.getElementById("product-meta"),
  rescanBtn: document.getElementById("rescan-btn"),
  gramInput: document.getElementById("gram-input"),
  calcKcal: document.getElementById("calc-kcal"),
  addToRecipeBtn: document.getElementById("add-to-recipe-btn"),
  saveSingleScanBtn: document.getElementById("save-single-scan-btn"),

  recipeSection: document.getElementById("recipe-section"),
  recipeItems: document.getElementById("recipe-items"),
  clearRecipeBtn: document.getElementById("clear-recipe-btn"),
  recipeNameInput: document.getElementById("recipe-name-input"),
  portionMinus: document.getElementById("portion-minus"),
  portionPlus: document.getElementById("portion-plus"),
  portionValue: document.getElementById("portion-value"),
  recipePerPortion: document.getElementById("recipe-per-portion"),
  recipeTotalSub: document.getElementById("recipe-total-sub"),
  scanCategoryPicker: document.getElementById("scan-category-picker"),
  saveRecipeBtn: document.getElementById("save-recipe-btn"),
};

// ==================== STORAGE ====================
function loadGoal() {
  const saved = parseInt(localStorage.getItem(STORAGE_KEYS.GOAL), 10);
  return Number.isFinite(saved) && saved >= 500 ? saved : 2000;
}

function safeSetItem(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    showToast("Speicher voll oder blockiert – bitte Backup exportieren.");
    return false;
  }
}

function saveGoal(goal) {
  safeSetItem(STORAGE_KEYS.GOAL, String(goal));
}

function loadMeals() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.MEALS);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveMeals() {
  // Remove empty date arrays to keep storage clean
  for (const key of Object.keys(state.mealsByDate)) {
    if (!Array.isArray(state.mealsByDate[key]) || state.mealsByDate[key].length === 0) {
      delete state.mealsByDate[key];
    }
  }
  safeSetItem(STORAGE_KEYS.MEALS, JSON.stringify(state.mealsByDate));
}

function loadRecentScans() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.RECENT_SCANS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveRecentScan(product) {
  const filtered = state.recentScans.filter(
    (p) => p.barcode !== product.barcode && p.name !== product.name
  );
  state.recentScans = [product, ...filtered].slice(0, 8);
  safeSetItem(STORAGE_KEYS.RECENT_SCANS, JSON.stringify(state.recentScans));
}

function getStorageSizeKB() {
  const totalBytes = Object.values(STORAGE_KEYS).reduce((sum, k) => {
    const val = localStorage.getItem(k) || "";
    return sum + new Blob([val]).size;
  }, 0);
  return (totalBytes / 1024).toFixed(1).replace(".", ",");
}

function exportBackup() {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    dailyGoal: state.dailyGoal,
    mealsByDate: state.mealsByDate,
    recentScans: state.recentScans,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `kalorien-backup-${getTodayKey()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast("Backup heruntergeladen");
}

function importBackupFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result || "{}"));
      if (typeof data !== "object" || !data.mealsByDate || typeof data.mealsByDate !== "object") {
        throw new Error("Ungültiges Format");
      }
      if (Number.isFinite(Number(data.dailyGoal)) && Number(data.dailyGoal) >= 500) {
        state.dailyGoal = Math.round(Number(data.dailyGoal));
        saveGoal(state.dailyGoal);
      }
      state.mealsByDate = data.mealsByDate;
      saveMeals();
      if (Array.isArray(data.recentScans)) {
        state.recentScans = data.recentScans.slice(0, 8);
        safeSetItem(STORAGE_KEYS.RECENT_SCANS, JSON.stringify(state.recentScans));
      }
      renderStats();
      renderDiary();
      showToast("Backup erfolgreich wiederhergestellt");
    } catch {
      showToast("Ungültige Backup-Datei");
    }
  };
  reader.readAsText(file);
}

// ==================== COLOR GRADIENT SYSTEM ====================
// Optimal zone: 90% - 110% of daily goal (green)
// Buffer zone: 70% - 90% or 110% - 120% (yellow/orange)
// Too little (< 70%) or too much (> 120%): red/orange
function getGoalVisuals(ratio) {
  if (ratio <= 0) {
    return {
      color: "#8E8E93",
      gradient: "var(--ring-track)",
      label: "",
      softBg: "transparent",
      isIdeal: false,
    };
  }
  if (ratio < 0.5) {
    return {
      color: "#FF3B30",
      gradient: "linear-gradient(to top, #FF3B30, #FF6B35)",
      label: "Noch zu wenig",
      softBg: "rgba(255, 59, 48, 0.14)",
      isIdeal: false,
    };
  }
  if (ratio < 0.72) {
    return {
      color: "#FF9500",
      gradient: "linear-gradient(to top, #FF3B30, #FF9500)",
      label: "Auf dem Weg",
      softBg: "rgba(255, 149, 0, 0.14)",
      isIdeal: false,
    };
  }
  if (ratio < 0.9) {
    return {
      color: "#E6B800",
      gradient: "linear-gradient(to top, #FF9500, #FFCC00)",
      label: "Fast am Ziel",
      softBg: "rgba(255, 204, 0, 0.18)",
      isIdeal: false,
    };
  }
  if (ratio <= 1.1) {
    return {
      color: "#34C759",
      gradient: "linear-gradient(to top, #FFCC00 0%, #7ED957 42%, #34C759 100%)",
      label: "Optimal im Ziel",
      softBg: "rgba(52, 199, 89, 0.15)",
      isIdeal: true,
    };
  }
  if (ratio <= 1.2) {
    return {
      color: "#FF9500",
      gradient: "linear-gradient(to top, #34C759 0%, #FFCC00 65%, #FF9500 100%)",
      label: "Leichter Puffer",
      softBg: "rgba(255, 149, 0, 0.16)",
      isIdeal: false,
    };
  }
  return {
    color: "#FF3B30",
    gradient: "linear-gradient(to top, #34C759 0%, #FFCC00 45%, #FF9500 72%, #FF3B30 100%)",
    label: "Deutlich drüber",
    softBg: "rgba(255, 59, 48, 0.14)",
    isIdeal: false,
  };
}

// ==================== DATE HELPERS ====================
function formatDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getTodayKey() {
  return formatDateKey(new Date());
}

function parseDateKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function shiftDate(key, days) {
  const date = parseDateKey(key);
  date.setDate(date.getDate() + days);
  return formatDateKey(date);
}

function formatDateLabel(key) {
  const todayKey = getTodayKey();
  if (key === todayKey) return "Heute";
  if (key === shiftDate(todayKey, -1)) return "Gestern";
  const date = parseDateKey(key);
  return date.toLocaleDateString("de-DE", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function getDefaultCategoryByTime() {
  const hour = new Date().getHours();
  if (hour < 11) return "fruehstueck";
  if (hour < 15) return "mittag";
  if (hour < 21) return "abend";
  return "snack";
}

function formatTime(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  return date.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// ==================== TOAST ====================
function showToast(message, onUndo = null) {
  clearTimeout(toastTimer);
  undoHandler = onUndo;
  els.toastMessage.textContent = message;
  els.toastUndoBtn.classList.toggle("hidden", !onUndo);
  els.toast.classList.remove("hidden");

  toastTimer = setTimeout(() => {
    els.toast.classList.add("hidden");
    undoHandler = null;
  }, 4200);
}

els.toastUndoBtn.addEventListener("click", () => {
  if (undoHandler) {
    const fn = undoHandler;
    undoHandler = null;
    els.toast.classList.add("hidden");
    fn();
  }
});

// ==================== TABS ====================
function switchTab(tab) {
  state.activeTab = tab;
  els.viewDiary.classList.toggle("active", tab === "diary");
  els.viewStats.classList.toggle("active", tab === "stats");
  els.tabItems.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tab);
  });
  if (tab === "stats") renderStats();
  else renderDiary();
}

// ==================== RENDER DIARY ====================
function getLatestMealOverall() {
  const all = Object.values(state.mealsByDate)
    .flat()
    .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  return all[0] || null;
}

function renderRecentShortcuts() {
  const lastMeal = getLatestMealOverall();
  const lastScan = state.recentScans[0] || null;

  if (!lastMeal && !lastScan) {
    els.recentShortcuts.classList.add("hidden");
    return;
  }

  els.recentShortcuts.classList.remove("hidden");

  if (lastMeal) {
    els.lastMealCard.classList.remove("hidden");
    els.lastMealName.textContent = lastMeal.name;
    els.lastMealMeta.textContent = `${lastMeal.calories.toLocaleString("de-DE")} kcal`;
  } else {
    els.lastMealCard.classList.add("hidden");
  }

  if (lastScan) {
    els.lastScanCard.classList.remove("hidden");
    els.lastScanName.textContent = lastScan.name;
    els.lastScanMeta.textContent = `${lastScan.kcalPer100g} kcal / 100 g`;
  } else {
    els.lastScanCard.classList.add("hidden");
  }
}

function renderDiary() {
  const meals = state.mealsByDate[state.selectedDate] || [];
  const consumed = meals.reduce((sum, m) => sum + m.calories, 0);
  const goal = state.dailyGoal;
  const remaining = goal - consumed;
  const ratio = goal > 0 ? consumed / goal : 0;
  const percent = Math.round(ratio * 100);
  const visuals = getGoalVisuals(ratio);

  els.dateLabelBtn.textContent = formatDateLabel(state.selectedDate);
  els.headerGoalValue.textContent = goal.toLocaleString("de-DE");
  els.nextDayBtn.disabled = state.selectedDate >= getTodayKey();

  // Ring with dynamic goal-zone color
  const clampedRatio = Math.min(Math.max(ratio, 0), 1);
  const offset = RING_CIRCUMFERENCE * (1 - clampedRatio);
  els.ringProgress.style.strokeDasharray = `${RING_CIRCUMFERENCE}`;
  els.ringProgress.style.strokeDashoffset = `${offset}`;
  els.ringProgress.style.stroke = consumed > 0 ? visuals.color : "var(--accent)";

  if (remaining < 0) {
    els.remainingValue.textContent = `+${Math.abs(remaining).toLocaleString("de-DE")}`;
    els.remainingValue.style.color = visuals.color;
    els.remainingLabel.textContent = "kcal über Ziel";
  } else {
    els.remainingValue.textContent = remaining.toLocaleString("de-DE");
    els.remainingValue.style.color = "";
    els.remainingLabel.textContent = "kcal übrig";
  }

  if (consumed > 0 && visuals.label) {
    els.ringStatusBadge.textContent = visuals.label;
    els.ringStatusBadge.style.color = visuals.color;
    els.ringStatusBadge.style.background = visuals.softBg;
    els.ringStatusBadge.classList.remove("hidden");
  } else {
    els.ringStatusBadge.classList.add("hidden");
  }

  els.consumedValue.textContent = consumed.toLocaleString("de-DE");
  els.goalValue.textContent = goal.toLocaleString("de-DE");
  els.percentValue.textContent = `${percent}%`;

  els.mealsCount.textContent =
    meals.length === 1 ? "1 Eintrag" : `${meals.length} Einträge`;

  renderRecentShortcuts();
  renderMealsList(meals);
}

function renderMealsList(meals) {
  if (meals.length === 0) {
    els.mealsList.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🥗</div>
        <p class="empty-title">Noch keine Mahlzeiten</p>
        <p class="empty-sub">Tippe auf „Mahlzeit“ oder „Scannen & Kochen“, um zu starten.</p>
      </div>
    `;
    return;
  }

  const fragment = document.createDocumentFragment();

  CATEGORIES.forEach((cat) => {
    const items = meals.filter((m) => m.category === cat.id);
    if (items.length === 0) return;

    const catSum = items.reduce((sum, m) => sum + m.calories, 0);
    const card = document.createElement("div");
    card.className = "category-card";

    const header = document.createElement("div");
    header.className = "category-header";
    header.innerHTML = `
      <div class="category-title">
        <span>${cat.emoji}</span>
        <span>${cat.label}</span>
      </div>
      <span class="category-sum">${catSum.toLocaleString("de-DE")} kcal</span>
    `;
    card.appendChild(header);

    items.forEach((meal) => {
      const row = document.createElement("div");
      row.className = "meal-item";
      row.innerHTML = `
        <div class="meal-info" role="button" tabindex="0">
          <span class="meal-name">${escapeHtml(meal.name)}</span>
          <span class="meal-time">${formatTime(meal.createdAt)}</span>
        </div>
        <div class="meal-right">
          <span class="meal-kcal">${meal.calories.toLocaleString("de-DE")} <span>kcal</span></span>
          <button type="button" class="row-icon-btn edit" aria-label="Bearbeiten">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
          </button>
          <button type="button" class="row-icon-btn delete" aria-label="Löschen">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
          </button>
        </div>
      `;

      row.querySelector(".meal-info").addEventListener("click", () => openMealSheet(meal));
      row.querySelector(".row-icon-btn.edit").addEventListener("click", () => openMealSheet(meal));
      row.querySelector(".row-icon-btn.delete").addEventListener("click", () => {
        deleteMealById(meal.id);
      });

      card.appendChild(row);
    });

    fragment.appendChild(card);
  });

  els.mealsList.innerHTML = "";
  els.mealsList.appendChild(fragment);
}

function deleteMealById(mealId) {
  const dateKey = state.selectedDate;
  const list = state.mealsByDate[dateKey] || [];
  const idx = list.findIndex((m) => m.id === mealId);
  if (idx === -1) return;

  const removed = list[idx];
  list.splice(idx, 1);
  state.mealsByDate[dateKey] = list;
  saveMeals();
  renderDiary();

  showToast(`„${removed.name}“ gelöscht`, () => {
    const current = state.mealsByDate[dateKey] || [];
    current.splice(Math.min(idx, current.length), 0, removed);
    state.mealsByDate[dateKey] = current;
    saveMeals();
    renderDiary();
  });
}

// ==================== RENDER STATS ====================
function renderStats() {
  const days = state.statsRange;
  const todayKey = getTodayKey();
  const goal = state.dailyGoal;

  const series = [];
  const catTotals = { fruehstueck: 0, mittag: 0, abend: 0, snack: 0 };

  for (let i = days - 1; i >= 0; i--) {
    const key = shiftDate(todayKey, -i);
    const meals = state.mealsByDate[key] || [];
    const total = meals.reduce((sum, m) => sum + m.calories, 0);
    meals.forEach((m) => {
      if (catTotals[m.category] !== undefined) catTotals[m.category] += m.calories;
    });
    series.push({ key, total, count: meals.length });
  }

  const tracked = series.filter((d) => d.total > 0);
  const trackedSum = tracked.reduce((s, d) => s + d.total, 0);
  const avg = tracked.length > 0 ? Math.round(trackedSum / tracked.length) : 0;
  const idealDays = tracked.filter((d) => getGoalVisuals(d.total / goal).isIdeal).length;
  const minVal = tracked.length > 0 ? Math.min(...tracked.map((d) => d.total)) : null;
  const maxVal = tracked.length > 0 ? Math.max(...tracked.map((d) => d.total)) : null;

  els.statAvg.textContent = avg.toLocaleString("de-DE");
  els.statOnTarget.textContent = `${idealDays} / ${tracked.length}`;
  els.statMin.textContent = minVal !== null ? minVal.toLocaleString("de-DE") : "–";
  els.statMax.textContent = maxVal !== null ? maxVal.toLocaleString("de-DE") : "–";
  els.chartGoalBadge.textContent = `Ziel: ${goal.toLocaleString("de-DE")}`;
  els.chartSelectedInfo.textContent = "Tippe auf einen Balken für Details";

  // Bar Chart with Gradient Coloring
  const chartMax = Math.max(goal * 1.25, ...series.map((d) => d.total), 500);
  const goalLineBottomPct = Math.min((goal / chartMax) * 100, 96);
  els.chartGoalLine.style.bottom = `calc(22px + (100% - 34px) * ${goalLineBottomPct / 100})`;

  els.barChart.classList.toggle("dense", days > 7);
  els.barChart.innerHTML = "";

  series.forEach((day, idx) => {
    const col = document.createElement("div");
    col.className = "bar-col";

    const ratio = goal > 0 ? day.total / goal : 0;
    const visuals = getGoalVisuals(ratio);
    const pct = day.total > 0 ? Math.max((day.total / chartMax) * 100, 5) : 3;

    const dateObj = parseDateKey(day.key);
    let label = "";
    if (days <= 7) {
      label = dateObj.toLocaleDateString("de-DE", { weekday: "short" }).replace(".", "");
    } else if (idx === 0 || idx === series.length - 1 || idx % 6 === 0) {
      label = `${dateObj.getDate()}.${dateObj.getMonth() + 1}.`;
    }

    col.innerHTML = `
      <div class="bar-track">
        <div class="bar-fill" data-target-height="${pct}%" style="height: 0%; background: ${visuals.gradient};"></div>
      </div>
      <span class="bar-label">${label}</span>
    `;

    col.addEventListener("click", () => {
      els.barChart.querySelectorAll(".bar-col").forEach((c) => c.classList.remove("selected"));
      col.classList.add("selected");
      const niceDate = dateObj.toLocaleDateString("de-DE", {
        weekday: "short",
        day: "numeric",
        month: "short",
      });
      const statusSuffix = day.total > 0 && visuals.label ? ` · ${visuals.label}` : "";
      els.chartSelectedInfo.textContent = `${niceDate}: ${day.total.toLocaleString("de-DE")} kcal${statusSuffix}`;
    });

    els.barChart.appendChild(col);
  });

  // Smoothly animate bars upward
  requestAnimationFrame(() => {
    els.barChart.querySelectorAll(".bar-fill").forEach((bar) => {
      bar.style.height = bar.dataset.targetHeight;
    });
  });

  // Category Breakdown
  const grandTotal = Object.values(catTotals).reduce((a, b) => a + b, 0);
  els.catTotalLabel.textContent = `Gesamt: ${grandTotal.toLocaleString("de-DE")} kcal`;
  els.categoryBreakdown.innerHTML = "";

  CATEGORIES.forEach((cat) => {
    const val = catTotals[cat.id] || 0;
    const share = grandTotal > 0 ? Math.round((val / grandTotal) * 100) : 0;
    const row = document.createElement("div");
    row.className = "cat-bar-row";
    row.innerHTML = `
      <div class="cat-bar-top">
        <span>${cat.emoji} ${cat.label}</span>
        <span class="cat-bar-val">${val.toLocaleString("de-DE")} kcal (${share}%)</span>
      </div>
      <div class="cat-bar-track">
        <div class="cat-bar-fill" style="width: ${share}%"></div>
      </div>
    `;
    els.categoryBreakdown.appendChild(row);
  });

  if (els.storageSizeLabel) {
    els.storageSizeLabel.textContent = `Speicherverbrauch: ${getStorageSizeKB()} KB`;
  }
}

// ==================== MEAL & GOAL SHEETS ====================
function renderQuickChips() {
  const recent = getRecentUniqueMeals(6);

  if (recent.length === 0) {
    els.quickPicks.classList.add("hidden");
    els.quickChips.innerHTML = "";
    return;
  }

  els.quickPicks.classList.remove("hidden");
  els.quickChips.innerHTML = "";
  recent.forEach((item) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "quick-chip";
    btn.textContent = `${item.name} · ${item.calories}`;
    btn.addEventListener("click", () => {
      els.mealNameInput.value = item.name;
      els.mealCaloriesInput.value = item.calories;
      if (item.category) setActiveCategory(item.category);
    });
    els.quickChips.appendChild(btn);
  });
}

function getRecentUniqueMeals(limit) {
  const all = Object.values(state.mealsByDate)
    .flat()
    .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));

  const seen = new Set();
  const result = [];
  for (const meal of all) {
    const key = meal.name.trim().toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(meal);
      if (result.length >= limit) break;
    }
  }
  return result;
}

function openMealSheet(meal = null) {
  state.editingMealId = meal ? meal.id : null;

  if (meal) {
    els.mealSheetTitle.textContent = "Mahlzeit bearbeiten";
    els.mealNameInput.value = meal.name;
    els.mealCaloriesInput.value = meal.calories;
    setActiveCategory(meal.category);
    els.deleteMealBtn.classList.remove("hidden");
  } else {
    els.mealSheetTitle.textContent = "Mahlzeit eintragen";
    els.mealNameInput.value = "";
    els.mealCaloriesInput.value = "";
    setActiveCategory(getDefaultCategoryByTime());
    els.deleteMealBtn.classList.add("hidden");
  }

  renderQuickChips();
  els.backdrop.classList.remove("hidden");
  els.mealSheet.classList.remove("hidden");
  if (!meal) setTimeout(() => els.mealNameInput.focus(), 180);
}

function openGoalSheet() {
  els.goalInput.value = state.dailyGoal;
  els.backdrop.classList.remove("hidden");
  els.goalSheet.classList.remove("hidden");
  setTimeout(() => els.goalInput.focus(), 180);
}

function closeAllSheets() {
  stopBarcodeScanner();
  els.backdrop.classList.add("hidden");
  els.mealSheet.classList.add("hidden");
  els.goalSheet.classList.add("hidden");
  els.scannerSheet.classList.add("hidden");
  document.activeElement?.blur();
}

function setActiveCategory(categoryId) {
  state.activeCategory = categoryId;
  els.categoryPicker.querySelectorAll(".cat-chip").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.category === categoryId);
  });
}

function setScanCategory(categoryId) {
  state.scanCategory = categoryId;
  els.scanCategoryPicker.querySelectorAll(".cat-chip").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.category === categoryId);
  });
}

function addMealEntry(name, calories, category) {
  const list = state.mealsByDate[state.selectedDate] || [];
  list.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    calories: Math.max(1, Math.round(calories)),
    category,
    createdAt: new Date().toISOString(),
  });
  state.mealsByDate[state.selectedDate] = list;
  saveMeals();
  if (state.activeTab === "stats") renderStats();
  else renderDiary();
}

// ==================== BARCODE SCANNER & COOKING ====================
function openScannerSheet(preselectedProduct = null) {
  setScanCategory(getDefaultCategoryByTime());
  els.manualBarcodeInput.value = "";
  renderRecentScansList();
  renderRecipeBasket();

  els.backdrop.classList.remove("hidden");
  els.scannerSheet.classList.remove("hidden");

  if (preselectedProduct) {
    state.scannedProduct = preselectedProduct;
    showScannedProduct();
  } else {
    state.scannedProduct = null;
    els.productCard.classList.add("hidden");
    els.cameraSection.classList.remove("hidden");
    startBarcodeScanner();
  }
}

function renderRecentScansList() {
  if (state.recentScans.length === 0) {
    els.recentScansSection.classList.add("hidden");
    return;
  }

  els.recentScansSection.classList.remove("hidden");
  els.recentScansList.innerHTML = "";

  state.recentScans.forEach((prod) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "recent-scan-item";
    btn.innerHTML = `
      <span class="recent-scan-name">${escapeHtml(prod.name)}</span>
      <span class="recent-scan-kcal">${prod.kcalPer100g} kcal/100g</span>
    `;
    btn.addEventListener("click", async () => {
      await stopBarcodeScanner();
      state.scannedProduct = prod;
      showScannedProduct();
    });
    els.recentScansList.appendChild(btn);
  });
}

function setScannerStatus(text, isError = false) {
  els.scannerStatus.textContent = text;
  els.scannerStatus.classList.toggle("error", isError);
}

async function startBarcodeScanner() {
  if (isScanning) return;

  if (typeof Html5Qrcode === "undefined") {
    setScannerStatus("Scanner-Bibliothek offline – bitte Barcode manuell eingeben.", true);
    return;
  }

  setScannerStatus("Kamera wird gestartet…");
  try {
    if (!html5QrCode) {
      html5QrCode = new Html5Qrcode("barcode-reader");
    }

    const formats =
      typeof Html5QrcodeSupportedFormats !== "undefined"
        ? [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.CODE_128,
          ]
        : undefined;

    await html5QrCode.start(
      { facingMode: "environment" },
      {
        fps: 10,
        qrbox: { width: 250, height: 120 },
        aspectRatio: 1.4,
        formatsToSupport: formats,
      },
      (decodedText) => {
        if (!isFetchingBarcode) handleBarcodeDetected(decodedText);
      },
      () => {}
    );

    isScanning = true;
    setScannerStatus("Halte einen Produkt-Barcode in den Rahmen.");
  } catch {
    isScanning = false;
    setScannerStatus(
      "Kamera nicht verfügbar (HTTPS & Kamerazugriff nötig). Du kannst den Barcode unten eintippen.",
      true
    );
  }
}

async function stopBarcodeScanner() {
  if (html5QrCode && isScanning) {
    try {
      await html5QrCode.stop();
    } catch {}
    isScanning = false;
  }
}

async function handleBarcodeDetected(rawCode) {
  const code = String(rawCode).trim().replace(/\D/g, "");
  if (!code) return;

  isFetchingBarcode = true;
  await stopBarcodeScanner();
  setScannerStatus(`Suche Produkt ${code}…`);

  try {
    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(
      code
    )}.json?fields=product_name,product_name_de,brands,nutriments`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("API-Fehler");

    const data = await res.json();
    if (data.status !== 1 || !data.product) {
      setScannerStatus(`Kein Produkt für Barcode ${code} gefunden.`, true);
      isFetchingBarcode = false;
      return;
    }

    const p = data.product;
    const nutr = p.nutriments || {};
    let kcal100 =
      nutr["energy-kcal_100g"] ??
      nutr["energy-kcal"] ??
      (nutr["energy-kj_100g"] ? Math.round(nutr["energy-kj_100g"] / 4.184) : null);

    if (kcal100 === null || kcal100 === undefined || !Number.isFinite(Number(kcal100))) {
      setScannerStatus("Produkt gefunden, aber leider keine kcal-Angaben pro 100 g hinterlegt.", true);
      isFetchingBarcode = false;
      return;
    }

    const rawName = (p.product_name_de || p.product_name || "Unbekanntes Produkt").trim();
    const brand = p.brands ? p.brands.split(",")[0].trim() : "";
    const displayName =
      brand && !rawName.toLowerCase().includes(brand.toLowerCase())
        ? `${rawName} (${brand})`
        : rawName;

    const product = {
      barcode: code,
      name: displayName,
      kcalPer100g: Math.round(Number(kcal100)),
    };

    state.scannedProduct = product;
    saveRecentScan(product);
    renderRecentScansList();
    renderRecentShortcuts();
    showScannedProduct();
  } catch {
    setScannerStatus("Fehler beim Abrufen der Produktdaten. Bitte Verbindung prüfen.", true);
  } finally {
    isFetchingBarcode = false;
  }
}

function showScannedProduct() {
  const p = state.scannedProduct;
  if (!p) return;

  els.cameraSection.classList.add("hidden");
  els.productCard.classList.remove("hidden");

  els.productName.textContent = p.name;
  els.productMeta.textContent = `${p.kcalPer100g} kcal pro 100 g`;
  els.gramInput.value = "100";
  updateGramCalculation();
}

function updateGramCalculation() {
  const p = state.scannedProduct;
  if (!p) return { grams: 0, kcal: 0 };
  const grams = parseFloat(els.gramInput.value) || 0;
  const kcal = Math.round((p.kcalPer100g * grams) / 100);
  els.calcKcal.textContent = `${kcal.toLocaleString("de-DE")} kcal`;
  return { grams, kcal };
}

function renderRecipeBasket() {
  const items = state.recipeIngredients;
  if (items.length === 0) {
    els.recipeSection.classList.add("hidden");
    return;
  }

  els.recipeSection.classList.remove("hidden");
  els.recipeItems.innerHTML = "";

  let totalKcal = 0;
  items.forEach((item, idx) => {
    totalKcal += item.calories;
    const row = document.createElement("div");
    row.className = "recipe-item";
    row.innerHTML = `
      <div class="recipe-item-info">
        <span class="recipe-item-name">${escapeHtml(item.name)}</span>
        <span class="recipe-item-sub">${item.grams} g · ${item.calories.toLocaleString("de-DE")} kcal</span>
      </div>
      <button type="button" class="recipe-item-remove" aria-label="Entfernen">×</button>
    `;
    row.querySelector(".recipe-item-remove").addEventListener("click", () => {
      state.recipeIngredients.splice(idx, 1);
      renderRecipeBasket();
    });
    els.recipeItems.appendChild(row);
  });

  const perPortion = Math.round(totalKcal / state.recipePortions);
  els.portionValue.textContent = String(state.recipePortions);
  els.recipePerPortion.textContent = `${perPortion.toLocaleString("de-DE")} kcal`;
  els.recipeTotalSub.textContent = `Gesamt: ${totalKcal.toLocaleString("de-DE")} kcal`;
}

// ==================== EVENT LISTENERS ====================
els.tabItems.forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});
els.tabScanBtn.addEventListener("click", () => openScannerSheet(null));

els.segBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    state.statsRange = parseInt(btn.dataset.range, 10);
    els.segBtns.forEach((b) => {
      const active = b === btn;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    renderStats();
  });
});

els.prevDayBtn.addEventListener("click", () => {
  state.selectedDate = shiftDate(state.selectedDate, -1);
  renderDiary();
});

els.nextDayBtn.addEventListener("click", () => {
  const today = getTodayKey();
  if (state.selectedDate < today) {
    state.selectedDate = shiftDate(state.selectedDate, 1);
    renderDiary();
  }
});

els.dateLabelBtn.addEventListener("click", () => {
  state.selectedDate = getTodayKey();
  renderDiary();
});

els.openAddBtn.addEventListener("click", () => openMealSheet(null));
els.openScanBtn.addEventListener("click", () => openScannerSheet(null));
els.openGoalBtn.addEventListener("click", openGoalSheet);
els.statGoalTrigger.addEventListener("click", openGoalSheet);

// Quick-Repeat Shortcuts
els.repeatLastMealBtn.addEventListener("click", () => {
  const lastMeal = getLatestMealOverall();
  if (!lastMeal) return;
  addMealEntry(lastMeal.name, lastMeal.calories, getDefaultCategoryByTime());
  showToast(`+${lastMeal.calories} kcal (${lastMeal.name}) eingetragen`);
});

els.openLastScanBtn.addEventListener("click", () => {
  const lastScan = state.recentScans[0];
  if (!lastScan) return;
  openScannerSheet(lastScan);
});

els.backdrop.addEventListener("click", closeAllSheets);
document.querySelectorAll("[data-close-sheet]").forEach((btn) => {
  btn.addEventListener("click", closeAllSheets);
});

els.categoryPicker.addEventListener("click", (e) => {
  const btn = e.target.closest(".cat-chip");
  if (btn) setActiveCategory(btn.dataset.category);
});

els.scanCategoryPicker.addEventListener("click", (e) => {
  const btn = e.target.closest(".cat-chip");
  if (btn) setScanCategory(btn.dataset.category);
});

els.mealForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = els.mealNameInput.value.trim();
  const calories = parseInt(els.mealCaloriesInput.value, 10);
  if (!name || !Number.isFinite(calories) || calories <= 0) return;

  const list = state.mealsByDate[state.selectedDate] || [];
  if (state.editingMealId) {
    const idx = list.findIndex((m) => m.id === state.editingMealId);
    if (idx !== -1) {
      list[idx] = { ...list[idx], name, calories, category: state.activeCategory };
    }
    state.mealsByDate[state.selectedDate] = list;
    saveMeals();
  } else {
    addMealEntry(name, calories, state.activeCategory);
  }

  closeAllSheets();
  renderDiary();
});

els.deleteMealBtn.addEventListener("click", () => {
  if (!state.editingMealId) return;
  const id = state.editingMealId;
  closeAllSheets();
  deleteMealById(id);
});

els.goalForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const newGoal = parseInt(els.goalInput.value, 10);
  if (!Number.isFinite(newGoal) || newGoal < 500) return;
  state.dailyGoal = newGoal;
  saveGoal(newGoal);
  closeAllSheets();
  if (state.activeTab === "stats") renderStats();
  else renderDiary();
});

document.querySelectorAll(".preset-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    els.goalInput.value = btn.dataset.goal;
  });
});

// Scanner & Cooking Events
els.manualBarcodeForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const code = els.manualBarcodeInput.value.trim();
  if (code) handleBarcodeDetected(code);
});

els.rescanBtn.addEventListener("click", () => {
  state.scannedProduct = null;
  els.productCard.classList.add("hidden");
  els.cameraSection.classList.remove("hidden");
  els.manualBarcodeInput.value = "";
  startBarcodeScanner();
});

els.gramInput.addEventListener("input", updateGramCalculation);

document.querySelectorAll(".gram-chip").forEach((btn) => {
  btn.addEventListener("click", () => {
    els.gramInput.value = btn.dataset.grams;
    updateGramCalculation();
  });
});

els.saveSingleScanBtn.addEventListener("click", () => {
  const p = state.scannedProduct;
  if (!p) return;
  const { grams, kcal } = updateGramCalculation();
  if (grams <= 0 || kcal <= 0) return;

  addMealEntry(`${p.name} (${grams} g)`, kcal, getDefaultCategoryByTime());
  closeAllSheets();
  switchTab("diary");
  showToast(`+${kcal} kcal eingetragen`);
});

els.addToRecipeBtn.addEventListener("click", () => {
  const p = state.scannedProduct;
  if (!p) return;
  const { grams, kcal } = updateGramCalculation();
  if (grams <= 0 || kcal <= 0) return;

  state.recipeIngredients.push({
    name: p.name,
    grams,
    calories: kcal,
  });

  state.scannedProduct = null;
  els.productCard.classList.add("hidden");
  els.cameraSection.classList.remove("hidden");
  els.manualBarcodeInput.value = "";
  renderRecipeBasket();
  startBarcodeScanner();
});

els.clearRecipeBtn.addEventListener("click", () => {
  state.recipeIngredients = [];
  state.recipePortions = 1;
  renderRecipeBasket();
});

els.portionMinus.addEventListener("click", () => {
  if (state.recipePortions > 1) {
    state.recipePortions -= 1;
    renderRecipeBasket();
  }
});

els.portionPlus.addEventListener("click", () => {
  if (state.recipePortions < 12) {
    state.recipePortions += 1;
    renderRecipeBasket();
  }
});

els.saveRecipeBtn.addEventListener("click", () => {
  if (state.recipeIngredients.length === 0) return;
  const totalKcal = state.recipeIngredients.reduce((s, i) => s + i.calories, 0);
  const perPortion = Math.round(totalKcal / state.recipePortions);
  const customName = els.recipeNameInput.value.trim();
  const mealName =
    customName ||
    `Gekochtes Gericht (${state.recipeIngredients.length} Zutaten)`;

  addMealEntry(mealName, perPortion, state.scanCategory);

  state.recipeIngredients = [];
  state.recipePortions = 1;
  els.recipeNameInput.value = "";
  closeAllSheets();
  switchTab("diary");
  showToast(`+${perPortion} kcal (${mealName}) gespeichert`);
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeAllSheets();
});

// Backup Events
els.exportBackupBtn.addEventListener("click", exportBackup);
els.importBackupBtn.addEventListener("click", () => els.importFileInput.click());
els.importFileInput.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  importBackupFile(file);
  e.target.value = "";
});

// Initial render
renderDiary();
