const STORAGE_KEYS = {
  GOAL: "kalorien_tracker_goal_v1",
  MEALS: "kalorien_tracker_meals_v1",
};

const CATEGORIES = [
  { id: "fruehstueck", label: "Frühstück", emoji: "🥐" },
  { id: "mittag", label: "Mittagessen", emoji: "🥗" },
  { id: "abend", label: "Abendessen", emoji: "🍽️" },
  { id: "snack", label: "Snacks", emoji: "🍎" },
];

const DEFAULT_SUGGESTIONS = [
  { name: "Kaffee mit Milch", calories: 60, category: "fruehstueck" },
  { name: "Haferflocken mit Obst", calories: 350, category: "fruehstueck" },
  { name: "Brötchen mit Käse", calories: 320, category: "fruehstueck" },
  { name: "Salat mit Hähnchen", calories: 420, category: "mittag" },
  { name: "Pasta mit Tomatensoße", calories: 580, category: "mittag" },
  { name: "Apfel", calories: 95, category: "snack" },
  { name: "Banane", calories: 110, category: "snack" },
  { name: "Proteinriegel", calories: 210, category: "snack" },
];

const RING_CIRCUMFERENCE = 2 * Math.PI * 84;

// State
let state = {
  selectedDate: getTodayKey(),
  dailyGoal: loadGoal(),
  mealsByDate: loadMeals(),
  activeCategory: "fruehstueck",
  editingMealId: null,
};

// DOM Elements
const els = {
  prevDayBtn: document.getElementById("prev-day-btn"),
  nextDayBtn: document.getElementById("next-day-btn"),
  dateLabelBtn: document.getElementById("date-label-btn"),
  headerGoalValue: document.getElementById("header-goal-value"),
  openGoalBtn: document.getElementById("open-goal-btn"),
  statGoalTrigger: document.getElementById("stat-goal-trigger"),

  ringProgress: document.getElementById("ring-progress"),
  remainingValue: document.getElementById("remaining-value"),
  remainingLabel: document.getElementById("remaining-label"),
  consumedValue: document.getElementById("consumed-value"),
  goalValue: document.getElementById("goal-value"),
  percentValue: document.getElementById("percent-value"),

  mealsCount: document.getElementById("meals-count"),
  mealsList: document.getElementById("meals-list"),

  openAddBtn: document.getElementById("open-add-btn"),
  backdrop: document.getElementById("sheet-backdrop"),

  mealSheet: document.getElementById("meal-sheet"),
  mealSheetTitle: document.getElementById("meal-sheet-title"),
  mealForm: document.getElementById("meal-form"),
  mealIdInput: document.getElementById("meal-id"),
  mealNameInput: document.getElementById("meal-name"),
  mealCaloriesInput: document.getElementById("meal-calories"),
  categoryPicker: document.getElementById("category-picker"),
  quickChips: document.getElementById("quick-chips"),
  deleteMealBtn: document.getElementById("delete-meal-btn"),

  goalSheet: document.getElementById("goal-sheet"),
  goalForm: document.getElementById("goal-form"),
  goalInput: document.getElementById("goal-input"),
};

// Storage helpers
function loadGoal() {
  const saved = parseInt(localStorage.getItem(STORAGE_KEYS.GOAL), 10);
  return Number.isFinite(saved) && saved >= 500 ? saved : 2000;
}

function saveGoal(goal) {
  localStorage.setItem(STORAGE_KEYS.GOAL, String(goal));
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
  localStorage.setItem(STORAGE_KEYS.MEALS, JSON.stringify(state.mealsByDate));
}

// Date helpers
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
  if (key === shiftDate(todayKey, 1)) return "Morgen";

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

// Rendering
function render() {
  const meals = state.mealsByDate[state.selectedDate] || [];
  const consumed = meals.reduce((sum, m) => sum + m.calories, 0);
  const goal = state.dailyGoal;
  const remaining = goal - consumed;
  const ratio = goal > 0 ? consumed / goal : 0;
  const percent = Math.round(ratio * 100);

  // Header
  els.dateLabelBtn.textContent = formatDateLabel(state.selectedDate);
  els.headerGoalValue.textContent = goal.toLocaleString("de-DE");
  els.nextDayBtn.disabled = state.selectedDate >= getTodayKey();

  // Progress ring
  const clampedRatio = Math.min(Math.max(ratio, 0), 1);
  const offset = RING_CIRCUMFERENCE * (1 - clampedRatio);
  els.ringProgress.style.strokeDasharray = `${RING_CIRCUMFERENCE}`;
  els.ringProgress.style.strokeDashoffset = `${offset}`;

  els.ringProgress.classList.remove("warning", "over");
  els.remainingValue.classList.remove("over");

  if (remaining < 0) {
    els.ringProgress.classList.add("over");
    els.remainingValue.classList.add("over");
    els.remainingValue.textContent = `+${Math.abs(remaining).toLocaleString("de-DE")}`;
    els.remainingLabel.textContent = "kcal über Ziel";
  } else {
    if (ratio >= 0.85) {
      els.ringProgress.classList.add("warning");
    }
    els.remainingValue.textContent = remaining.toLocaleString("de-DE");
    els.remainingLabel.textContent = "kcal übrig";
  }

  // Stats
  els.consumedValue.textContent = consumed.toLocaleString("de-DE");
  els.goalValue.textContent = goal.toLocaleString("de-DE");
  els.percentValue.textContent = `${percent}%`;

  // Meals list
  els.mealsCount.textContent =
    meals.length === 1 ? "1 Eintrag" : `${meals.length} Einträge`;

  renderMealsList(meals);
}

