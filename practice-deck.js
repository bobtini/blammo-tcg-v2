
// ==========================================
// BLAMMO TCG
// PRACTICE MODE - DECK BUILDER
// File: practice-deck.js
// ==========================================

import { supabase } from "./supabase.js";

const MAX_CARDS = 30;
const MAX_COPIES = 5;

let allCards = [];
let selectedBoss = null;
let selectedCards = {};
let activeFilter = "All";
let searchTerm = "";
let searching = false;

// ==========================================
// HELPERS
// ==========================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function getCardCount() {
    return Object.values(selectedCards)
        .reduce((total, quantity) => total + quantity, 0);
}

function getTotalCount() {
    return getCardCount() + (selectedBoss ? 1 : 0);
}

function getCardQuantity(cardId) {
    return selectedCards[cardId] || 0;
}

function getSelectedCard(cardId) {
    return allCards.find(card => card.id === cardId);
}

function getDeck() {
    const deck = [];

    if (selectedBoss) {
        deck.push(selectedBoss);
    }

    for (const [cardId, quantity] of Object.entries(selectedCards)) {
        for (let i = 0; i < quantity; i++) {
            deck.push(cardId);
        }
    }

    return deck;
}

function showMessage(message, type = "info") {
    const element = document.getElementById("practice-message");

    if (!element) return;

    element.textContent = message;
    element.className = `practice-message ${type}`;
}

// ==========================================
// STYLES
// ==========================================

