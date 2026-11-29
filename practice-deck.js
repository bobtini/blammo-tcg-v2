
import { supabase } from "./supabase.js";

const MAX_CARDS = 30;
const MAX_COPIES = 5;
const POLL_INTERVAL = 2000;

let allCards = [];
let selectedBoss = null;
let selectedCards = [];
let searching = false;
let pollingTimer = null;
let matchFound = false;

const container = document.getElementById("practice-deck-builder");

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function getDeck() {
    if (!selectedBoss || selectedCards.length !== MAX_CARDS) {
        return null;
    }

    return [
        selectedBoss.id,
        ...selectedCards.map(card => card.id)
    ];
}

function countCopies(cardId) {
    return selectedCards.filter(card => card.id === cardId).length;
}

function stopPolling() {
    if (pollingTimer) {
        clearInterval(pollingTimer);
        pollingTimer = null;
    }
}

function showMessage(message, type = "info") {
    const status = document.getElementById("practice-status");

    if (!status) return;

    status.textContent = message;
    status.dataset.type = type;
}

function saveMatch(matchData) {
    if (!matchData || !matchData.match_id || matchFound) {
        return;
    }

    matchFound = true;
    searching = false;
    stopPolling();

    // Save the complete match response for the battle script.
    sessionStorage.setItem(
        "blammo_practice_match",
        JSON.stringify(matchData)
    );

    showMessage(
        `Opponent found: ${matchData.opponent || "Opponent"}! Loading battle...`,
        "success"
    );

    window.dispatchEvent(
        new CustomEvent("blammoPracticeMatchFound", {
            detail: matchData
        })
    );
}

function renderBuilder() {
    if (!container) return;

    const bosses = allCards.filter(card => card.category === "Boss");
    const otherCards = allCards.filter(card =>
        card.category === "Bodyguard" ||
        card.category === "Tool"
    );

    const bossHTML = bosses.map(card => `
        <button
            type="button"
            class="practice-card ${selectedBoss?.id === card.id ? "selected" : ""}"
            data-boss-id="${escapeHTML(card.id)}"
        >
            <strong>${escapeHTML(card.name)}</strong>
            <span>Boss</span>
            <span>${Number(card.boss_hp || 6)} HP</span>
        </button>
    `).join("");

    const cardsHTML = otherCards.map(card => {
        const copies = countCopies(card.id);
        const disabled = copies >= MAX_COPIES ||
            selectedCards.length >= MAX_CARDS;

        return `
            <div class="practice-card">
                <strong>${escapeHTML(card.name)}</strong>
                <span>${escapeHTML(card.category)}</span>
                <span>Level ${Number(card.level || 0)}</span>
                ${card.power != null
                    ? `<span>Power ${Number(card.power)}</span>`
                    : ""}
                <span>${copies}/${MAX_COPIES} selected</span>
                <button
                    type="button"
                    data-add-card="${escapeHTML(card.id)}"
                    ${disabled ? "disabled" : ""}
                >
                    Add
                </button>
                <button
                    type="button"
                    data-remove-card="${escapeHTML(card.id)}"
                    ${copies === 0 ? "disabled" : ""}
                >
                    Remove
                </button>
            </div>
        `;
    }).join("");

    container.innerHTML = `
        <div class="practice-builder-content">
            <h2>Practice Mode</h2>
            <p>Build a deck using any active card.</p>

            <div class="practice-deck-progress">
                <strong>Boss:</strong>
                ${selectedBoss
                    ? escapeHTML(selectedBoss.name)
                    : "Choose a Boss"}
            </div>

            <h3>Choose Your Boss</h3>
            <div class="practice-card-grid">
                ${bossHTML || "<p>No active Boss cards found.</p>"}
            </div>

            <div class="practice-deck-progress">
                <strong>Deck:</strong>
                ${selectedCards.length}/${MAX_CARDS} cards
            </div>

            <h3>Bodyguards and Tools</h3>
            <div class="practice-card-grid">
                ${cardsHTML || "<p>No active Bodyguard or Tool cards found.</p>"}
            </div>

            <p id="practice-status" role="status">
                Choose a Boss and 30 other cards to begin.
            </p>

            <div class="practice-actions">
                <button
                    type="button"
                    id="practice-find-match"
                    ${!getDeck() || searching ? "disabled" : ""}
                >
                    ${searching ? "Searching..." : "Find Match"}
                </button>

                <button
                    type="button"
                    id="practice-cancel-search"
                    ${!searching ? "disabled" : ""}
                >
                    Cancel Search
                </button>
            </div>
        </div>
    `;
}

