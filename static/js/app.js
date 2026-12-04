document.addEventListener("DOMContentLoaded", () => {
  const featuredCard = document.getElementById("featured-card");
  const quoteTextEl = document.getElementById("quote-text");
  const quoteAuthorEl = document.getElementById("quote-author");
  const quoteCategoryEl = document.getElementById("quote-category");
  const quoteNumberEl = document.getElementById("quote-number");
  const randomScopeNoteEl = document.getElementById("random-scope-note");

  const randomBtn = document.getElementById("random-btn");
  const copyBtn = document.getElementById("copy-btn");
  const resetBtn = document.getElementById("reset-btn");
  const emptyResetBtn = document.getElementById("empty-reset-btn");

  const authorInput = document.getElementById("author-input");
  const categorySelect = document.getElementById("category-select");
  const categoryChips = document.getElementById("category-chips");
  const resultsCountEl = document.getElementById("results-count");
  const quotesGridEl = document.getElementById("quotes-grid");
  const emptyStateEl = document.getElementById("empty-state");

  const state = {
    currentQuoteId: Number(featuredCard.dataset.quoteId) || null,
    author: "",
    category: "all",
    debounceTimer: null,
  };

  function buildFilterParams({ excludeId = null } = {}) {
    const params = new URLSearchParams();
    if (state.author.trim()) {
      params.set("author", state.author.trim());
    }
    if (state.category && state.category !== "all") {
      params.set("category", state.category);
    }
    if (excludeId !== null) {
      params.set("exclude_id", String(excludeId));
    }
    return params;
  }

  function hasActiveFilters() {
    return Boolean(state.author.trim()) || state.category !== "all";
  }

  function renderFeaturedQuote(quote, matchingCount) {
    if (!quote) {
      state.currentQuoteId = null;
      featuredCard.dataset.quoteId = "";
      quoteCategoryEl.textContent = "No Match";
      quoteNumberEl.textContent = "";
      quoteTextEl.textContent = "No quotes match your active filters.";
      quoteAuthorEl.textContent = "Try adjusting or resetting your search";
      randomBtn.disabled = true;
      copyBtn.disabled = true;
      randomScopeNoteEl.textContent = "0 matching quotes";
      return;
    }

    state.currentQuoteId = quote.id;
    featuredCard.dataset.quoteId = String(quote.id);
    quoteCategoryEl.textContent = quote.category;
    quoteNumberEl.textContent = `#${quote.id}`;
    quoteTextEl.textContent = quote.text;
    quoteAuthorEl.textContent = quote.author;
    randomBtn.disabled = false;
    copyBtn.disabled = false;

    if (hasActiveFilters()) {
      randomScopeNoteEl.textContent = `Random from ${matchingCount} matching quote${matchingCount === 1 ? "" : "s"}`;
    } else {
      randomScopeNoteEl.textContent = `From all ${matchingCount} quotes`;
    }

    highlightFeaturedCardInGrid();
  }

  function highlightFeaturedCardInGrid() {
    const cards = quotesGridEl.querySelectorAll(".quote-card");
    cards.forEach((card) => {
      const cardId = Number(card.dataset.quoteId);
      card.classList.toggle("is-featured", cardId === state.currentQuoteId);
    });
  }

  function syncCategoryControls() {
    categorySelect.value = state.category;
    const chips = categoryChips.querySelectorAll(".chip");
    chips.forEach((chip) => {
      chip.classList.toggle("active", chip.dataset.category === state.category);
    });
  }

  function renderQuotesGrid(quotes) {
    quotesGridEl.innerHTML = "";
    const total = quotes.length;
    resultsCountEl.textContent = `Showing ${total} quote${total === 1 ? "" : "s"}`;

    if (total === 0) {
      emptyStateEl.classList.remove("hidden");
      return;
    }

    emptyStateEl.classList.add("hidden");
    const fragment = document.createDocumentFragment();

    quotes.forEach((quote) => {
      const card = document.createElement("article");
      card.className = "quote-card";
      card.tabIndex = 0;
      card.dataset.quoteId = String(quote.id);
      if (quote.id === state.currentQuoteId) {
        card.classList.add("is-featured");
      }

      const textEl = document.createElement("p");
      textEl.className = "quote-card-text";
      textEl.textContent = `"${quote.text}"`;

      const footerEl = document.createElement("div");
      footerEl.className = "quote-card-footer";

      const authorEl = document.createElement("span");
      authorEl.className = "quote-card-author";
      authorEl.textContent = quote.author;

      const tagBtn = document.createElement("button");
      tagBtn.type = "button";
      tagBtn.className = "quote-card-tag";
      tagBtn.textContent = quote.category;
      tagBtn.title = `Filter by ${quote.category}`;
      tagBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        applyCategory(quote.category);
      });

      footerEl.append(authorEl, tagBtn);
      card.append(textEl, footerEl);

      const selectCard = () => {
        renderFeaturedQuote(quote, total);
        featuredCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
      };

      card.addEventListener("click", selectCard);
      card.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          selectCard();
        }
      });

      fragment.appendChild(card);
    });

    quotesGridEl.appendChild(fragment);
  }

  async function fetchRandomQuote() {
    const params = buildFilterParams({ excludeId: state.currentQuoteId });
    const response = await fetch(`/api/quotes/random?${params.toString()}`);
    if (!response.ok) {
      renderFeaturedQuote(null, 0);
      return;
    }
    const data = await response.json();
    renderFeaturedQuote(data.quote, data.matching_count);
  }

  async function refreshQuotesList({ updateFeaturedIfNeeded = false } = {}) {
    const params = buildFilterParams();
    const response = await fetch(`/api/quotes?${params.toString()}`);
    if (!response.ok) {
      return;
    }
    const data = await response.json();
    const matches = data.quotes || [];
    renderQuotesGrid(matches);

    if (matches.length === 0) {
      renderFeaturedQuote(null, 0);
      return;
    }

    const currentStillMatches = matches.some((q) => q.id === state.currentQuoteId);
    if (updateFeaturedIfNeeded && !currentStillMatches) {
      const randomMatch = matches[Math.floor(Math.random() * matches.length)];
      renderFeaturedQuote(randomMatch, matches.length);
    } else {
      const currentQuote = matches.find((q) => q.id === state.currentQuoteId);
      if (currentQuote) {
        renderFeaturedQuote(currentQuote, matches.length);
      } else {
        randomScopeNoteEl.textContent = hasActiveFilters()
          ? `Random from ${matches.length} matching quote${matches.length === 1 ? "" : "s"}`
          : `From all ${matches.length} quotes`;
      }
    }
  }

  function applyCategory(category) {
    state.category = category;
    syncCategoryControls();
    refreshQuotesList({ updateFeaturedIfNeeded: true });
  }

  function resetFilters() {
    state.author = "";
    state.category = "all";
    authorInput.value = "";
    syncCategoryControls();
    refreshQuotesList({ updateFeaturedIfNeeded: false });
    fetchRandomQuote();
  }

  randomBtn.addEventListener("click", () => {
    fetchRandomQuote();
  });

  copyBtn.addEventListener("click", async () => {
    const text = quoteTextEl.textContent.trim();
    const author = quoteAuthorEl.textContent.trim();
    if (!text || !state.currentQuoteId) {
      return;
    }
    const formatted = `"${text}" — ${author}`;
    try {
      await navigator.clipboard.writeText(formatted);
      copyBtn.textContent = "Copied!";
      window.setTimeout(() => {
        copyBtn.textContent = "Copy Quote";
      }, 1600);
    } catch {
      copyBtn.textContent = "Copy Failed";
      window.setTimeout(() => {
        copyBtn.textContent = "Copy Quote";
      }, 1600);
    }
  });

  authorInput.addEventListener("input", () => {
    state.author = authorInput.value;
    window.clearTimeout(state.debounceTimer);
    state.debounceTimer = window.setTimeout(() => {
      refreshQuotesList({ updateFeaturedIfNeeded: true });
    }, 180);
  });

  categorySelect.addEventListener("change", () => {
    applyCategory(categorySelect.value);
  });

  categoryChips.addEventListener("click", (event) => {
    const chip = event.target.closest(".chip");
    if (!chip) {
      return;
    }
    applyCategory(chip.dataset.category || "all");
  });

  resetBtn.addEventListener("click", resetFilters);
  emptyResetBtn.addEventListener("click", resetFilters);

  syncCategoryControls();
  refreshQuotesList({ updateFeaturedIfNeeded: false });
});
