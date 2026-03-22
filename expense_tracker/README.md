# Expensio — Full-Stack Expense Tracker

A premium dark-themed expense tracker built with Python Flask, Pandas, and Chart.js.

---

## Folder Structure

```
expense_tracker/
│
├── app.py                   # Flask backend — all API routes + Pandas logic
├── expenses.json            # Auto-created data store (JSON flat file)
├── requirements.txt         # Python dependencies
│
├── templates/
│   └── index.html           # Single-page HTML shell (Jinja2 template)
│
└── static/
    ├── css/
    │   └── style.css        # Premium dark-gold UI — all styling
    └── js/
        └── app.js           # Vanilla JS frontend — API calls, charts, nav
```

---

## File Explanations

### `app.py`
The Flask application and REST API backend.
- **`load_expenses()` / `save_expenses()`** — Read/write the JSON data store.
- **`get_dataframe()`** — Converts the expense list to a Pandas DataFrame with proper dtypes.
- **`GET /api/expenses`** — Returns filtered expenses + KPI stats (total, breakdown, monthly trend). Supports `start_date` / `end_date` query params.
- **`POST /api/expenses`** — Validates and saves a new expense.
- **`DELETE /api/expenses/<id>`** — Removes an expense by ID.
- **`GET /api/categories`** — Returns all unique categories (plus defaults).
- **`GET /api/export/csv`** — Streams a CSV download via Pandas `.to_csv()`.

### `templates/index.html`
The Jinja2 HTML shell. Contains four `<section class="view">` panels: Dashboard, Add Expense, History, Analytics. Chart.js is loaded from CDN.

### `static/css/style.css`
Full premium dark-gold UI.
- CSS custom properties (variables) for the entire color/spacing system.
- Sidebar + main layout, KPI cards, chart cards, transaction list items, add-expense form, filter bar, toast notifications.
- Responsive breakpoints for tablet and mobile.

### `static/js/app.js`
Vanilla JavaScript SPA controller (no framework).
- **Navigation** — Switches between the four views.
- **`fetchData()`** — Calls the API and updates all UI sections.
- **`renderDashboard()`** — Fills KPI cards and renders Pie + Bar charts.
- **`renderAnalytics()`** — Renders horizontal bar chart, line chart, and progress-bar category table.
- **`deleteExpense()`** — DELETE API call + UI refresh.
- **Form submission** — POSTs new expense, shows inline alert + toast.
- **Filters** — Passes date range params to `fetchData()`.

---

## Setup & Run

```bash
# 1. Install dependencies
pip install -r requirements.txt

# 2. Run the app
python app.py

# 3. Open in browser
# http://localhost:5000
```

---

## Features

| Feature | Implementation |
|---|---|
| Add expense | POST /api/expenses with validation |
| Data storage | JSON file via Python `json` module |
| Total & KPIs | Pandas `sum()`, `groupby()` |
| Category breakdown | Pandas `groupby("category").sum()` |
| Charts | Chart.js 4 (doughnut, bar, line, horizontal bar) |
| Date filtering | Pandas boolean indexing on datetime column |
| CSV export | Pandas `to_csv()` streamed as Flask Response |
| Delete expense | DELETE endpoint + instant UI update |
| Responsive UI | CSS Grid + media queries |

---

## Tech Stack

- **Backend**: Python 3.10+, Flask 3, Pandas 2
- **Frontend**: Vanilla JS, Chart.js 4, Google Fonts (Playfair Display + DM Sans)
- **Storage**: JSON flat file (`expenses.json`)
- **Charts**: Chart.js (doughnut, bar, line) — no Matplotlib/server-side rendering needed