function addPracticeStyles() {
    if (document.getElementById("practice-deck-styles")) return;

    const style = document.createElement("style");
    style.id = "practice-deck-styles";

    style.textContent = `
        .practice-builder {
            width: 100%;
            color: #f5f5f5;
        }

        .practice-heading {
            margin-bottom: 22px;
        }

        .practice-heading h1 {
            font-size: 32px;
            margin: 0 0 8px;
            color: #e8bd62;
        }

        .practice-heading p {
            color: #a9adbb;
            margin: 0;
        }

        .practice-summary {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 12px;
            margin-bottom: 20px;
        }

        .practice-stat {
            background: #151d2d;
            border: 1px solid #29344a;
            border-radius: 12px;
            padding: 16px;
        }

        .practice-stat span {
            display: block;
            color: #a9adbb;
            font-size: 12px;
            margin-bottom: 7px;
        }

        .practice-stat strong {
            font-size: 25px;
            color: #e8bd62;
        }

        .practice-progress {
            height: 7px;
            background: #29344a;
            border-radius: 20px;
            overflow: hidden;
            margin-bottom: 22px;
        }

        .practice-progress-fill {
            height: 100%;
            background: #e8bd62;
            width: 0%;
            transition: width .2s ease;
        }

        .practice-section {
            background: #111a29;
            border: 1px solid #29344a;
            border-radius: 14px;
            padding: 18px;
            margin-bottom: 18px;
        }

        .practice-section h2 {
            font-size: 19px;
            margin: 0 0 14px;
        }

        .practice-filters {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            margin-bottom: 15px;
        }

        .practice-filter {
            background: #202b40;
            color: #d7dbea;
            border: 1px solid #34425c;
            padding: 9px 15px;
            border-radius: 20px;
            cursor: pointer;
        }

        .practice-filter.active {
            background: #e8bd62;
            color: #111827;
            border-color: #e8bd62;
            font-weight: bold;
        }

        .practice-search {
            width: 100%;
            box-sizing: border-box;
            background: #0c1421;
            color: white;
            border: 1px solid #34425c;
            border-radius: 9px;
            padding: 12px;
            margin-bottom: 15px;
            font-size: 14px;
        }

        .practice-card-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(155px, 1fr));
            gap: 12px;
        }

        .practice-card {
            background: #1a2639;
            border: 1px solid #35435c;
            border-radius: 11px;
            padding: 12px;
            min-width: 0;
        }

        .practice-card.selected {
            border-color: #e8bd62;
            box-shadow: 0 0 0 1px #e8bd62;
        }

        .practice-card-name {
            font-weight: bold;
            font-size: 15px;
            margin: 8px 0 5px;
        }

        .practice-card-meta {
            color: #a9adbb;
            font-size: 12px;
            margin-bottom: 10px;
        }

        .practice-card img {
            width: 100%;
            height: 125px;
            object-fit: contain;
            border-radius: 7px;
        }

        .practice-card-placeholder {
            height: 125px;
            display: grid;
            place-items: center;
            background: #101a2a;
            border-radius: 7px;
            color: #e8bd62;
            font-size: 35px;
        }

        .practice-card-controls {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
        }

        .practice-card-controls button {
            width: 30px;
            height: 30px;
            border: 0;
            border-radius: 7px;
            background: #34425c;
            color: white;
            font-size: 18px;
            cursor: pointer;
        }

        .practice-card-controls button:disabled {
            opacity: .3;
            cursor: not-allowed;
        }

        .practice-card-controls strong {
            font-size: 14px;
        }

        .practice-boss-option {
            display: flex;
            align-items: center;
            gap: 12px;
            background: #1a2639;
            border: 1px solid #35435c;
            border-radius: 10px;
            padding: 12px;
            margin-bottom: 9px;
            cursor: pointer;
        }

        .practice-boss-option.selected {
            border-color: #e8bd62;
            background: #293047;
        }

        .practice-boss-option input {
            accent-color: #e8bd62;
        }

        .practice-boss-option strong {
            flex: 1;
        }

        .practice-boss-option span {
            color: #a9adbb;
            font-size: 12px;
        }

        .practice-actions {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
            margin-top: 20px;
        }

        .practice-primary,
        .practice-secondary {
            border: 0;
            border-radius: 9px;
            padding: 13px 20px;
            font-weight: bold;
            cursor: pointer;
        }

        .practice-primary {
            background: #e8bd62;
            color: #151515;
            flex: 1;
        }

        .practice-secondary {
            background: #29364d;
            color: white;
        }

        .practice-primary:disabled {
            opacity: .4;
            cursor: not-allowed;
        }

        .practice-message {
            display: none;
            padding: 13px;
            margin: 15px 0;
            border-radius: 9px;
            background: #202b40;
            color: white;
        }

        .practice-message.info,
        .practice-message.success,
        .practice-message.error {
            display: block;
        }

        .practice-message.success {
            border: 1px solid #39875c;
        }

        .practice-message.error {
            border: 1px solid #a34a4a;
        }

        @media (max-width: 600px) {
            .practice-summary {
                grid-template-columns: 1fr 1fr;
            }

            .practice-card-grid {
                grid-template-columns: repeat(2, minmax(0, 1fr));
            }

            .practice-section {
                padding: 12px;
            }
        }
    `;

    document.head.appendChild(style);
}

// ==========================================
// LOAD CARD DATABASE
// ==========================================

async function loadPracticeCards() {
    const { data, error } = await supabase
        .from("cards")
        .select(`
            id,
            card_code,
            name,
            category,
            power,
            level,
            ability,
            ability_type,
            boss_hp,
            rarity,
            image_url,
            sort_order
        `)
        .eq("is_active", true)
        .order("sort_order", { ascending: true });

    if (error) {
        throw new Error(error.message);
    }

    allCards = data || [];

    if (!allCards.length) {
        throw new Error("No active cards were found.");
    }
}

// ==========================================
// RENDER BUILDER
// ==========================================

