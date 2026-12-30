/* ==========================================================================
   Chronicle — History & Inventions Timeline Game Engine
   ========================================================================== */

(() => {
  "use strict";

  const ALL_EVENTS = Array.isArray(window.HISTORY_EVENTS) ? window.HISTORY_EVENTS : [];

  // DOM References
  const elDatasetBadge = document.getElementById("dataset-badge");
  const elScore = document.getElementById("score-value");
  const elPackCount = document.getElementById("pack-count");
  const elBest = document.getElementById("best-value");
  const elModeSelect = document.getElementById("mode-select");
  const elBtnArchive = document.getElementById("btn-archive");
  const elBtnSound = document.getElementById("btn-sound");
  const elBtnRestart = document.getElementById("btn-restart");

  const elFeedback = document.getElementById("feedback-banner");
  const elFeedbackText = document.getElementById("feedback-text");

  const elMysteryCard = document.getElementById("mystery-card");
  const elMysteryType = document.getElementById("mystery-type");
  const elMysteryCategory = document.getElementById("mystery-category");
  const elMysteryYear = document.getElementById("mystery-year");
  const elMysteryTitle = document.getElementById("mystery-title");
  const elMysterySummary = document.getElementById("mystery-summary");

  const elTimelineViewport = document.getElementById("timeline-viewport");
  const elTimelineTrack = document.getElementById("timeline-track");
  const elTimelineSpan = document.getElementById("timeline-span");
  const elScrollLeft = document.getElementById("scroll-left");
  const elScrollRight = document.getElementById("scroll-right");

  // Game Over Modal
  const elGoModal = document.getElementById("gameover-modal");
  const elGoNewBest = document.getElementById("new-best-badge");
  const elGoScore = document.getElementById("go-score");
  const elGoPack = document.getElementById("go-pack");
  const elGoBest = document.getElementById("go-best");
  const elGoMissedYear = document.getElementById("go-missed-year");
  const elGoMissedTitle = document.getElementById("go-missed-title");
  const elGoMissedSummary = document.getElementById("go-missed-summary");
  const elGoMissedDetail = document.getElementById("go-missed-detail");
  const elGoRecapCount = document.getElementById("go-recap-count");
  const elGoRecapList = document.getElementById("go-recap-list");
  const elGoPlayAgain = document.getElementById("go-play-again");
  const elGoBrowse = document.getElementById("go-browse");

  // Archive Modal
  const elArchiveModal = document.getElementById("archive-modal");
  const elArchiveClose = document.getElementById("archive-close");
  const elArchiveSearch = document.getElementById("archive-search");
  const elArchiveType = document.getElementById("archive-type");
  const elArchiveEra = document.getElementById("archive-era");
  const elArchiveCount = document.getElementById("archive-count");
  const elArchiveTbody = document.getElementById("archive-tbody");

  // Game State
  const state = {
    mode: "all",
    deck: [],
    pack: [],
    currentCard: null,
    score: 0,
    isGameOver: false,
    isTransitioning: false,
    selectedSlotIndex: null,
    lastAddedId: null,
    soundEnabled: true,
    audioCtx: null,
  };

  // Format year nicely: -2000 -> "2000 BC", 105 -> "105 AD", 1969 -> "1969"
  function formatYear(year) {
    if (year < 0) return `${Math.abs(year)} BC`;
    if (year > 0 && year < 1000) return `${year} AD`;
    return `${year}`;
  }

  function storageKeyForMode(mode) {
    return `chronicle_best_${mode}`;
  }

  function getBestScore(mode) {
    try {
      const val = parseInt(localStorage.getItem(storageKeyForMode(mode)) || "0", 10);
      return Number.isFinite(val) ? val : 0;
    } catch {
      return 0;
    }
  }

  function setBestScore(mode, val) {
    try {
      localStorage.setItem(storageKeyForMode(mode), String(val));
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  // Synthesized Audio Feedback (zero external assets)
  function playTone(type) {
    if (!state.soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!state.audioCtx) state.audioCtx = new AudioCtx();
      const ctx = state.audioCtx;
      if (ctx.state === "suspended") ctx.resume();

      const now = ctx.currentTime;
      if (type === "correct") {
        [523.25, 659.25, 783.99].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(freq, now + i * 0.065);
          gain.gain.setValueAtTime(0.001, now + i * 0.065);
          gain.gain.exponentialRampToValueAtTime(0.1, now + i * 0.065 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.28);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.065);
          osc.stop(now + i * 0.065 + 0.3);
        });
      } else if (type === "wrong") {
        [240, 175].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(freq, now + i * 0.12);
          gain.gain.setValueAtTime(0.001, now + i * 0.12);
          gain.gain.exponentialRampToValueAtTime(0.08, now + i * 0.12 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.32);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.12);
          osc.stop(now + i * 0.12 + 0.35);
        });
      }
    } catch {
      // Ignore audio errors
    }
  }

  function shuffle(array) {
    const arr = array.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function getFilteredPool(mode) {
    if (mode === "invention") {
      return ALL_EVENTS.filter((e) => e.type === "invention");
    }
    if (mode === "event") {
      return ALL_EVENTS.filter((e) => e.type === "event");
    }
    return ALL_EVENTS;
  }

  function updateModeDropdownCounts() {
    const total = ALL_EVENTS.length;
    const invCount = ALL_EVENTS.filter((e) => e.type === "invention").length;
    const evtCount = ALL_EVENTS.filter((e) => e.type === "event").length;

    const opts = elModeSelect.options;
    if (opts[0]) opts[0].textContent = `All Cards (${total.toLocaleString()})`;
    if (opts[1]) opts[1].textContent = `Inventions Only (${invCount.toLocaleString()})`;
    if (opts[2]) opts[2].textContent = `Historic Events Only (${evtCount.toLocaleString()})`;

    if (total > 0) {
      const minY = Math.min(...ALL_EVENTS.map((e) => e.year));
      const maxY = Math.max(...ALL_EVENTS.map((e) => e.year));
      elDatasetBadge.textContent = `${total.toLocaleString()} Events & Inventions · ${formatYear(minY)} – ${formatYear(maxY)}`;
    }
  }

  function setFeedback(text, variant = "neutral") {
    elFeedbackText.textContent = text;
    elFeedback.classList.remove("is-correct", "is-wrong");
    if (variant === "correct") elFeedback.classList.add("is-correct");
    if (variant === "wrong") elFeedback.classList.add("is-wrong");
  }

  function updateStatsUI() {
    elScore.textContent = String(state.score);
    elPackCount.textContent = String(state.pack.length);
    elBest.textContent = String(getBestScore(state.mode));
  }

  function startNewGame() {
    closeGameOver();
    const pool = getFilteredPool(state.mode);
    if (pool.length < 2) {
      setFeedback("Dataset not loaded yet. Please ensure data/events.js is available.", "wrong");
      return;
    }

    state.deck = shuffle(pool);
    const starter = state.deck.pop();
    state.pack = [starter];
    state.currentCard = state.deck.pop();
    state.score = 0;
    state.isGameOver = false;
    state.isTransitioning = false;
    state.selectedSlotIndex = null;
    state.lastAddedId = starter.id;

    updateStatsUI();
    renderMysteryCard();
    renderTimeline();
    setFeedback(
      `Your starting card is "${starter.title}" (${formatYear(starter.year)}). Did the new card happen before or after it?`,
      "neutral"
    );
  }

  function renderMysteryCard(revealYear = false) {
    const card = state.currentCard;
    if (!card) return;

    // Retrigger deal animation
    elMysteryCard.style.animation = "none";
    void elMysteryCard.offsetWidth;
    elMysteryCard.style.animation = "";
    elMysteryCard.classList.remove("is-shake");

    const isInv = card.type === "invention";
    elMysteryType.textContent = isInv ? "Invention" : "Historic Event";
    elMysteryType.className = `badge ${isInv ? "badge--invention" : "badge--event"}`;
    elMysteryCategory.textContent = card.category;
    elMysteryTitle.textContent = card.title;
    elMysterySummary.textContent = card.summary;

    if (revealYear) {
      elMysteryYear.className = "card-year-seal card-year-seal--revealed";
      elMysteryYear.innerHTML = `<span>${formatYear(card.year)}</span>`;
    } else {
      elMysteryYear.className = "card-year-seal card-year-seal--hidden";
      elMysteryYear.innerHTML = `<span>? ? ? ?</span>`;
    }
  }

  function getSlotLabelAndRange(slotIndex) {
    const pack = state.pack;
    if (slotIndex === 0) {
      return {
        label: "Before",
        range: formatYear(pack[0].year),
      };
    }
    if (slotIndex === pack.length) {
      return {
        label: "After",
        range: formatYear(pack[pack.length - 1].year),
      };
    }
    return {
      label: "Between",
      range: `${formatYear(pack[slotIndex - 1].year)} & ${formatYear(pack[slotIndex].year)}`,
    };
  }

  function renderTimeline(highlightResult = null) {
    elTimelineTrack.innerHTML = "";
    const pack = state.pack;

    if (pack.length > 0) {
      const firstYear = formatYear(pack[0].year);
      const lastYear = formatYear(pack[pack.length - 1].year);
      elTimelineSpan.textContent =
        pack.length === 1 ? `(${firstYear})` : `(${firstYear} → ${lastYear})`;
    } else {
      elTimelineSpan.textContent = "";
    }

    const totalSlots = pack.length + 1;

    for (let i = 0; i < totalSlots; i++) {
      // Render placement slot i
      const slotBtn = document.createElement("button");
      slotBtn.type = "button";
      slotBtn.className = "place-slot";
      slotBtn.dataset.slotIndex = String(i);
      slotBtn.disabled = state.isGameOver || state.isTransitioning;

      if (state.selectedSlotIndex === i) {
        slotBtn.classList.add("is-selected");
      }

      if (highlightResult) {
        if (i === highlightResult.correctSlot) {
          slotBtn.classList.add("is-correct-reveal");
        } else if (i === highlightResult.chosenSlot) {
          slotBtn.classList.add("is-wrong-reveal");
        }
      }

      const { label, range } = getSlotLabelAndRange(i);
      slotBtn.innerHTML = `
        <span class="slot-plus">+</span>
        <span class="slot-label">${label}</span>
        <span class="slot-range">${range}</span>
      `;

      slotBtn.addEventListener("click", () => handlePlacement(i));

      // Drag and drop handlers
      slotBtn.addEventListener("dragover", (e) => {
        if (state.isGameOver || state.isTransitioning) return;
        e.preventDefault();
        slotBtn.classList.add("is-drag-over");
      });
      slotBtn.addEventListener("dragleave", () => {
        slotBtn.classList.remove("is-drag-over");
      });
      slotBtn.addEventListener("drop", (e) => {
        e.preventDefault();
        slotBtn.classList.remove("is-drag-over");
        handlePlacement(i);
      });

      elTimelineTrack.appendChild(slotBtn);

      // Render placed card i (if i < pack.length)
      if (i < pack.length) {
        const card = pack[i];
        const cardEl = document.createElement("article");
        cardEl.className = "card card--placed";
        cardEl.setAttribute("role", "listitem");
        cardEl.dataset.cardId = String(card.id);

        if (card.id === state.lastAddedId) {
          cardEl.classList.add(state.score === 0 ? "is-starter" : "is-just-added");
        }

        const isInv = card.type === "invention";
        cardEl.innerHTML = `
          <div>
            <div class="card-top">
              <span class="badge ${isInv ? "badge--invention" : "badge--event"}">${isInv ? "Invention" : "Event"}</span>
              <span class="badge badge--category">${escapeHtml(card.category)}</span>
            </div>
            <div class="card-year-seal card-year-seal--revealed">${formatYear(card.year)}</div>
            <h4 class="card-title">${escapeHtml(card.title)}</h4>
          </div>
          <p class="card-summary">${escapeHtml(card.summary)}</p>
        `;
        elTimelineTrack.appendChild(cardEl);
      }
    }

    // Auto-scroll newly added card into smooth view
    if (state.lastAddedId !== null) {
      const target = elTimelineTrack.querySelector(`[data-card-id="${state.lastAddedId}"]`);
      if (target) {
        requestAnimationFrame(() => {
          target.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
        });
      }
    }
  }

  function isPlacementCorrect(slotIndex, cardYear) {
    const pack = state.pack;
    const prevYear = slotIndex > 0 ? pack[slotIndex - 1].year : -Infinity;
    const nextYear = slotIndex < pack.length ? pack[slotIndex].year : Infinity;
    // Inclusive on both sides so same-year events placed adjacent to each other always count as correct!
    return cardYear >= prevYear && cardYear <= nextYear;
  }

  function findCorrectSlotIndex(cardYear) {
    for (let i = 0; i <= state.pack.length; i++) {
      if (isPlacementCorrect(i, cardYear)) return i;
    }
    return state.pack.length;
  }

  function handlePlacement(slotIndex) {
    if (state.isGameOver || state.isTransitioning || !state.currentCard) return;

    const card = state.currentCard;
    state.selectedSlotIndex = null;

    if (isPlacementCorrect(slotIndex, card.year)) {
      // Correct!
      state.isTransitioning = true;
      playTone("correct");

      state.pack.splice(slotIndex, 0, card);
      state.score += 1;
      state.lastAddedId = card.id;

      const prevBest = getBestScore(state.mode);
      if (state.score > prevBest) {
        setBestScore(state.mode, state.score);
      }

      updateStatsUI();
      setFeedback(
        `✓ Correct! "${card.title}" happened in ${formatYear(card.year)} and is now in your pack.`,
        "correct"
      );

      if (state.deck.length === 0) {
        // Player cleared the entire deck!
        state.isGameOver = true;
        renderTimeline();
        setFeedback(
          `🏆 Incredible! You placed every single card in this deck (${state.score} in a row)!`,
          "correct"
        );
        state.isTransitioning = false;
        return;
      }

      // Draw next card
      state.currentCard = state.deck.pop();
      state.isTransitioning = false;
      renderMysteryCard(false);
      renderTimeline();
    } else {
      // Wrong — Game Over
      state.isGameOver = true;
      state.isTransitioning = true;
      playTone("wrong");

      const correctSlot = findCorrectSlotIndex(card.year);
      renderMysteryCard(true);
      elMysteryCard.classList.add("is-shake");
      renderTimeline({ chosenSlot: slotIndex, correctSlot });

      const correctDesc = getSlotLabelAndRange(correctSlot);
      const whereText = `${correctDesc.label} ${correctDesc.range}`;
      setFeedback(
        `✕ Not quite! "${card.title}" happened in ${formatYear(card.year)} (${whereText}).`,
        "wrong"
      );

      // Scroll the actual correct slot into view, then open Game Over modal
      const correctSlotEl = elTimelineTrack.querySelector(`[data-slot-index="${correctSlot}"]`);
      if (correctSlotEl) {
        correctSlotEl.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }

      setTimeout(() => {
        state.isTransitioning = false;
        openGameOver(card, slotIndex, correctSlot);
      }, 950);
    }
  }

  function openGameOver(missedCard, chosenSlot, correctSlot) {
    const best = getBestScore(state.mode);
    const isNewBest = state.score > 0 && state.score >= best;

    elGoScore.textContent = String(state.score);
    elGoPack.textContent = String(state.pack.length);
    elGoBest.textContent = String(best);
    elGoNewBest.hidden = !isNewBest;

    elGoMissedYear.textContent = formatYear(missedCard.year);
    elGoMissedTitle.textContent = missedCard.title;
    elGoMissedSummary.textContent = missedCard.summary;

    const chosenInfo = getSlotLabelAndRange(chosenSlot);
    const correctInfo = getSlotLabelAndRange(correctSlot);
    elGoMissedDetail.textContent = `You placed it ${chosenInfo.label.toLowerCase()} ${chosenInfo.range}, but it belonged ${correctInfo.label.toLowerCase()} ${correctInfo.range}.`;

    elGoRecapCount.textContent = String(state.pack.length);
    elGoRecapList.innerHTML = state.pack
      .map(
        (c) => `
      <div class="recap-item">
        <span class="recap-year">${formatYear(c.year)}</span>
        <span class="recap-title">${escapeHtml(c.title)}</span>
        <span class="recap-type">${c.type === "invention" ? "Invention" : "Event"}</span>
      </div>
    `
      )
      .join("");

    elGoModal.hidden = false;
    elGoPlayAgain.focus();
  }

  function closeGameOver() {
    elGoModal.hidden = true;
  }

  // Archive Modal
  function openArchive() {
    renderArchiveTable();
    elArchiveModal.hidden = false;
    elArchiveSearch.focus();
  }

  function closeArchive() {
    elArchiveModal.hidden = true;
  }

  function matchesEra(year, era) {
    if (era === "all") return true;
    if (era === "ancient") return year <= 499;
    if (era === "medieval") return year >= 500 && year <= 1699;
    if (era === "industrial") return year >= 1700 && year <= 1899;
    if (era === "20th") return year >= 1900 && year <= 1979;
    if (era === "modern") return year >= 1980;
    return true;
  }

  function renderArchiveTable() {
    const q = elArchiveSearch.value.trim().toLowerCase();
    const typeFilter = elArchiveType.value;
    const eraFilter = elArchiveEra.value;

    const filtered = ALL_EVENTS.filter((item) => {
      if (typeFilter !== "all" && item.type !== typeFilter) return false;
      if (!matchesEra(item.year, eraFilter)) return false;
      if (q) {
        const hay = `${formatYear(item.year)} ${item.year} ${item.title} ${item.category} ${item.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    elArchiveCount.textContent = `${filtered.length.toLocaleString()} of ${ALL_EVENTS.length.toLocaleString()} shown`;

    const rowsHtml = filtered
      .map(
        (item) => `
      <tr>
        <td class="archive-year-cell">${formatYear(item.year)}</td>
        <td class="archive-title-cell">
          <strong>${escapeHtml(item.title)}</strong>
          <span>${escapeHtml(item.summary)}</span>
        </td>
        <td><span class="badge ${item.type === "invention" ? "badge--invention" : "badge--event"}">${item.type === "invention" ? "Invention" : "Event"}</span></td>
        <td>${escapeHtml(item.category)}</td>
      </tr>
    `
      )
      .join("");

    elArchiveTbody.innerHTML =
      rowsHtml ||
      `<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:24px;">No matching events found.</td></tr>`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Event Listeners
  elMysteryCard.addEventListener("dragstart", (e) => {
    if (state.isGameOver || state.isTransitioning) {
      e.preventDefault();
      return;
    }
    elMysteryCard.classList.add("is-dragging");
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", "mystery-card");
  });

  elMysteryCard.addEventListener("dragend", () => {
    elMysteryCard.classList.remove("is-dragging");
  });

  elModeSelect.addEventListener("change", () => {
    state.mode = elModeSelect.value;
    startNewGame();
  });

  elBtnRestart.addEventListener("click", startNewGame);
  elGoPlayAgain.addEventListener("click", startNewGame);

  elBtnSound.addEventListener("click", () => {
    state.soundEnabled = !state.soundEnabled;
    elBtnSound.textContent = state.soundEnabled ? "🔊" : "🔇";
    elBtnSound.title = state.soundEnabled ? "Sound on" : "Sound muted";
  });

  elBtnArchive.addEventListener("click", openArchive);
  elGoBrowse.addEventListener("click", () => {
    closeGameOver();
    openArchive();
  });
  elArchiveClose.addEventListener("click", closeArchive);

  elArchiveModal.addEventListener("click", (e) => {
    if (e.target === elArchiveModal) closeArchive();
  });

  elArchiveSearch.addEventListener("input", renderArchiveTable);
  elArchiveType.addEventListener("change", renderArchiveTable);
  elArchiveEra.addEventListener("change", renderArchiveTable);

  elScrollLeft.addEventListener("click", () => {
    elTimelineViewport.scrollBy({ left: -320, behavior: "smooth" });
  });
  elScrollRight.addEventListener("click", () => {
    elTimelineViewport.scrollBy({ left: 320, behavior: "smooth" });
  });

  // Keyboard navigation
  document.addEventListener("keydown", (e) => {
    if (!elArchiveModal.hidden) {
      if (e.key === "Escape") closeArchive();
      return;
    }

    if (!elGoModal.hidden) {
      if (e.key === "Enter" || e.key.toLowerCase() === "r") {
        e.preventDefault();
        startNewGame();
      }
      return;
    }

    if (state.isGameOver || state.isTransitioning) return;
    const totalSlots = state.pack.length + 1;

    if (e.key === "ArrowRight") {
      e.preventDefault();
      state.selectedSlotIndex =
        state.selectedSlotIndex === null ? 0 : (state.selectedSlotIndex + 1) % totalSlots;
      highlightSelectedSlot();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      state.selectedSlotIndex =
        state.selectedSlotIndex === null
          ? totalSlots - 1
          : (state.selectedSlotIndex - 1 + totalSlots) % totalSlots;
      highlightSelectedSlot();
    } else if (e.key === "Enter" && state.selectedSlotIndex !== null) {
      e.preventDefault();
      handlePlacement(state.selectedSlotIndex);
    }
  });

  function highlightSelectedSlot() {
    const slots = elTimelineTrack.querySelectorAll(".place-slot");
    slots.forEach((btn) => {
      const idx = parseInt(btn.dataset.slotIndex, 10);
      const isSel = idx === state.selectedSlotIndex;
      btn.classList.toggle("is-selected", isSel);
      if (isSel) {
        btn.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }
    });
  }

  // Initialize
  updateModeDropdownCounts();
  startNewGame();
})();
