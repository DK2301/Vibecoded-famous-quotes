"""Automated tests for the 100 Well-Known Quotes Flask application."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from app import DEFAULT_QUOTES_PATH, create_app


@pytest.fixture()
def client():
    app = create_app()
    app.config["TESTING"] = True
    return app.test_client()


def test_dataset_has_100_unique_valid_quotes():
    raw = json.loads(Path(DEFAULT_QUOTES_PATH).read_text(encoding="utf-8"))
    assert len(raw) == 100

    ids = [q["id"] for q in raw]
    texts = [q["text"].strip().lower() for q in raw]
    assert ids == list(range(1, 101))
    assert len(set(texts)) == 100

    for quote in raw:
        assert quote["text"].strip()
        assert quote["author"].strip()
        assert quote["category"].strip()


def test_home_page_renders(client):
    response = client.get("/")
    assert response.status_code == 200
    html = response.get_data(as_text=True)
    assert "Well-Known Quotes" in html
    assert 'id="quote-text"' in html
    assert 'id="author-input"' in html
    assert 'id="category-select"' in html
    assert 'id="theme-toggle"' in html
    assert 'id="export-csv-btn"' in html
    assert 'id="prev-btn"' in html
    assert 'id="copy-btn"' in html
    assert 'id="back-to-top-btn"' in html


def test_home_page_respects_url_query_params(client):
    resp = client.get("/?author=einstein&category=Humor&quote=89")
    assert resp.status_code == 200
    html = resp.get_data(as_text=True)
    assert 'data-quote-id="89"' in html
    assert "Albert Einstein" in html

    empty_resp = client.get("/?author=NoSuchAuthorXYZ")
    assert empty_resp.status_code == 200
    empty_html = empty_resp.get_data(as_text=True)
    assert 'data-quote-id=""' in empty_html


def test_random_quote_endpoint(client):
    response = client.get("/api/quotes/random")
    assert response.status_code == 200
    payload = response.get_json()
    assert payload["matching_count"] == 100
    quote = payload["quote"]
    assert {"id", "text", "author", "category"} <= set(quote.keys())


def test_random_quote_excludes_current_id(client):
    first = client.get("/api/quotes/random?category=Philosophy").get_json()["quote"]
    for _ in range(10):
        nxt = client.get(
            f"/api/quotes/random?category=Philosophy&exclude_id={first['id']}"
        ).get_json()["quote"]
        assert nxt["id"] != first["id"]
        assert nxt["category"] == "Philosophy"


def test_random_quote_returns_404_when_no_matches(client):
    response = client.get("/api/quotes/random?author=NoSuchAuthorXYZ")
    assert response.status_code == 404
    assert "error" in response.get_json()


def test_filter_quotes_by_author_case_insensitive(client):
    response = client.get("/api/quotes?author=einstein")
    assert response.status_code == 200
    payload = response.get_json()
    assert payload["total"] >= 2
    assert all("einstein" in q["author"].lower() for q in payload["quotes"])


def test_filter_quotes_by_category_and_author(client):
    response = client.get("/api/quotes?author=Jobs&category=Inspiration")
    assert response.status_code == 200
    payload = response.get_json()
    assert payload["total"] == 1
    assert payload["quotes"][0]["author"] == "Steve Jobs"
    assert payload["quotes"][0]["category"] == "Inspiration"


def test_categories_and_authors_endpoints(client):
    cat_resp = client.get("/api/categories")
    assert cat_resp.status_code == 200
    categories = cat_resp.get_json()["categories"]
    assert len(categories) == 10
    assert sum(c["count"] for c in categories) == 100

    auth_resp = client.get("/api/authors")
    assert auth_resp.status_code == 200
    authors = auth_resp.get_json()["authors"]
    assert authors == sorted(authors)
    assert "Albert Einstein" in authors