function renderMealsList(meals) {
  if (meals.length === 0) {
    els.mealsList.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🥗</div>
        <p class="empty-title">Noch keine Mahlzeiten</p>
        <p class="empty-sub">Tippe unten auf „Mahlzeit eintragen“, um zu starten.</p>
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
      row.setAttribute("role", "button");
      row.setAttribute("tabindex", "0");
      row.innerHTML = `
        <div class="meal-info">
          <span class="meal-name">${escapeHtml(meal.name)}</span>
          <span class="meal-time">${formatTime(meal.createdAt)}</span>
        </div>
        <div class="meal-right">
          <span class="meal-kcal">${meal.calories.toLocaleString("de-DE")} <span>kcal</span></span>
        </div>
      `;
      row.addEventListener("click", () => openMealSheet(meal));
      row.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openMealSheet(meal);
        }
      });
      card.appendChild(row);
    });

    fragment.appendChild(card);
  });

  els.mealsList.innerHTML = "";
  els.mealsList.appendChild(fragment);
}

function renderQuickChips() {
  const recent = getRecentUniqueMeals(4);
  const combined = [...recent];

  for (const s of DEFAULT_SUGGESTIONS) {
    if (combined.length >= 6) break;
    if (!combined.some((item) => item.name.toLowerCase() === s.name.toLowerCase())) {
      combined.push(s);
    }
  }

  els.quickChips.innerHTML = "";
  combined.forEach((item) => {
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

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// Sheets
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

  if (!meal) {
    setTimeout(() => els.mealNameInput.focus(), 180);
  }
}

function openGoalSheet() {
  els.goalInput.value = state.dailyGoal;
  els.backdrop.classList.remove("hidden");
  els.goalSheet.classList.remove("hidden");
  setTimeout(() => els.goalInput.focus(), 180);
}

function closeAllSheets() {
  els.backdrop.classList.add("hidden");
  els.mealSheet.classList.add("hidden");
  els.goalSheet.classList.add("hidden");
  document.activeElement?.blur();
}

function setActiveCategory(categoryId) {
  state.activeCategory = categoryId;
  els.categoryPicker.querySelectorAll(".cat-chip").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.category === categoryId);
  });
}

// Event Listeners
els.prevDayBtn.addEventListener("click", () => {
  state.selectedDate = shiftDate(state.selectedDate, -1);
  render();
});

els.nextDayBtn.addEventListener("click", () => {
  const today = getTodayKey();
  if (state.selectedDate < today) {
    state.selectedDate = shiftDate(state.selectedDate, 1);
    render();
  }
});

els.dateLabelBtn.addEventListener("click", () => {
  state.selectedDate = getTodayKey();
  render();
});

els.openAddBtn.addEventListener("click", () => openMealSheet(null));
els.openGoalBtn.addEventListener("click", openGoalSheet);
els.statGoalTrigger.addEventListener("click", openGoalSheet);
els.statGoalTrigger.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    openGoalSheet();
  }
});

els.backdrop.addEventListener("click", closeAllSheets);
document.querySelectorAll("[data-close-sheet]").forEach((btn) => {
  btn.addEventListener("click", closeAllSheets);
});

els.categoryPicker.addEventListener("click", (e) => {
  const btn = e.target.closest(".cat-chip");
  if (btn) setActiveCategory(btn.dataset.category);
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
      list[idx] = {
        ...list[idx],
        name,
        calories,
        category: state.activeCategory,
      };
    }
  } else {
    list.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      calories,
      category: state.activeCategory,
      createdAt: new Date().toISOString(),
    });
  }

  state.mealsByDate[state.selectedDate] = list;
  saveMeals();
  closeAllSheets();
  render();
});

els.deleteMealBtn.addEventListener("click", () => {
  if (!state.editingMealId) return;
  const list = state.mealsByDate[state.selectedDate] || [];
  state.mealsByDate[state.selectedDate] = list.filter(
    (m) => m.id !== state.editingMealId
  );
  saveMeals();
  closeAllSheets();
  render();
});

els.goalForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const newGoal = parseInt(els.goalInput.value, 10);
  if (!Number.isFinite(newGoal) || newGoal < 500) return;
  state.dailyGoal = newGoal;
  saveGoal(newGoal);
  closeAllSheets();
  render();
});

document.querySelectorAll(".preset-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    els.goalInput.value = btn.dataset.goal;
  });
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeAllSheets();
});

// Initial render
render();