function renderPracticeBuilder() {
    const container = document.getElementById("practice-deck-builder");

    if (!container) return;

    addPracticeStyles();

    const bosses = allCards.filter(card => card.category === "Boss");

    container.innerHTML = `
        <div class="practice-builder">

            <div class="practice-heading">
                <h1>PRACTICE MODE</h1>
                <p>Build your deck using every card in the BLAMMO collection.</p>
            </div>

            <div class="practice-summary">
                <div class="practice-stat">
                    <span>DECK SIZE</span>
                    <strong id="practice-total">0 / 31</strong>
                </div>

                <div class="practice-stat">
                    <span>BOSS</span>
                    <strong id="practice-boss-count">0 / 1</strong>
                </div>

                <div class="practice-stat">
                    <span>OTHER CARDS</span>
                    <strong id="practice-other-count">0 / 30</strong>
                </div>
            </div>

            <div class="practice-progress">
                <div class="practice-progress-fill"
                     id="practice-progress-fill"></div>
            </div>

            <div class="practice-section">
                <h2>1. Choose your Boss</h2>

                <div id="practice-boss-list">
                    ${
                        bosses.map(card => `
                            <label class="practice-boss-option">
                                <input
                                    type="radio"
                                    name="practice-boss"
                                    value="${escapeHTML(card.id)}"
                                >

                                <strong>${escapeHTML(card.name)}</strong>

                                <span>
                                    ${escapeHTML(card.rarity || "Boss")}
                                    · ${Number(card.boss_hp || 6)} HP
                                </span>
                            </label>
                        `).join("")
                    }
                </div>
            </div>

            <div class="practice-section">
                <h2>2. Choose 30 Bodyguards and Tools</h2>

                <input
                    type="search"
                    class="practice-search"
                    id="practice-search"
                    placeholder="Search cards..."
                >

                <div class="practice-filters">
                    <button class="practice-filter active"
                            data-filter="All">All</button>
                    <button class="practice-filter"
                            data-filter="Bodyguard">Bodyguards</button>
                    <button class="practice-filter"
                            data-filter="Tool">Tools</button>
                </div>

                <div class="practice-card-grid"
                     id="practice-card-list"></div>
            </div>

            <div class="practice-message"
                 id="practice-message"></div>

            <div class="practice-actions">
                <button class="practice-primary"
                        id="practice-find-match"
                        disabled>
                    FIND PRACTICE MATCH
                </button>

                <button class="practice-secondary"
                        id="practice-clear-deck">
                    CLEAR DECK
                </button>

                <button class="practice-secondary"
                        id="practice-cancel-search"
                        style="display:none">
                    CANCEL SEARCH
                </button>
            </div>

        </div>
    `;

    attachPracticeEvents();
    renderPracticeCardList();
    updatePracticeSummary();
}

// ==========================================
// RENDER CARD LIST
// ==========================================

function renderPracticeCardList() {
    const container = document.getElementById("practice-card-list");

    if (!container) return;

    const cards = allCards.filter(card => {
        if (card.category === "Boss") return false;

        const matchesFilter =
            activeFilter === "All" ||
            card.category === activeFilter;

        const matchesSearch =
            card.name.toLowerCase().includes(searchTerm) ||
            (card.card_code || "").toLowerCase().includes(searchTerm);

        return matchesFilter && matchesSearch;
    });

    if (!cards.length) {
        container.innerHTML = `
            <p>No cards found.</p>
        `;
        return;
    }

    container.innerHTML = cards.map(card => {
        const quantity = getCardQuantity(card.id);
        const image = card.image_url
            ? `
                <img
                    src="${escapeHTML(card.image_url)}"
                    alt="${escapeHTML(card.name)}"
                    loading="lazy"
                    onerror="this.outerHTML='<div class=&quot;practice-card-placeholder&quot;>🃏</div>'"
                >
            `
            : `<div class="practice-card-placeholder">🃏</div>`;

        return `
            <div class="practice-card ${quantity ? "selected" : ""}">

                ${image}

                <div class="practice-card-name">
                    ${escapeHTML(card.name)}
                </div>

                <div class="practice-card-meta">
                    ${escapeHTML(card.category)}
                    · Level ${Number(card.level || 0)}
                    ${card.power !== null && card.power !== undefined
                        ? ` · ${Number(card.power)} Power`
                        : ""}
                </div>

                <div class="practice-card-controls">

                    <button
                        data-action="remove"
                        data-card="${escapeHTML(card.id)}"
                        ${quantity <= 0 ? "disabled" : ""}
                        aria-label="Remove one ${escapeHTML(card.name)}"
                    >−</button>

                    <strong>${quantity} / ${MAX_COPIES}</strong>

                    <button
                        data-action="add"
                        data-card="${escapeHTML(card.id)}"
                        ${quantity >= MAX_COPIES ||
                          getCardCount() >= MAX_CARDS
                            ? "disabled"
                            : ""}
                        aria-label="Add one ${escapeHTML(card.name)}"
                    >+</button>

                </div>
            </div>
        `;
    }).join("");
}

