/* ==========================================================================
   Habitly — Daily Habit Tracker Application Logic (Vanilla JavaScript)
   Features: Habit CRUD, localStorage persistence, Quote API, Streaks,
   7-Day Progress Chart, Live Insights, Filters, Dark Mode & Accessibility
   ========================================================================== */

const STORAGE_KEY = "habitly_habits_v1";
const THEME_STORAGE_KEY = "habitly_theme_v1";
const QUOTE_API_URL = "https://dummyjson.com/quotes/random";

// Fallback quotes shown if the external Quote API is unreachable or fails
const FALLBACK_QUOTES = [
  {
    quote: "Small daily improvements over time lead to stunning results.",
    author: "Robin Sharma",
  },
  {
    quote: "We are what we repeatedly do. Excellence, then, is not an act, but a habit.",
    author: "Will Durant",
  },
  {
    quote: "Success is the sum of small efforts, repeated day in and day out.",
    author: "Robert Collier",
  },
  {
    quote: "Motivation gets you going, but discipline keeps you growing.",
    author: "John C. Maxwell",
  },
  {
    quote: "Consistency is what transforms average into excellence.",
    author: "Unknown",
  },
];

// Initial sample habits loaded on the user's very first visit
const DEFAULT_HABITS = [
  {
    id: 1,
    name: "Reading books",
    emoji: "📚",
    description: "Read at least 20 pages to learn something new today.",
    completedDates: [],
  },
  {
    id: 2,
    name: "Drinking water",
    emoji: "💧",
    description: "Drink 8 glasses of water throughout the day.",
    completedDates: [],
  },
  {
    id: 3,
    name: "Exercise",
    emoji: "🏃",
    description: "Move your body for 30 minutes with a walk or workout.",
    completedDates: [],
  },
  {
    id: 4,
    name: "Meditation",
    emoji: "🧘",
    description: "Take 10 quiet minutes for mindful breathing and focus.",
    completedDates: [],
  },
  {
    id: 5,
    name: "Learning JavaScript",
    emoji: "💻",
    description: "Practice core JavaScript concepts and build small features.",
    completedDates: [],
  },
];

// Application state
let habits = [];
let selectedEmoji = "📚";
let currentFilter = "all"; // "all" | "done" | "pending"
let pendingDeleteId = null;
let lastFocusedElement = null;
let isInitialChartRender = true;
let previousBestStreak = null;
const previousStreaks = new Map();

// DOM references
const themeToggleBtn = document.getElementById("theme-toggle-btn");
const mobileMenuBtn = document.getElementById("mobile-menu-btn");
const mobileNavEl = document.getElementById("mobile-nav");
const srAnnouncerEl = document.getElementById("sr-announcer");

const currentDateEl = document.getElementById("current-date");
const welcomeMessageEl = document.getElementById("welcome-message");

const quoteTextEl = document.getElementById("quote-text");
const quoteAuthorEl = document.getElementById("quote-author");
const refreshQuoteBtn = document.getElementById("refresh-quote-btn");

const totalHabitsEl = document.getElementById("total-habits");
const doneTodayEl = document.getElementById("done-today");
const remainingHabitsEl = document.getElementById("remaining-habits");
const habitsSummaryLineEl = document.getElementById("habits-summary-line");

const bestStreakEl = document.getElementById("best-streak");
const weeklyRateEl = document.getElementById("weekly-rate");
const insightsDoneTodayEl = document.getElementById("insights-done-today");
const weeklyChartEl = document.getElementById("weekly-chart");

const habitFiltersEl = document.getElementById("habit-filters");
const filteredEmptyStateEl = document.getElementById("filtered-empty-state");
const filteredEmptyTitleEl = document.getElementById("filtered-empty-title");
const filteredEmptyDescEl = document.getElementById("filtered-empty-description");
const resetFilterBtn = document.getElementById("reset-filter-btn");

const addHabitForm = document.getElementById("add-habit-form");
const habitInput = document.getElementById("habit-input");
const habitDescInput = document.getElementById("habit-desc-input");
const emojiSelector = document.getElementById("emoji-selector");
const formErrorEl = document.getElementById("form-error");

const habitsGrid = document.getElementById("habits-grid");
const emptyStateEl = document.getElementById("empty-state");
const quickAddBtn = document.getElementById("quick-add-btn");
const emptyAddBtn = document.getElementById("empty-add-btn");

