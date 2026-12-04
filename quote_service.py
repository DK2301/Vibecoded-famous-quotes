"""Data loading, validation, filtering, and selection logic for quotes."""

from __future__ import annotations

import json
import random
from collections import Counter
from pathlib import Path
from typing import Any

REQUIRED_FIELDS = ("id", "text", "author", "category")


def load_quotes(path: str | Path) -> list[dict[str, Any]]:
    """Load and validate quotes from a JSON file."""
    file_path = Path(path)
    with file_path.open("r", encoding="utf-8") as handle:
        data = json.load(handle)

    if not isinstance(data, list):
        raise ValueError("Quotes JSON must contain a top-level list.")

    seen_ids: set[int] = set()
    validated: list[dict[str, Any]] = []
    for index, item in enumerate(data):
        if not isinstance(item, dict):
            raise ValueError(f"Quote at index {index} must be an object.")
        for field in REQUIRED_FIELDS:
            if field not in item:
                raise ValueError(f"Quote at index {index} missing field '{field}'.")
        quote_id = item["id"]
        if not isinstance(quote_id, int) or quote_id in seen_ids:
            raise ValueError(f"Invalid or duplicate quote id at index {index}: {quote_id!r}")
        seen_ids.add(quote_id)

        cleaned = {
            "id": quote_id,
            "text": str(item["text"]).strip(),
            "author": str(item["author"]).strip(),
            "category": str(item["category"]).strip(),
        }
        if not cleaned["text"] or not cleaned["author"] or not cleaned["category"]:
            raise ValueError(f"Quote id={quote_id} has empty text, author, or category.")
        validated.append(cleaned)

    return validated


def filter_quotes(
    quotes: list[dict[str, Any]],
    author: str | None = None,
    category: str | None = None,
) -> list[dict[str, Any]]:
    """Return quotes matching optional author substring and exact category filters."""
    author_query = (author or "").strip().lower()
    category_query = (category or "").strip().lower()
    if category_query == "all":
        category_query = ""

    results: list[dict[str, Any]] = []
    for quote in quotes:
        if author_query and author_query not in quote["author"].lower():
            continue
        if category_query and quote["category"].lower() != category_query:
            continue
        results.append(quote)
    return results


def get_random_quote(
    quotes: list[dict[str, Any]],
    author: str | None = None,
    category: str | None = None,
    exclude_id: int | None = None,
) -> tuple[dict[str, Any] | None, int]:
    """Pick a random matching quote, avoiding exclude_id when alternatives exist."""
    matches = filter_quotes(quotes, author=author, category=category)
    if not matches:
        return None, 0

    candidates = matches
    if exclude_id is not None and len(matches) > 1:
        filtered = [q for q in matches if q["id"] != exclude_id]
        if filtered:
            candidates = filtered

    return random.choice(candidates), len(matches)


def get_categories(quotes: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Return sorted category metadata with quote counts."""
    counts = Counter(quote["category"] for quote in quotes)
    return [{"name": name, "count": counts[name]} for name in sorted(counts)]


def get_authors(quotes: list[dict[str, Any]]) -> list[str]:
    """Return sorted unique author names."""
    return sorted({quote["author"] for quote in quotes})
