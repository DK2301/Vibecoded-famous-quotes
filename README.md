# Well-Known Quotes Explorer

A web application built with **Python (Flask)**, **plain HTML**, **vanilla CSS**, and **plain vanilla JavaScript** to explore a curated collection of **100 well-known quotes** with random selection, author search, and category filtering.

## Features

- **100 Curated Quotes**: Stored in `data/quotes.json` across 10 categories (*Inspiration*, *Philosophy*, *Science & Technology*, *Literature*, *Wisdom*, *Leadership*, *Perseverance*, *Creativity*, *Humor*, and *Courage*).
- **Random Quote & History Navigation**: Shows an initial quote on load, fetches new random quotes via `GET /api/quotes/random` (using `exclude_id` to avoid immediate repeats), and includes a **Previous Quote** button backed by an in-memory history stack.
- **Author Search & Category Filtering**: Debounced, case-insensitive substring author search with `<datalist>` suggestions, paired with category filtering (dropdown on desktop, horizontally scrollable chips on mobile, plus clickable tags on individual quote cards).
- **URL State Persistence**: Syncs active `author`, `category`, and featured `quote` ID with the URL via `history.replaceState` and server-side query handling on `GET /` so reloads and shared links preserve state.
- **Copy to Clipboard & CSV Export**: Copy formatted quotes (`"<text>" — <author>`) from either the featured quote or any quote card, and export matching quotes via **Export to CSV** (`quotes.csv` or `quotes-filtered.csv`).
- **Dark / Light Mode Toggle**: Header switch that overrides `:root` CSS variables via `data-theme="dark"` and saves preference in `localStorage`.
- **Mobile-Friendly Controls**: Single category control with horizontally scrollable chips below `720px` and a floating **Back to top** button when scrolling down the list.

## Project Structure

```text
quote-app/
├── app.py                  # Flask application factory, page route, and JSON API endpoints
├── quote_service.py        # Quote loading, validation, filtering, and random selection logic
├── requirements.txt        # Python dependencies (Flask, pytest)
├── data/
│   └── quotes.json         # 100 curated quotes (id, text, author, category)
├── static/
│   ├── css/
│   │   └── styles.css      # Vanilla CSS styling
│   └── js/
│       └── app.js          # Vanilla JS UI state, fetch calls, and DOM updates
├── templates/
│   └── index.html          # Main HTML template
└── tests/
    └── test_app.py         # Pytest suite for dataset integrity and API endpoints
```

## Getting Started

### 1. Create a virtual environment and install dependencies

**Windows (PowerShell):**
```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

**macOS / Linux:**
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### 2. Run the application

**Windows (PowerShell):**
```powershell
.\.venv\Scripts\python.exe app.py
```

**macOS / Linux:**
```bash
python app.py
```

Open [http://127.0.0.1:5000](http://127.0.0.1:5000) in your browser.

## Running Tests

**Windows (PowerShell):**
```powershell
.\.venv\Scripts\python.exe -m pytest -v
```

**macOS / Linux:**
```bash
pytest -v
```

## API Endpoints

| Method & Path | Description | Query Parameters |
| --- | --- | --- |
| `GET /` | Serves the HTML page with an initial or URL-selected quote. | `author`, `category`, `quote` |
| `GET /api/quotes/random` | Returns a random matching quote and `matching_count` (`404` if none match). | `author`, `category`, `exclude_id` |
| `GET /api/quotes` | Returns all matching quotes and `total`. | `author`, `category` |
| `GET /api/categories` | Returns sorted categories with quote counts. | — |
| `GET /api/authors` | Returns a sorted list of unique authors. | — |