const confirmModal = document.getElementById("confirm-modal");
const confirmMessageEl = document.getElementById("confirm-message");
const cancelDeleteBtn = document.getElementById("cancel-delete-btn");
const confirmDeleteBtn = document.getElementById("confirm-delete-btn");

/* ==========================================================================
   Accessibility & Motion Utilities
   ========================================================================== */

function prefersReducedMotion() {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function announce(message) {
  if (!srAnnouncerEl) return;
  srAnnouncerEl.textContent = "";
  window.setTimeout(() => {
    srAnnouncerEl.textContent = message;
  }, 20);
}

function restartAnimationClass(element, className) {
  if (!element || prefersReducedMotion()) return;
  element.classList.remove(className);
  // Trigger reflow so repeated state updates replay the animation smoothly
  void element.offsetWidth;
  element.classList.add(className);
}

function focusAddHabitInput() {
  const behavior = prefersReducedMotion() ? "auto" : "smooth";
  habitInput.scrollIntoView({ behavior, block: "center" });
  habitInput.focus();
}

/* ==========================================================================
   Theme Management (System Detection + Manual localStorage Persistence)
   ========================================================================== */

function getSavedTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "dark" || saved === "light" ? saved : null;
  } catch (error) {
    console.warn("Unable to read saved theme preference:", error);
    return null;
  }
}

function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch (error) {
    console.warn("Unable to save theme preference:", error);
  }
}

function getSystemTheme() {
  if (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }
  return "light";
}

function applyTheme(theme) {
  const isDark = theme === "dark";
  document.documentElement.setAttribute("data-theme", theme);

  const label = isDark ? "Switch to light mode" : "Switch to dark mode";
  themeToggleBtn.setAttribute("aria-label", label);
  themeToggleBtn.setAttribute("title", label);
  themeToggleBtn.setAttribute("aria-pressed", String(isDark));
}

function toggleTheme() {
  const currentTheme =
    document.documentElement.getAttribute("data-theme") === "dark"
      ? "dark"
      : "light";
  const nextTheme = currentTheme === "dark" ? "light" : "dark";
  applyTheme(nextTheme);
  saveTheme(nextTheme);
  announce(`Switched to ${nextTheme} mode.`);
}

function initTheme() {
  const initialTheme = getSavedTheme() || getSystemTheme();
  applyTheme(initialTheme);

  // Follow system preference changes only when the user has not saved a manual choice
  if (typeof window.matchMedia === "function") {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleSystemChange = (event) => {
      if (getSavedTheme() === null) {
        applyTheme(event.matches ? "dark" : "light");
      }
    };

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handleSystemChange);
    } else if (typeof mediaQuery.addListener === "function") {
      mediaQuery.addListener(handleSystemChange);
    }
  }

  // Enable smooth theme transitions only after the first paint
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      document.documentElement.setAttribute("data-theme-ready", "true");
    });
  });
}

/* ==========================================================================
   Date & Data Normalization Helpers (Timezone-Safe)
   ========================================================================== */

function formatLocalDate(date) {
  return date.toLocaleDateString("en-CA");
}

/**
 * Returns today's local date in YYYY-MM-DD format.
 * Uses en-CA locale instead of toISOString() to prevent UTC offset errors.
 */
function getTodayDate() {
  return formatLocalDate(new Date());
}

/**
 * Returns a Date object shifted back by `daysAgo` local calendar days.
 * Anchoring at noon (12:00) avoids DST jumps and crosses month/year boundaries cleanly.
 */
function getPastDateObject(daysAgo) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() - daysAgo);
  return date;
}

function getPastDateString(daysAgo) {
  return formatLocalDate(getPastDateObject(daysAgo));
}

/**
 * Keeps only valid YYYY-MM-DD date strings and removes duplicates.
 */
