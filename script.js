/* ==========================================================================
   Habitly — Daily Habit Tracker Application Logic (Vanilla JavaScript)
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

/**
 * Returns today's local date in YYYY-MM-DD format using en-CA locale.
 * Avoids UTC timezone offset issues (such as in India IST) caused by toISOString().
 */
function getTodayDate() {
  return new Date().toLocaleDateString("en-CA");
}

/**
 * Escapes HTML special characters to prevent XSS when inserting user text into innerHTML.
 */
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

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
        completedDates: Array.isArray(item.completedDates)
          ? item.completedDates
          : [],
      }));
    } else {
      habits = [];
    }
  } catch (error) {
    console.error("Failed to load habits from localStorage:", error);
    habits = [];
  }
}

/**
 * Updates the three summary statistics cards (Total, Done Today, Remaining).
 */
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

  if (totalCount === 0) {
    habitsSummaryLineEl.textContent = "0 habits";
  } else {
    habitsSummaryLineEl.textContent = `${doneCount} of ${totalCount} completed today`;
  }
}

/**
 * Returns the HTML string for an individual habit card.
 * Checks if today's date exists in habit.completedDates to style completed state.
 */
function createHabitCard(habit) {
  const today = getTodayDate();
  const isCompleted = habit.completedDates.includes(today);
  const safeName = escapeHtml(habit.name);
  const safeEmoji = escapeHtml(habit.emoji);
  const safeDescription = escapeHtml(
    habit.description || "Daily personal habit for steady progress."
  );

  const cardClass = isCompleted ? "habit-card completed" : "habit-card";
  const statusText = isCompleted ? "Completed today" : "Not completed yet";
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
          <p class="habit-status-text">${statusText}</p>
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
 * Renders all habit cards dynamically into the grid, toggles the empty state,
 * and updates dashboard summary statistics.
 */
function renderHabits() {
  if (habits.length === 0) {
    habitsGrid.innerHTML = "";
    habitsGrid.hidden = true;
    emptyStateEl.hidden = false;
  } else {
    habitsGrid.hidden = false;
    emptyStateEl.hidden = true;
    habitsGrid.innerHTML = habits.map(createHabitCard).join("");
  }

  updateStats();
}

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
 * Toggles today's completion status for a habit by adding or removing today's date.
 */
function toggleComplete(habitId) {
  const today = getTodayDate();
  const habit = habits.find((item) => item.id === habitId);
  if (!habit) return;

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
 */
function confirmDeleteHabit() {
  if (pendingDeleteId === null) return;

  habits = habits.filter((habit) => habit.id !== pendingDeleteId);
  saveHabits();
  renderHabits();
  closeDeleteModal();
}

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