// ==========================================
// SUMMARY
// ==========================================

function updatePracticeSummary() {
    const total = getTotalCount();
    const other = getCardCount();

    const totalElement = document.getElementById("practice-total");
    const bossElement = document.getElementById("practice-boss-count");
    const otherElement = document.getElementById("practice-other-count");
    const progress = document.getElementById("practice-progress-fill");
    const findButton = document.getElementById("practice-find-match");

    if (totalElement) {
        totalElement.textContent = `${total} / 31`;
    }

    if (bossElement) {
        bossElement.textContent = `${selectedBoss ? 1 : 0} / 1`;
    }

    if (otherElement) {
        otherElement.textContent = `${other} / 30`;
    }

    if (progress) {
        progress.style.width = `${Math.min(100, total / 31 * 100)}%`;
    }

    if (findButton) {
        findButton.disabled =
            !selectedBoss ||
            other !== 30 ||
            searching;
    }
}

// ==========================================
// ADD / REMOVE CARDS
// ==========================================

function addCard(cardId) {
    const card = getSelectedCard(cardId);

    if (!card || card.category === "Boss") return;

    const quantity = getCardQuantity(cardId);

    if (quantity >= MAX_COPIES) {
        showMessage("You can only have five copies of each card.", "error");
        return;
    }

    if (getCardCount() >= MAX_CARDS) {
        showMessage("Your deck already has 30 Bodyguards and Tools.", "error");
        return;
    }

    selectedCards[cardId] = quantity + 1;

    showMessage("", "info");
    renderPracticeCardList();
    updatePracticeSummary();
}

function removeCard(cardId) {
    const quantity = getCardQuantity(cardId);

    if (quantity <= 0) return;

    if (quantity === 1) {
        delete selectedCards[cardId];
    } else {
        selectedCards[cardId] = quantity - 1;
    }

    renderPracticeCardList();
    updatePracticeSummary();
}

// ==========================================
// EVENTS
// ==========================================

function attachPracticeEvents() {
    document.querySelectorAll(".practice-boss-option").forEach(option => {
        option.addEventListener("click", () => {
            const radio = option.querySelector("input");

            selectedBoss = radio.value;

            document.querySelectorAll(".practice-boss-option")
                .forEach(item => item.classList.remove("selected"));

            option.classList.add("selected");

            updatePracticeSummary();
        });
    });

    document.querySelectorAll(".practice-filter").forEach(button => {
        button.addEventListener("click", () => {
            activeFilter = button.dataset.filter;

            document.querySelectorAll(".practice-filter")
                .forEach(item => item.classList.remove("active"));

            button.classList.add("active");

            renderPracticeCardList();
        });
    });

    document.getElementById("practice-search")
        ?.addEventListener("input", event => {
            searchTerm = event.target.value.trim().toLowerCase();
            renderPracticeCardList();
        });

    document.getElementById("practice-card-list")
        ?.addEventListener("click", event => {
            const button = event.target.closest("button[data-action]");

            if (!button) return;

            const cardId = button.dataset.card;

            if (button.dataset.action === "add") {
                addCard(cardId);
            } else {
                removeCard(cardId);
            }
        });

    document.getElementById("practice-clear-deck")
        ?.addEventListener("click", () => {
            selectedBoss = null;
            selectedCards = {};

            document.querySelectorAll('input[name="practice-boss"]')
                .forEach(input => {
                    input.checked = false;
                });

            document.querySelectorAll(".practice-boss-option")
                .forEach(option => {
                    option.classList.remove("selected");
                });

            renderPracticeCardList();
            updatePracticeSummary();

            showMessage("Your deck has been cleared.", "info");
        });

    document.getElementById("practice-find-match")
        ?.addEventListener("click", findPracticeMatch);

    document.getElementById("practice-cancel-search")
        ?.addEventListener("click", cancelPracticeSearch);
}

