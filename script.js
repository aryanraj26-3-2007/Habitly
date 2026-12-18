/* ==========================================================================
   Habitly — Daily Habit Tracker Application Logic (Vanilla JavaScript)
   Covers Week 1 (UI), Week 2 (CRUD, localStorage, Quote API),
   and Week 3 (Streaks, Weekly Progress Chart, Live Insights, Filters)
   ========================================================================== */

const STORAGE_KEY = "habitly_habits_v1";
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

// DOM references
const currentDateEl = document.getElementById("current-date");
const welcomeMessageEl = document.getElementById("welcome-message");

const quoteTextEl = document.getElementById("quote-text");
const quoteAuthorEl = document.getElementById("quote-author");
const refreshQuoteBtn = document.getElementById("refresh-quote-btn");

const totalHabitsEl = document.getElementById("total-habits");
const doneTodayEl = document.getElementById("done-today");
const remainingHabitsEl = document.getElementById("remaining-habits");
const habitsSummaryLineEl = document.getElementById("habits-summary-line");

// Week 3 Insights & Chart DOM references
const bestStreakEl = document.getElementById("best-streak");
const weeklyRateEl = document.getElementById("weekly-rate");
const insightsDoneTodayEl = document.getElementById("insights-done-today");
const weeklyChartEl = document.getElementById("weekly-chart");

// Week 3 Filter DOM references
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
   Date & Data Normalization Helpers (Timezone-Safe)
   ========================================================================== */

/**
 * Formats a Date object as local YYYY-MM-DD using en-CA locale.
 */
function formatLocalDate(date) {
  return date.toLocaleDateString("en-CA");
}

/**
 * Returns today's local date in YYYY-MM-DD format.
 * Avoids UTC timezone offset issues (such as in India IST) caused by toISOString().
 */
function getTodayDate() {
  return formatLocalDate(new Date());
}

/**
 * Returns a Date object shifted back by `daysAgo` local calendar days.
 * Anchoring at noon (12:00) avoids daylight-saving boundary jumps and safely
 * crosses month and year boundaries.
 */
function getPastDateObject(daysAgo) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() - daysAgo);
  return date;
}

/**
 * Returns a YYYY-MM-DD string for `daysAgo` local days before today.
 */
function getPastDateString(daysAgo) {
  return formatLocalDate(getPastDateObject(daysAgo));
}

/**
 * Normalizes completion date arrays by keeping valid YYYY-MM-DD strings and
 * removing duplicates.
 */
function normalizeCompletedDates(dates) {
  if (!Array.isArray(dates)) return [];
  const validDates = dates
    .map((value) => String(value || "").trim())
    .filter((value) => /^\d{4}-\d{2}-\d{2}$/.test(value));
  return Array.from(new Set(validDates));
}

/**
 * Escapes HTML special characters to prevent XSS when inserting user text into innerHTML.
 */
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

/* ==========================================================================
   Pure Week 3 Calculation Functions (Separated from UI Rendering)
   ========================================================================== */

/**
 * Calculates the current consecutive-day streak for a habit.
 * - Returns 0 for empty or missing completion history.
 * - Counts backwards from today if today is completed.
 * - Otherwise starts counting backwards from yesterday.
 * - Stops immediately when a day is missed.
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

/**
 * Computes completion counts and percentages for each of the last 7 days
 * in chronological order (from 6 days ago up to today).
 */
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

/**
 * Returns the highest active streak across all tracked habits.
 */
function getBestStreak(habitsList) {
  if (habitsList.length === 0) return 0;
  return habitsList.reduce((maxStreak, habit) => {
    const streak = calculateStreak(habit.completedDates);
    return streak > maxStreak ? streak : maxStreak;
  }, 0);
}

/**
 * Calculates overall 7-day completion percentage across all habits.
 */
function getWeeklyCompletionRate(habitsList, weeklyData) {
  if (habitsList.length === 0) return 0;
  const totalPossible = habitsList.length * 7;
  const totalCompleted = weeklyData.reduce(
    (sum, day) => sum + day.completedCount,
    0
  );
  return Math.round((totalCompleted / totalPossible) * 100);
}

/**
 * Filters habits according to the active filter ("all", "done", or "pending").
 */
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
   Header & Persistence (localStorage)
   ========================================================================== */

/**
 * Updates the header date and displays a time-aware welcome message.
 */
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

/**
 * Saves the habits array to localStorage using JSON.stringify().
 * Wrapped in try/catch to safely handle storage quota or privacy-mode errors.
 */
function saveHabits() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(habits));
  } catch (error) {
    console.error("Failed to save habits to localStorage:", error);
  }
}

