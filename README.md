# Habitly

A clean, responsive daily habit tracker dashboard with streaks, weekly progress insights, filtering, and dark mode built with pure HTML5, CSS3, and Vanilla JavaScript.

![Habitly Light and Dark Mode Preview](./assets/habitly-preview.svg)

## Links

- **Live Demo (GitHub Pages):** `https://<your-username>.github.io/habitly/` *(replace with your published URL after pushing)*
- **GitHub Repository:** `https://github.com/<your-username>/habitly` *(replace with your repository URL)*

## Main Features

- **Responsive Habit Dashboard:** Clean header with logo, time-aware welcome message, current date, and mobile navigation menu optimized down to 360px width.
- **Full Habit Management:** Add habits with emoji selection and optional descriptions, mark habits complete/incomplete for today, and delete habits with a keyboard-accessible confirmation dialog.
- **Validation & Persistence:** Prevents empty and duplicate habit names with inline error feedback. Persists habits and theme preferences safely in `localStorage` with `try/catch`.
- **Daily Motivational Quote:** Fetches random quotes via the DummyJSON API (`https://dummyjson.com/quotes/random`) using `async/await` with loading states and local fallback quotes.
- **Consecutive-Day Streaks:** Timezone-safe `calculateStreak(completedDates)` pure function showing active fire streak counts on every habit card.
- **Live Insights & 7-Day Chart:** Displays **Best Streak**, **This Week** completion rate, and **Done Today** count alongside a pure-CSS 7-day completion bar chart highlighting today.
- **Persistent Filters:** Switch between **All**, **Done Today**, and **Pending** without losing the active filter when adding, completing, or deleting habits.
- **Dark Mode & System Preference:** Detects `prefers-color-scheme` on first visit, remembers manual toggles in `localStorage`, and uses CSS variables (`[data-theme="dark"]`) with smooth, flash-free transitions.
- **Animations & Reduced Motion:** Card fade-in entrances, button pop feedback, zero-to-actual bar chart animation, and streak bump transitions—all respecting `prefers-reduced-motion: reduce`.
- **Accessibility:** Semantic HTML5 structure, skip-to-content link, `aria-label` / `aria-pressed` / `aria-expanded` attributes, modal focus trapping, 44px minimum button heights, and visible keyboard focus outlines.

## Technologies Used

- HTML5
- CSS3 (CSS Variables, Flexbox, Grid, Keyframe Animations, Media Queries)
- Vanilla JavaScript (DOM API, `localStorage`, Fetch API, `async/await`, `matchMedia`)
- DummyJSON Quotes API (with local fallback array)

*No frameworks, UI kits, or charting libraries are used.*

## Project Structure

```text
habitly/
├── assets/
│   └── habitly-preview.svg
├── index.html
├── style.css
├── script.js
└── README.md
```

## Running Locally

1. Clone the repository or download `index.html`, `style.css`, and `script.js`:
   ```bash
   git clone https://github.com/<your-username>/habitly.git
   cd habitly
   ```
2. Open `index.html` directly in your browser, **or** serve it with the VS Code **Live Server** extension (recommended).

## Deploying to GitHub Pages

1. Commit and push your files to the `main` branch on GitHub:
   ```bash
   git add index.html style.css script.js README.md assets/habitly-preview.svg
   git commit -m "Complete Week 4: Dark mode, animations, accessibility, and README"
   git push origin main
   ```
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **Deploy from a branch**, select `main` and `/ (root)`, and click **Save**.
4. After GitHub Pages finishes building, update the **Live Demo** and **GitHub Repository** links above with your real URLs. *(You may also replace `assets/habitly-preview.svg` with a live browser screenshot if preferred.)*
