"""Flask web application for browsing and searching 100 well-known quotes."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from flask import Flask, jsonify, render_template, request

from quote_service import (
    filter_quotes,
    get_authors,
    get_categories,
    get_random_quote,
    load_quotes,
)

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_QUOTES_PATH = BASE_DIR / "data" / "quotes.json"


def _parse_int(raw_value: str | None) -> int | None:
    """Parse an optional integer query parameter safely."""
    if not raw_value:
        return None
    try:
        return int(raw_value)
    except ValueError:
        return None


def create_app(quotes_path: str | Path | None = None) -> Flask:
    """Create and configure the Flask application."""
    app = Flask(__name__)
    data_path = Path(quotes_path) if quotes_path else DEFAULT_QUOTES_PATH
    quotes: list[dict[str, Any]] = load_quotes(data_path)
    app.config["QUOTES"] = quotes

    @app.get("/")
    def index():
        """Serve the main single-page quote explorer."""
        author = request.args.get("author")
        category = request.args.get("category")
        quote_id = _parse_int(request.args.get("quote"))

        matches = filter_quotes(quotes, author=author, category=category)
        initial_quote = (
            next((q for q in matches if q["id"] == quote_id), None)
            if quote_id is not None
            else None
        )
        if initial_quote is None:
            initial_quote, _ = get_random_quote(quotes, author=author, category=category)

        categories = get_categories(quotes)
        authors = get_authors(quotes)
        return render_template(
            "index.html",
            initial_quote=initial_quote,
            categories=categories,
            authors=authors,
            total_quotes=len(quotes),
        )

    @app.get("/api/quotes/random")
    def api_random_quote():
        """Return a random quote matching optional author and category filters."""
        author = request.args.get("author")
        category = request.args.get("category")
        exclude_id = _parse_int(request.args.get("exclude_id"))

        quote, matching_count = get_random_quote(
            quotes,
            author=author,
            category=category,
            exclude_id=exclude_id,
        )
        if quote is None:
            return jsonify({"error": "No quotes match the selected filters."}), 404

        return jsonify({"quote": quote, "matching_count": matching_count})

    @app.get("/api/quotes")
    def api_list_quotes():
        """Return all quotes matching optional author and category filters."""
        author = request.args.get("author")
        category = request.args.get("category")
        matches = filter_quotes(quotes, author=author, category=category)
        return jsonify({"quotes": matches, "total": len(matches)})

    @app.get("/api/categories")
    def api_categories():
        """Return available quote categories and their counts."""
        return jsonify({"categories": get_categories(quotes)})

    @app.get("/api/authors")
    def api_authors():
        """Return sorted unique authors."""
        return jsonify({"authors": get_authors(quotes)})

    return app


app = create_app()


if __name__ == "__main__":
    app.run(debug=True)