/**
 * Loads saved habits from localStorage using JSON.parse().
 * Seeds sample habits only when no previous Habitly data exists in localStorage.
 */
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
   Rendering: Statistics, Weekly Chart, Filters & Habit Cards
   ========================================================================== */

/**
 * Renders the 7-day completion bar chart into #weekly-chart.
 */
function renderWeeklyChart(weeklyData) {
  weeklyChartEl.innerHTML = weeklyData
    .map((day) => {
      const colClass = day.isToday ? "chart-col is-today" : "chart-col";
      const fillClass =
        day.percentage > 0 ? "chart-bar-fill has-progress" : "chart-bar-fill";
      const dayText = day.isToday ? "Today" : day.dayLabel;

      return `
        <div class="${colClass}" title="${day.dayLabel} (${day.dateStr}): ${day.percentage}% completed">
          <span class="chart-percent">${day.percentage}%</span>
          <div class="chart-bar-track">
            <div class="${fillClass}" style="--bar-height: ${day.percentage}%"></div>
          </div>
          <span class="chart-day">${dayText}</span>
        </div>
      `;
    })
    .join("");
}

/**
 * Updates Week 1/2 summary cards, Week 3 live insights, and the 7-day chart.
 */
function updateStats() {
  const today = getTodayDate();
  const totalCount = habits.length;
  const doneCount = habits.filter((habit) =>
    habit.completedDates.includes(today)
  ).length;
  const remainingCount = totalCount - doneCount;

  // Week 1 & 2 summary counters
  totalHabitsEl.textContent = String(totalCount);
  doneTodayEl.textContent = String(doneCount);
  remainingHabitsEl.textContent = String(remainingCount);

  if (totalCount === 0) {
    habitsSummaryLineEl.textContent = "0 habits";
  } else {
    habitsSummaryLineEl.textContent = `${doneCount} of ${totalCount} completed today`;
  }

  // Week 3 live insights & chart
  const weeklyData = getWeeklyProgressData(habits);
  const bestStreak = getBestStreak(habits);
  const weeklyRate = getWeeklyCompletionRate(habits, weeklyData);

  bestStreakEl.textContent =
    bestStreak === 1 ? "1 day" : `${bestStreak} days`;
  weeklyRateEl.textContent = `${weeklyRate}%`;
  insightsDoneTodayEl.textContent = String(doneCount);

  renderWeeklyChart(weeklyData);
}

/**
 * Synchronizes active visual styling on the filter buttons with `currentFilter`.
 */
function renderFilterButtons() {
  const filterButtons = habitFiltersEl.querySelectorAll(".filter-btn");
  filterButtons.forEach((btn) => {
    const isActive = btn.dataset.filter === currentFilter;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  });
}

/**
 * Returns the HTML string for an individual habit card, including its live streak.
 */