function normalizeCompletedDates(dates) {
  if (!Array.isArray(dates)) return [];
  const validDates = dates
    .map((value) => String(value || "").trim())
    .filter((value) => /^\d{4}-\d{2}-\d{2}$/.test(value));
  return Array.from(new Set(validDates));
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

/* ==========================================================================
   Pure Calculation Functions (Separated from UI Rendering)
   ========================================================================== */

/**
 * Pure function that calculates the current consecutive-day streak.
 * - Returns 0 for empty/invalid completion history.
 * - Counts backwards from today if completed today.
 * - Otherwise starts counting backwards from yesterday.
 * - Resets immediately when a day is missed.
 */
function calculateStreak(completedDates) {
  if (!Array.isArray(completedDates) || completedDates.length === 0) {
    return 0;
  }

  const completedSet = new Set(completedDates);
  const todayStr = getPastDateString(0);
  const yesterdayStr = getPastDateString(1);

  let startOffset = null;
  if (completedSet.has(todayStr)) {
    startOffset = 0;
  } else if (completedSet.has(yesterdayStr)) {
    startOffset = 1;
  } else {
    return 0;
  }

  let streak = 0;
  let offset = startOffset;

  while (completedSet.has(getPastDateString(offset))) {
    streak += 1;
    offset += 1;
  }

  return streak;
}

function getWeeklyProgressData(habitsList) {
  const totalHabits = habitsList.length;
  const days = [];

  for (let daysAgo = 6; daysAgo >= 0; daysAgo -= 1) {
    const dateObj = getPastDateObject(daysAgo);
    const dateStr = formatLocalDate(dateObj);
    const dayLabel = dateObj.toLocaleDateString("en-US", { weekday: "short" });
    const completedCount = habitsList.filter((habit) =>
      habit.completedDates.includes(dateStr)
    ).length;

    const percentage =
      totalHabits === 0 ? 0 : Math.round((completedCount / totalHabits) * 100);

    days.push({
      dateStr,
      dayLabel,
      isToday: daysAgo === 0,
      completedCount,
      percentage,
    });
  }

  return days;
}

function getBestStreak(habitsList) {
  if (habitsList.length === 0) return 0;
  return habitsList.reduce((maxStreak, habit) => {
    const streak = calculateStreak(habit.completedDates);
    return streak > maxStreak ? streak : maxStreak;
  }, 0);
}

function getWeeklyCompletionRate(habitsList, weeklyData) {
  if (habitsList.length === 0) return 0;
  const totalPossible = habitsList.length * 7;
  const totalCompleted = weeklyData.reduce(
    (sum, day) => sum + day.completedCount,
    0
  );
  return Math.round((totalCompleted / totalPossible) * 100);
}

function getFilteredHabits(habitsList, filterType) {
  const today = getTodayDate();

  if (filterType === "done") {
    return habitsList.filter((habit) => habit.completedDates.includes(today));
  }

  if (filterType === "pending") {
    return habitsList.filter((habit) => !habit.completedDates.includes(today));
  }

  return habitsList;
}

/* ==========================================================================
   Header & localStorage Persistence
   ========================================================================== */

function renderHeaderInfo() {
  const now = new Date();
  const formattedDate = now.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  currentDateEl.textContent = formattedDate;
  currentDateEl.setAttribute("datetime", getTodayDate());

  const hour = now.getHours();
  let greeting = "Good evening";
  if (hour < 12) {
    greeting = "Good morning";
  } else if (hour < 17) {
    greeting = "Good afternoon";
  }

  welcomeMessageEl.textContent = `${greeting}. Stay consistent with small, meaningful habits today.`;
}

function saveHabits() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(habits));
  } catch (error) {
    console.error("Failed to save habits to localStorage:", error);
  }
}

function loadHabits() {
  try {
    const rawData = localStorage.getItem(STORAGE_KEY);

    if (rawData === null) {
      habits = DEFAULT_HABITS.map((habit) => ({
        ...habit,
        completedDates: [...habit.completedDates],
      }));
      saveHabits();
      return;
    }

    const parsed = JSON.parse(rawData);
    if (Array.isArray(parsed)) {
      habits = parsed.map((item) => ({
        id: item.id ?? Date.now(),
        name: String(item.name || "").trim(),
        emoji: String(item.emoji || "📌"),
        description: String(
          item.description || "Daily personal habit for steady progress."
        ),
        completedDates: normalizeCompletedDates(item.completedDates),
      }));
    } else {
      habits = [];
    }
  } catch (error) {
    console.error("Failed to load habits from localStorage:", error);
    habits = [];
  }
}

/* ==========================================================================
   Rendering: Statistics, Animated Weekly Chart, Filters & Habit Cards
   ========================================================================== */

