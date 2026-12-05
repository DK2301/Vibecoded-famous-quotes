document.addEventListener("DOMContentLoaded", () => {
  const featuredCard = document.getElementById("featured-card");
  const quoteTextEl = document.getElementById("quote-text");
  const quoteAuthorEl = document.getElementById("quote-author");
  const quoteCategoryEl = document.getElementById("quote-category");
  const quoteNumberEl = document.getElementById("quote-number");
  const randomScopeNoteEl = document.getElementById("random-scope-note");

  const prevBtn = document.getElementById("prev-btn");
  const randomBtn = document.getElementById("random-btn");
  const copyBtn = document.getElementById("copy-btn");
  const resetBtn = document.getElementById("reset-btn");
  const emptyResetBtn = document.getElementById("empty-reset-btn");
  const exportCsvBtn = document.getElementById("export-csv-btn");
  const backToTopBtn = document.getElementById("back-to-top-btn");
  const themeToggle = document.getElementById("theme-toggle");
  const themeToggleLabel = document.getElementById("theme-toggle-label");

  const authorInput = document.getElementById("author-input");
  const categorySelect = document.getElementById("category-select");
  const categoryChips = document.getElementById("category-chips");
  const resultsCountEl = document.getElementById("results-count");
  const quotesGridEl = document.getElementById("quotes-grid");
  const emptyStateEl = document.getElementById("empty-state");

  const THEME_STORAGE_KEY = "quote-app-theme";
  const MAX_HISTORY = 50;
  const initialId = Number(featuredCard.dataset.quoteId) || null;

  const state = {
    currentQuoteId: initialId,
    currentQuote: initialId
      ? {
          id: initialId,
          text: quoteTextEl.textContent.trim(),
          author: quoteAuthorEl.textContent.trim(),
          category: quoteCategoryEl.textContent.trim(),
        }
      : null,
    history: [],
    author: "",
    category: "all",
    visibleQuotes: [],
    debounceTimer: null,
  };

  function applyTheme(theme) {
    const isDark = theme === "dark";
    if (isDark) {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    themeToggle.checked = isDark;
    themeToggle.setAttribute("aria-checked", String(isDark));
    themeToggleLabel.textContent = isDark ? "Dark mode" : "Light mode";
  }

  function initTheme() {
    let initialTheme = "light";
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "dark" || saved === "light") {
        initialTheme = saved;
      }
    } catch {
      // Ignore storage access errors in restricted browsing modes.
    }
    applyTheme(initialTheme);
  }

  async function copyQuoteToClipboard(text, author, buttonEl, defaultLabel) {
    if (!text) {
      return;
    }
    const formatted = `"${text}" — ${author}`;
    try {
      await navigator.clipboard.writeText(formatted);
      buttonEl.textContent = "Copied!";
    } catch {
      buttonEl.textContent = "Copy Failed";
    }
    window.setTimeout(() => {
      buttonEl.textContent = defaultLabel;
    }, 1600);
  }

  function escapeCsvCell(value) {
    const str = String(value ?? "");
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function exportQuotesToCsv(quotes) {
    if (!quotes.length) {
      return;
    }
    const header = ["id", "text", "author", "category"];
    const rows = quotes.map((q) =>
      [q.id, q.text, q.author, q.category].map(escapeCsvCell).join(",")
    );
    const csvContent = "\uFEFF" + [header.join(","), ...rows].join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = hasActiveFilters() ? "quotes-filtered.csv" : "quotes.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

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

  function resolveValidCategory(rawCategory) {
    if (!rawCategory) {
      return "all";
    }
    const target = rawCategory.trim().toLowerCase();
    for (const option of categorySelect.options) {
      if (option.value.toLowerCase() === target) {
        return option.value;
      }
    }
    return "all";
  }

  function initFiltersFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const urlAuthor = params.get("author") || "";
    const urlCategory = resolveValidCategory(params.get("category"));
    state.author = urlAuthor;
    state.category = urlCategory;
    authorInput.value = urlAuthor;
  }

  function syncUrlWithState() {
    const params = buildFilterParams();
    if (state.currentQuoteId !== null) {
      params.set("quote", String(state.currentQuoteId));
    }
    const query = params.toString();
    const nextUrl = query
      ? `${window.location.pathname}?${query}`
      : window.location.pathname;
    window.history.replaceState(null, "", nextUrl);
  }

  function pushHistory(quote) {
    if (!quote) {
      return;
    }
    const last = state.history[state.history.length - 1];
    if (last && last.id === quote.id) {
      return;
    }
    state.history.push(quote);
    if (state.history.length > MAX_HISTORY) {
      state.history.shift();
    }
  }

  function syncHistoryButton() {
    prevBtn.disabled = state.history.length === 0;
  }

  function renderFeaturedQuote(quote, matchingCount, { recordHistory = true } = {}) {
    if (!quote) {
      if (recordHistory && state.currentQuote) {
        pushHistory(state.currentQuote);
      }
      state.currentQuoteId = null;
      state.currentQuote = null;
      featuredCard.dataset.quoteId = "";
      quoteCategoryEl.textContent = "No Match";
      quoteNumberEl.textContent = "";
      quoteTextEl.textContent = "No quotes match your active filters.";
      quoteAuthorEl.textContent = "Try adjusting or resetting your search";
      randomBtn.disabled = true;
      copyBtn.disabled = true;
      randomScopeNoteEl.textContent = "0 matching quotes";
      syncHistoryButton();
      syncUrlWithState();
      return;
    }

    if (recordHistory && state.currentQuote && state.currentQuote.id !== quote.id) {
      pushHistory(state.currentQuote);
    }

    state.currentQuoteId = quote.id;
    state.currentQuote = quote;
    featuredCard.dataset.quoteId = String(quote.id);
    quoteCategoryEl.textContent = quote.category;
    quoteNumberEl.textContent = `#${quote.id}`;
    quoteTextEl.textContent = quote.text;
    quoteAuthorEl.textContent = quote.author;
    randomBtn.disabled = matchingCount === 0;
    copyBtn.disabled = false;

    if (hasActiveFilters()) {
      randomScopeNoteEl.textContent = `Random from ${matchingCount} matching quote${matchingCount === 1 ? "" : "s"}`;
    } else {
      randomScopeNoteEl.textContent = `From all ${matchingCount} quotes`;
    }

    syncHistoryButton();
    highlightFeaturedCardInGrid();
    syncUrlWithState();
  }

  function showPreviousQuote() {
    if (!state.history.length) {
      return;
    }
    const previous = state.history.pop();
    renderFeaturedQuote(previous, state.visibleQuotes.length, { recordHistory: false });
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
      const isActive = chip.dataset.category === state.category;
      chip.classList.toggle("active", isActive);
      if (isActive) {
        chip.scrollIntoView({ inline: "nearest", block: "nearest" });
      }
    });
  }

  function renderQuotesGrid(quotes) {
    state.visibleQuotes = quotes;
    quotesGridEl.innerHTML = "";
    const total = quotes.length;
    resultsCountEl.textContent = `Showing ${total} quote${total === 1 ? "" : "s"}`;
    exportCsvBtn.disabled = total === 0;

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

      const actionsEl = document.createElement("div");
      actionsEl.className = "quote-card-actions";

      const tagBtn = document.createElement("button");
      tagBtn.type = "button";
      tagBtn.className = "quote-card-tag";
      tagBtn.textContent = quote.category;
      tagBtn.title = `Filter by ${quote.category}`;
      tagBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        applyCategory(quote.category);
      });

      const copyCardBtn = document.createElement("button");
      copyCardBtn.type = "button";
      copyCardBtn.className = "quote-card-copy";
      copyCardBtn.textContent = "Copy";
      copyCardBtn.title = "Copy to clipboard";
      copyCardBtn.setAttribute("aria-label", `Copy quote by ${quote.author} to clipboard`);
      copyCardBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        copyQuoteToClipboard(quote.text, quote.author, copyCardBtn, "Copy");
      });

      actionsEl.append(tagBtn, copyCardBtn);
      footerEl.append(authorEl, actionsEl);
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
        syncUrlWithState();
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

  prevBtn.addEventListener("click", showPreviousQuote);

  randomBtn.addEventListener("click", () => {
    fetchRandomQuote();
  });

  copyBtn.addEventListener("click", () => {
    const text = quoteTextEl.textContent.trim();
    const author = quoteAuthorEl.textContent.trim();
    if (!text || !state.currentQuoteId) {
      return;
    }
    copyQuoteToClipboard(text, author, copyBtn, "Copy Quote");
  });

  exportCsvBtn.addEventListener("click", () => {
    exportQuotesToCsv(state.visibleQuotes);
  });

  themeToggle.addEventListener("change", () => {
    const nextTheme = themeToggle.checked ? "dark" : "light";
    applyTheme(nextTheme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Ignore storage access errors in restricted browsing modes.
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

  function syncBackToTopButton() {
    backToTopBtn.hidden = window.scrollY <= 360;
  }

  window.addEventListener("scroll", syncBackToTopButton, { passive: true });
  backToTopBtn.addEventListener("click", () => {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  });

  initTheme();
  initFiltersFromUrl();
  syncHistoryButton();
  syncCategoryControls();
  syncBackToTopButton();
  refreshQuotesList({ updateFeaturedIfNeeded: false });
});