function createHabitCard(habit) {
  const today = getTodayDate();
  const isCompleted = habit.completedDates.includes(today);
  const streak = calculateStreak(habit.completedDates);
  const streakUnit = streak === 1 ? "day" : "days";

  const safeName = escapeHtml(habit.name);
  const safeEmoji = escapeHtml(habit.emoji);
  const safeDescription = escapeHtml(
    habit.description || "Daily personal habit for steady progress."
  );

  const cardClass = isCompleted ? "habit-card completed" : "habit-card";
  const statusText = isCompleted ? "Completed today" : "Not completed yet";
  const streakClass = streak > 0 ? "habit-streak has-streak" : "habit-streak";
  const completeBtnClass = isCompleted
    ? "btn btn-complete is-completed"
    : "btn btn-complete";
  const completeBtnLabel = isCompleted ? "Completed ✓" : "Complete";

  return `
    <article class="${cardClass}" data-id="${habit.id}">
      <div class="habit-card-top">
        <div class="habit-emoji" aria-hidden="true">${safeEmoji}</div>
        <div class="habit-info">
          <h3 class="habit-name">${safeName}</h3>
          <p class="habit-description">${safeDescription}</p>
          <div class="habit-meta-row">
            <span class="habit-status-text">${statusText}</span>
            <span class="habit-meta-sep" aria-hidden="true">·</span>
            <span class="${streakClass}">🔥 ${streak} ${streakUnit} streak</span>
          </div>
        </div>
      </div>
      <div class="habit-actions">
        <button
          type="button"
          class="${completeBtnClass}"
          data-action="complete"
          data-id="${habit.id}"
          aria-pressed="${isCompleted}"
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

/**
 * Renders filtered habit cards dynamically into the grid, toggles empty states,
 * and updates all dashboard summary statistics and insights.
 */
function renderHabits() {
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
      habitsGrid.innerHTML = filteredHabits.map(createHabitCard).join("");
    }
  }

  renderFilterButtons();
  updateStats();
}

/* ==========================================================================
   Habit CRUD Actions & Validation
   ========================================================================== */

/**
 * Shows or clears inline form validation errors.
 */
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

/**
 * Validates and adds a new habit to the habits array, then saves and re-renders.
 * Preserves the currently selected filter.
 */
function addHabit() {
  const name = habitInput.value.trim();
  const description = habitDescInput.value.trim();

  // Prevent empty habit names
  if (!name) {
    showFormError("Please enter a habit name before adding.");
    habitInput.focus();
    return;
  }

  // Prevent duplicate habit names (case-insensitive)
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
  renderHabits();

  // Clear form inputs and errors after adding
  habitInput.value = "";
  habitDescInput.value = "";
  showFormError("");
  habitInput.focus();
}

/**
 * Toggles today's completion status for a habit without allowing duplicate dates.
 * Preserves the currently selected filter.
 */
function toggleComplete(habitId) {
  const today = getTodayDate();
  const habit = habits.find((item) => item.id === habitId);
  if (!habit) return;

  habit.completedDates = normalizeCompletedDates(habit.completedDates);

  const dateIndex = habit.completedDates.indexOf(today);
  if (dateIndex === -1) {
    habit.completedDates.push(today);
  } else {
    habit.completedDates.splice(dateIndex, 1);
  }

  saveHabits();
  renderHabits();
}

/**
 * Opens the confirmation dialog before deleting a habit.
 */
function deleteHabit(habitId) {
  const habit = habits.find((item) => item.id === habitId);
  if (!habit) return;

  pendingDeleteId = habitId;
  confirmMessageEl.textContent = `Are you sure you want to delete "${habit.name}"? This action cannot be undone.`;
  confirmModal.hidden = false;
  confirmDeleteBtn.focus();
}

/**
 * Closes the confirmation modal without deleting.
 */
function closeDeleteModal() {
  pendingDeleteId = null;
  confirmModal.hidden = true;
}

/**
 * Executes the habit deletion once the user confirms in the modal.
 * Preserves the currently selected filter.
 */
function confirmDeleteHabit() {
  if (pendingDeleteId === null) return;

  habits = habits.filter((habit) => habit.id !== pendingDeleteId);
  saveHabits();
  renderHabits();
  closeDeleteModal();
}

/* ==========================================================================
   Daily Motivational Quote API
   ========================================================================== */

/**
 * Fetches a random daily motivational quote from DummyJSON API using async/await.
 * Displays "Loading..." while fetching and falls back to a local quote if the request fails.
 */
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

/**
 * Registers all UI event listeners.
 */
function initEventListeners() {
  // Form submit handles both clicking "Add Habit" and pressing Enter
  addHabitForm.addEventListener("submit", (event) => {
    event.preventDefault();
    addHabit();
  });

  // Clear inline error as soon as the user types again
  habitInput.addEventListener("input", () => {
    if (!formErrorEl.hidden) {
      showFormError("");
    }
  });

  // Emoji selection row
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

  // Week 3: Habit filter buttons (All / Done Today / Pending)
  habitFiltersEl.addEventListener("click", (event) => {
    const filterBtn = event.target.closest(".filter-btn");
    if (!filterBtn) return;

    const nextFilter = filterBtn.dataset.filter;
    if (!nextFilter || nextFilter === currentFilter) return;

    currentFilter = nextFilter;
    renderHabits();
  });

  // Reset filter button in filtered empty state
  resetFilterBtn.addEventListener("click", () => {
    currentFilter = "all";
    renderHabits();
  });

  // Event delegation for Complete and Delete buttons on dynamic habit cards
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

  // Quick-focus buttons to jump to the Add Habit input
  quickAddBtn.addEventListener("click", () => {
    habitInput.scrollIntoView({ behavior: "smooth", block: "center" });
    habitInput.focus();
  });

  emptyAddBtn.addEventListener("click", () => {
    habitInput.scrollIntoView({ behavior: "smooth", block: "center" });
    habitInput.focus();
  });

  // Refresh daily motivational quote button
  refreshQuoteBtn.addEventListener("click", () => {
    fetchDailyQuote();
  });

  // Confirmation modal controls
  cancelDeleteBtn.addEventListener("click", closeDeleteModal);
  confirmDeleteBtn.addEventListener("click", confirmDeleteHabit);

  confirmModal.addEventListener("click", (event) => {
    if (event.target === confirmModal) {
      closeDeleteModal();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !confirmModal.hidden) {
      closeDeleteModal();
    }
  });
}

/**
 * Initializes Habitly once the DOM is ready.
 */
function initApp() {
  renderHeaderInfo();
  loadHabits();
  renderHabits();
  fetchDailyQuote();
  initEventListeners();
}

document.addEventListener("DOMContentLoaded", initApp);