function renderWeeklyChart(weeklyData) {
  const summaryText = weeklyData
    .map((day) => `${day.isToday ? "Today" : day.dayLabel} ${day.percentage}%`)
    .join(", ");
  weeklyChartEl.setAttribute(
    "aria-label",
    `Last 7 days habit completion: ${summaryText}`
  );

  const existingCols = weeklyChartEl.querySelectorAll(".chart-col");

  // Update existing columns in place so bars transition smoothly between values
  if (existingCols.length === 7 && !isInitialChartRender) {
    weeklyData.forEach((day, index) => {
      const col = existingCols[index];
      const percentEl = col.querySelector(".chart-percent");
      const fillEl = col.querySelector(".chart-bar-fill");
      const dayEl = col.querySelector(".chart-day");

      col.classList.toggle("is-today", day.isToday);
      col.setAttribute(
        "title",
        `${day.dayLabel} (${day.dateStr}): ${day.percentage}% completed`
      );
      percentEl.textContent = `${day.percentage}%`;
      fillEl.classList.toggle("has-progress", day.percentage > 0);
      fillEl.style.setProperty("--bar-height", `${day.percentage}%`);
      dayEl.textContent = day.isToday ? "Today" : day.dayLabel;
    });
    return;
  }

  // First render: start bars at 0% then animate to actual percentages
  const animateFromZero = isInitialChartRender && !prefersReducedMotion();
  weeklyChartEl.innerHTML = weeklyData
    .map((day) => {
      const colClass = day.isToday ? "chart-col is-today" : "chart-col";
      const fillClass =
        day.percentage > 0 ? "chart-bar-fill has-progress" : "chart-bar-fill";
      const dayText = day.isToday ? "Today" : day.dayLabel;
      const startHeight = animateFromZero ? 0 : day.percentage;

      return `
        <div class="${colClass}" title="${day.dayLabel} (${day.dateStr}): ${day.percentage}% completed">
          <span class="chart-percent">${day.percentage}%</span>
          <div class="chart-bar-track">
            <div class="${fillClass}" style="--bar-height: ${startHeight}%"></div>
          </div>
          <span class="chart-day">${dayText}</span>
        </div>
      `;
    })
    .join("");

  if (animateFromZero) {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const fills = weeklyChartEl.querySelectorAll(".chart-bar-fill");
        weeklyData.forEach((day, index) => {
          if (fills[index]) {
            fills[index].style.setProperty("--bar-height", `${day.percentage}%`);
          }
        });
      });
    });
  }

  isInitialChartRender = false;
}

function updateStats() {
  const today = getTodayDate();
  const totalCount = habits.length;
  const doneCount = habits.filter((habit) =>
    habit.completedDates.includes(today)
  ).length;
  const remainingCount = totalCount - doneCount;

  totalHabitsEl.textContent = String(totalCount);
  doneTodayEl.textContent = String(doneCount);
  remainingHabitsEl.textContent = String(remainingCount);

  habitsSummaryLineEl.textContent =
    totalCount === 0
      ? "0 habits"
      : `${doneCount} of ${totalCount} completed today`;

  const weeklyData = getWeeklyProgressData(habits);
  const bestStreak = getBestStreak(habits);
  const weeklyRate = getWeeklyCompletionRate(habits, weeklyData);

  bestStreakEl.textContent =
    bestStreak === 1 ? "1 day" : `${bestStreak} days`;
  if (previousBestStreak !== null && previousBestStreak !== bestStreak) {
    restartAnimationClass(bestStreakEl, "is-bumping");
  }
  previousBestStreak = bestStreak;

  weeklyRateEl.textContent = `${weeklyRate}%`;
  insightsDoneTodayEl.textContent = String(doneCount);

  renderWeeklyChart(weeklyData);
}

function renderFilterButtons() {
  const filterButtons = habitFiltersEl.querySelectorAll(".filter-btn");
  filterButtons.forEach((btn) => {
    const isActive = btn.dataset.filter === currentFilter;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  });
}