// ==========================================
// FIND MATCH
// ==========================================

async function findPracticeMatch() {
    if (searching) return;

    const deck = getDeck();

    if (deck.length !== 31) {
        showMessage("Complete your 31-card deck first.", "error");
        return;
    }

    searching = true;
    updatePracticeSummary();

    const findButton = document.getElementById("practice-find-match");
    const cancelButton = document.getElementById("practice-cancel-search");

    if (findButton) {
        findButton.textContent = "SEARCHING...";
    }

    if (cancelButton) {
        cancelButton.style.display = "inline-block";
    }

    showMessage("Looking for another player...", "info");

    try {
        const { data, error } = await supabase.rpc(
            "find_practice_match",
            {
                p_deck: deck
            }
        );

        if (error) throw error;

        if (data.status === "matched") {
            showMessage(
                `Opponent found: ${data.opponent}. Opening your match...`,
                "success"
            );

            // Save match information for the next game screen.
            sessionStorage.setItem(
                "blammo_practice_match",
                JSON.stringify(data)
            );

            // The battle screen will be added in the next stage.
            window.dispatchEvent(
                new CustomEvent("blammoPracticeMatchFound", {
                    detail: data
                })
            );

        } else {
            showMessage(
                "You're in the matchmaking queue. The battle screen and live match detection are being connected in the next stage.",
                "info"
            );
        }

    } catch (error) {
        showMessage(error.message || "Could not find a match.", "error");

        searching = false;

        if (findButton) {
            findButton.textContent = "FIND PRACTICE MATCH";
        }

        if (cancelButton) {
            cancelButton.style.display = "none";
        }

        updatePracticeSummary();
    }
}

// ==========================================
// CANCEL SEARCH
// ==========================================

async function cancelPracticeSearch() {
    try {
        const { error } = await supabase.rpc("leave_practice_queue");

        if (error) throw error;

        searching = false;

        const findButton = document.getElementById("practice-find-match");
        const cancelButton = document.getElementById("practice-cancel-search");

        if (findButton) {
            findButton.textContent = "FIND PRACTICE MATCH";
        }

        if (cancelButton) {
            cancelButton.style.display = "none";
        }

        showMessage("You left the matchmaking queue.", "info");
        updatePracticeSummary();

    } catch (error) {
        showMessage(error.message || "Could not leave the queue.", "error");
    }
}

// ==========================================
// INITIALISE
// ==========================================

export async function initPracticeDeckBuilder() {
    const container = document.getElementById("practice-deck-builder");

    if (!container) {
        console.error(
            "Practice Mode container #practice-deck-builder was not found."
        );
        return;
    }

    container.innerHTML = "<p>Loading Practice Mode cards...</p>";

    try {
        selectedBoss = null;
        selectedCards = {};
        searching = false;

        await loadPracticeCards();
        renderPracticeBuilder();

    } catch (error) {
        container.innerHTML = `
            <p class="practice-message error">
                ${escapeHTML(error.message)}
            </p>
        `;

        console.error("Practice Mode error:", error);
    }
}

// Automatically initialise if the container already exists.
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
        if (document.getElementById("practice-deck-builder")) {
            initPracticeDeckBuilder();
        }
    });
} else if (document.getElementById("practice-deck-builder")) {
    initPracticeDeckBuilder();
}