async function loadCards() {
    if (!container) return;

    container.innerHTML = "<p>Loading practice cards...</p>";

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
        container.innerHTML = `
            <p>Could not load cards: ${escapeHTML(error.message)}</p>
        `;
        return;
    }

    allCards = data || [];

    renderBuilder();
}

function addCard(cardId) {
    const card = allCards.find(item => item.id === cardId);

    if (!card || selectedCards.length >= MAX_CARDS) return;
    if (countCopies(cardId) >= MAX_COPIES) return;

    selectedCards.push(card);
    renderBuilder();
}

function removeCard(cardId) {
    const index = selectedCards.findIndex(card => card.id === cardId);

    if (index === -1) return;

    selectedCards.splice(index, 1);
    renderBuilder();
}

async function checkForMatch() {
    if (!searching || matchFound) return;

    const { data, error } = await supabase.rpc(
        "check_practice_matchmaking"
    );

    if (error) {
        console.error("Matchmaking check failed:", error);
        showMessage(
            "Connection issue while checking for an opponent. Retrying...",
            "error"
        );
        return;
    }

    if (data?.status === "matched" && data.match_id) {
        saveMatch(data);
        return;
    }

    if (data?.status === "not_searching") {
        searching = false;
        stopPolling();
        renderBuilder();
        showMessage(
            "You are no longer in the matchmaking queue. Please search again.",
            "error"
        );
        return;
    }

    showMessage(
        "You're in the matchmaking queue. Looking for an opponent..."
    );
}

function startPolling() {
    stopPolling();

    // Check immediately, then keep checking every two seconds.
    checkForMatch();

    pollingTimer = setInterval(
        checkForMatch,
        POLL_INTERVAL
    );
}

async function findPracticeMatch() {
    if (searching || matchFound) return;

    const deck = getDeck();

    if (!selectedBoss) {
        showMessage("Please choose a Boss first.", "error");
        return;
    }

    if (selectedCards.length !== MAX_CARDS) {
        showMessage("Your deck must contain exactly 30 other cards.", "error");
        return;
    }

    const { data, error } = await supabase.rpc(
        "find_practice_match",
        {
            p_deck: deck
        }
    );

    if (error) {
        console.error("Find match failed:", error);
        showMessage(
            `Could not enter matchmaking: ${error.message}`,
            "error"
        );
        return;
    }

    searching = true;
    matchFound = false;

    if (data?.match_id) {
        saveMatch(data);
        return;
    }

    showMessage(
        "You're in the matchmaking queue. Looking for an opponent..."
    );

    renderBuilder();
    startPolling();
}

async function cancelPracticeSearch() {
    if (!searching) return;

    stopPolling();
    searching = false;

    const { error } = await supabase.rpc(
        "leave_practice_queue"
    );

    if (error) {
        console.error("Could not leave queue:", error);
        showMessage(
            `Could not cancel search: ${error.message}`,
            "error"
        );
        return;
    }

    showMessage("You left the matchmaking queue.");
    renderBuilder();
}

if (container) {
    container.addEventListener("click", event => {
        const bossButton = event.target.closest("[data-boss-id]");
        const addButton = event.target.closest("[data-add-card]");
        const removeButton = event.target.closest("[data-remove-card]");

        if (bossButton) {
            const boss = allCards.find(
                card => card.id === bossButton.dataset.bossId
            );

            if (boss) {
                selectedBoss = boss;
                renderBuilder();
            }

            return;
        }

        if (addButton) {
            addCard(addButton.dataset.addCard);
            return;
        }

        if (removeButton) {
            removeCard(removeButton.dataset.removeCard);
            return;
        }

        if (event.target.closest("#practice-find-match")) {
            findPracticeMatch();
            return;
        }

        if (event.target.closest("#practice-cancel-search")) {
            cancelPracticeSearch();
        }
    });

    loadCards();
}

// If the practice page is opened again while searching,
// resume checking for a match.
window.addEventListener("blammoPracticePageOpened", () => {
    if (searching && !matchFound) {
        startPolling();
    }
});

// Clean up the polling interval if the page is closed.
window.addEventListener("beforeunload", stopPolling);