function createHabitCard(habit, options = {}) {
  const {
    index = 0,
    shouldEnter = false,
    shouldPop = false,
    shouldBumpStreak = false,
  } = options;

  const today = getTodayDate();
  const isCompleted = habit.completedDates.includes(today);
  const streak = calculateStreak(habit.completedDates);
  const streakUnit = streak === 1 ? "day" : "days";

  const safeName = escapeHtml(habit.name);
  const safeEmoji = escapeHtml(habit.emoji);
  const safeDescription = escapeHtml(
    habit.description || "Daily personal habit for steady progress."
  );

  const cardClasses = ["habit-card"];
  if (isCompleted) cardClasses.push("completed");
  if (shouldEnter) cardClasses.push("is-entering");

  const statusText = isCompleted ? "Completed today" : "Not completed yet";

  const streakClasses = ["habit-streak"];
  if (streak > 0) streakClasses.push("has-streak");
  if (shouldBumpStreak) streakClasses.push("is-bumping");

  const completeBtnClasses = ["btn", "btn-complete"];
  if (isCompleted) completeBtnClasses.push("is-completed");
  if (shouldPop) completeBtnClasses.push("is-popping");

  const completeBtnLabel = isCompleted ? "Completed ✓" : "Complete";
  const completeAriaLabel = isCompleted
    ? `Mark ${safeName} as incomplete`
    : `Mark ${safeName} as complete`;

  const cardStyle = shouldEnter ? ` style="--card-index: ${Math.min(index, 8)}"` : "";

  return `
    <article class="${cardClasses.join(" ")}" data-id="${habit.id}"${cardStyle}>
      <div class="habit-card-top">
        <div class="habit-emoji" aria-hidden="true">${safeEmoji}</div>
        <div class="habit-info">
          <h3 class="habit-name">${safeName}</h3>
          <p class="habit-description">${safeDescription}</p>
          <div class="habit-meta-row">
            <span class="habit-status-text">${statusText}</span>
            <span class="habit-meta-sep" aria-hidden="true">·</span>
            <span class="${streakClasses.join(" ")}"><span aria-hidden="true">🔥</span> ${streak} ${streakUnit} streak</span>
          </div>
        </div>
      </div>
      <div class="habit-actions">
        <button
          type="button"
          class="${completeBtnClasses.join(" ")}"
          data-action="complete"
          data-id="${habit.id}"
          aria-pressed="${isCompleted}"
          aria-label="${completeAriaLabel}"
        >
          ${completeBtnLabel}
        </button>
        <button
          type="button"
          class="btn btn-delete"
          data-action="delete"
          data-id="${habit.id}"
          aria-label="Delete ${safeName}"
        >
          Delete
        </button>
      </div>
    </article>
  `;
}

function renderHabits(options = {}) {
  const {
    animateCards = false,
    poppedHabitId = null,
    addedHabitId = null,
  } = options;

  const canAnimate = !prefersReducedMotion();

  if (habits.length === 0) {
    habitsGrid.innerHTML = "";
    habitsGrid.hidden = true;
    filteredEmptyStateEl.hidden = true;
    emptyStateEl.hidden = false;
  } else {
    emptyStateEl.hidden = true;
    const filteredHabits = getFilteredHabits(habits, currentFilter);

    if (filteredHabits.length === 0) {
      habitsGrid.innerHTML = "";
      habitsGrid.hidden = true;
      filteredEmptyStateEl.hidden = false;

      if (currentFilter === "done") {
        filteredEmptyTitleEl.textContent = "No habits completed today yet";
        filteredEmptyDescEl.textContent =
          "Mark any pending habit as complete to see it listed here.";
      } else {
        filteredEmptyTitleEl.textContent = "All habits completed today";
        filteredEmptyDescEl.textContent =
          "Great work. You have no pending habits left for today.";
      }
    } else {
      filteredEmptyStateEl.hidden = true;
      habitsGrid.hidden = false;
      habitsGrid.innerHTML = filteredHabits
        .map((habit, index) => {
          const streak = calculateStreak(habit.completedDates);
          const prevStreak = previousStreaks.get(habit.id);
          const shouldBumpStreak =
            canAnimate && prevStreak !== undefined && prevStreak !== streak;

          return createHabitCard(habit, {
            index,
            shouldEnter:
              canAnimate && (animateCards || habit.id === addedHabitId),
            shouldPop: canAnimate && habit.id === poppedHabitId,
            shouldBumpStreak,
          });
        })
        .join("");
    }
  }

  // Record latest streaks so future changes trigger the bump animation
  previousStreaks.clear();
  habits.forEach((habit) => {
    previousStreaks.set(habit.id, calculateStreak(habit.completedDates));
  });

  renderFilterButtons();
  updateStats();
}

/* ==========================================================================
   Habit CRUD Actions & Validation
   ========================================================================== */

function showFormError(message) {
  if (!message) {
    formErrorEl.textContent = "";
    formErrorEl.hidden = true;
    habitInput.classList.remove("input-invalid");
    return;
  }

  formErrorEl.textContent = message;
  formErrorEl.hidden = false;
  habitInput.classList.add("input-invalid");
}

function addHabit() {
  const name = habitInput.value.trim();
  const description = habitDescInput.value.trim();

  if (!name) {
    showFormError("Please enter a habit name before adding.");
    habitInput.focus();
    return;
  }

  const isDuplicate = habits.some(
    (habit) => habit.name.toLowerCase() === name.toLowerCase()
  );

  if (isDuplicate) {
    showFormError(`"${name}" is already in your habit list.`);
    habitInput.focus();
    return;
  }

  const newHabit = {
    id: Date.now(),
    name,
    emoji: selectedEmoji,
    description:
      description || "Stay consistent by completing this habit today.",
    completedDates: [],
  };

  habits.unshift(newHabit);
  saveHabits();
  renderHabits({ addedHabitId: newHabit.id });
  announce(`Added habit ${name}.`);

  habitInput.value = "";
  habitDescInput.value = "";
  showFormError("");
  habitInput.focus();
}

function toggleComplete(habitId) {
  const today = getTodayDate();
  const habit = habits.find((item) => item.id === habitId);
  if (!habit) return;

  habit.completedDates = normalizeCompletedDates(habit.completedDates);

  const dateIndex = habit.completedDates.indexOf(today);
  const markingComplete = dateIndex === -1;

  if (markingComplete) {
    habit.completedDates.push(today);
  } else {
    habit.completedDates.splice(dateIndex, 1);
  }

  saveHabits();
  renderHabits({ poppedHabitId: habitId });

  // Keep keyboard focus on the toggled card's Complete button when still visible
  const updatedBtn = habitsGrid.querySelector(
    `button[data-action="complete"][data-id="${habitId}"]`
  );
  if (updatedBtn) {
    updatedBtn.focus();
  }

  const streak = calculateStreak(habit.completedDates);
  const streakText = streak === 1 ? "1 day" : `${streak} days`;
  announce(
    markingComplete
      ? `${habit.name} completed today. Current streak is ${streakText}.`
      : `${habit.name} marked as not completed today. Current streak is ${streakText}.`
  );
}

function deleteHabit(habitId) {
  const habit = habits.find((item) => item.id === habitId);
  if (!habit) return;

  pendingDeleteId = habitId;
  lastFocusedElement = document.activeElement;
  confirmMessageEl.textContent = `Are you sure you want to delete "${habit.name}"? This action cannot be undone.`;
  confirmModal.hidden = false;
  cancelDeleteBtn.focus();
}

function closeDeleteModal() {
  pendingDeleteId = null;
  confirmModal.hidden = true;

  if (lastFocusedElement && document.contains(lastFocusedElement)) {
    lastFocusedElement.focus();
  } else {
    habitInput.focus();
  }
  lastFocusedElement = null;
}

function confirmDeleteHabit() {
  if (pendingDeleteId === null) return;

  const targetHabit = habits.find((item) => item.id === pendingDeleteId);
  habits = habits.filter((habit) => habit.id !== pendingDeleteId);
  saveHabits();
  renderHabits();
  closeDeleteModal();

  if (targetHabit) {
    announce(`Deleted habit ${targetHabit.name}.`);
  }
}

/* ==========================================================================
   Mobile Navigation Menu
   ========================================================================== */

function setMobileMenuOpen(isOpen) {
  mobileMenuBtn.setAttribute("aria-expanded", String(isOpen));
  mobileMenuBtn.setAttribute(
    "aria-label",
    isOpen ? "Close navigation menu" : "Open navigation menu"
  );
  mobileMenuBtn.setAttribute(
    "title",
    isOpen ? "Close navigation menu" : "Open navigation menu"
  );
  mobileNavEl.hidden = !isOpen;
}

/* ==========================================================================
   Daily Motivational Quote API
   ========================================================================== */

async function fetchDailyQuote() {
  quoteTextEl.textContent = "Loading...";
  quoteAuthorEl.textContent = "";
  refreshQuoteBtn.disabled = true;

  try {
    const response = await fetch(QUOTE_API_URL);

    if (!response.ok) {
      throw new Error(`Quote API responded with status ${response.status}`);
    }

    const data = await response.json();

    if (!data || !data.quote) {
      throw new Error("Invalid quote format received from API");
    }

    quoteTextEl.textContent = `"${data.quote}"`;
    quoteAuthorEl.textContent = `— ${data.author || "Unknown"}`;
  } catch (error) {
    console.warn("Using fallback motivational quote:", error);
    const randomIndex = Math.floor(Math.random() * FALLBACK_QUOTES.length);
    const fallback = FALLBACK_QUOTES[randomIndex];
    quoteTextEl.textContent = `"${fallback.quote}"`;
    quoteAuthorEl.textContent = `— ${fallback.author}`;
  } finally {
    refreshQuoteBtn.disabled = false;
  }
}

/* ==========================================================================
   Event Listeners & Initialization
   ========================================================================== */

function initEventListeners() {
  themeToggleBtn.addEventListener("click", toggleTheme);

  mobileMenuBtn.addEventListener("click", () => {
    const isExpanded = mobileMenuBtn.getAttribute("aria-expanded") === "true";
    setMobileMenuOpen(!isExpanded);
  });

  mobileNavEl.addEventListener("click", (event) => {
    if (event.target.closest("a")) {
      setMobileMenuOpen(false);
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 820 && !mobileNavEl.hidden) {
      setMobileMenuOpen(false);
    }
  });

  addHabitForm.addEventListener("submit", (event) => {
    event.preventDefault();
    addHabit();
  });

  habitInput.addEventListener("input", () => {
    if (!formErrorEl.hidden) {
      showFormError("");
    }
  });

  emojiSelector.addEventListener("click", (event) => {
    const targetBtn = event.target.closest(".emoji-btn");
    if (!targetBtn) return;

    selectedEmoji = targetBtn.dataset.emoji || "📚";

    const allEmojiButtons = emojiSelector.querySelectorAll(".emoji-btn");
    allEmojiButtons.forEach((btn) => {
      const isSelected = btn === targetBtn;
      btn.classList.toggle("active", isSelected);
      btn.setAttribute("aria-pressed", String(isSelected));
    });
  });

  habitFiltersEl.addEventListener("click", (event) => {
    const filterBtn = event.target.closest(".filter-btn");
    if (!filterBtn) return;

    const nextFilter = filterBtn.dataset.filter;
    if (!nextFilter || nextFilter === currentFilter) return;

    currentFilter = nextFilter;
    renderHabits({ animateCards: true });

    const labelMap = {
      all: "Showing all habits.",
      done: "Showing habits completed today.",
      pending: "Showing pending habits.",
    };
    announce(labelMap[currentFilter] || "");
  });

  resetFilterBtn.addEventListener("click", () => {
    currentFilter = "all";
    renderHabits({ animateCards: true });
    announce("Showing all habits.");
  });

  habitsGrid.addEventListener("click", (event) => {
    const actionBtn = event.target.closest("button[data-action]");
    if (!actionBtn) return;

    const habitId = Number(actionBtn.dataset.id);
    const action = actionBtn.dataset.action;

    if (action === "complete") {
      toggleComplete(habitId);
    } else if (action === "delete") {
      deleteHabit(habitId);
    }
  });

  quickAddBtn.addEventListener("click", () => {
    setMobileMenuOpen(false);
    focusAddHabitInput();
  });

  emptyAddBtn.addEventListener("click", focusAddHabitInput);
  refreshQuoteBtn.addEventListener("click", fetchDailyQuote);

  cancelDeleteBtn.addEventListener("click", closeDeleteModal);
  confirmDeleteBtn.addEventListener("click", confirmDeleteHabit);

  confirmModal.addEventListener("click", (event) => {
    if (event.target === confirmModal) {
      closeDeleteModal();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (!confirmModal.hidden) {
        closeDeleteModal();
      } else if (!mobileNavEl.hidden) {
        setMobileMenuOpen(false);
        mobileMenuBtn.focus();
      }
      return;
    }

    // Keep keyboard Tab focus trapped inside the delete confirmation dialog
    if (event.key === "Tab" && !confirmModal.hidden) {
      const focusable = [cancelDeleteBtn, confirmDeleteBtn];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });
}

function initApp() {
  initTheme();
  renderHeaderInfo();
  loadHabits();
  renderHabits({ animateCards: true });
  fetchDailyQuote();
  initEventListeners();
}

document.addEventListener("DOMContentLoaded", initApp);
