
// ==========================================
// BLAMMO TCG
// PRACTICE MODE - BATTLE SCREEN
// File: practice-battle.js
// ==========================================

import { supabase } from "./supabase.js";

let currentUser = null;
let currentMatch = null;
let currentCards = [];
let refreshInterval = null;
let loading = false;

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

function getSavedMatch() {
    try {
        const saved = sessionStorage.getItem("blammo_practice_match");

        if (!saved) return null;

        const parsed = JSON.parse(saved);

        return parsed.match_id ? parsed : null;
    } catch {
        return null;
    }
}

function getPlayerNumber() {
    if (!currentMatch || !currentUser) return null;

    return currentMatch.player_one === currentUser.id
        ? "one"
        : "two";
}

function getOwnDeck() {
    return currentMatch?.your_deck || [];
}

function getCardById(id) {
    return currentCards.find(card => card.id === id);
}

function getBoss() {
    return getOwnDeck()
        .map(id => getCardById(id))
        .find(card => card?.category === "Boss");
}

function getOwnCards() {
    return getOwnDeck()
        .map(id => getCardById(id))
        .filter(card => card && card.category !== "Boss");
}

function getGameState() {
    return currentMatch?.game_state || {};
}

function getOwnState() {
    const number = getPlayerNumber();

    if (!number) return {};

    return {
        hp: getGameState()[`player_${number}_hp`] ?? 6,
        field: getGameState()[`player_${number}_field`] ?? [],
        hand: getGameState()[`player_${number}_hand`] ?? [],
        deck: getGameState()[`player_${number}_deck`] ?? [],
        void: getGameState()[`player_${number}_void`] ?? []
    };
}

function getOpponentState() {
    const number = getPlayerNumber() === "one" ? "two" : "one";

    return {
        hp: getGameState()[`player_${number}_hp`] ?? 6,
        field: getGameState()[`player_${number}_field`] ?? [],
        hand: getGameState()[`player_${number}_hand`] ?? [],
        deck: getGameState()[`player_${number}_deck`] ?? [],
        void: getGameState()[`player_${number}_void`] ?? []
    };
}

function getCardFromState(card) {
    if (typeof card === "string") {
        return getCardById(card);
    }

    if (card && typeof card === "object") {
        return card;
    }

    return null;
}

function renderBattleCard(card) {
    const data = getCardFromState(card);

    if (!data) {
        return `
            <div class="battle-card">
                <div class="battle-card-name">Unknown card</div>
            </div>
        `;
    }

    return `
        <div class="battle-card">
            <div class="battle-card-name">
                ${escapeHTML(data.name)}
            </div>

            <div class="battle-card-power">
                ${Number(data.power || 0)} POWER
            </div>

            <div class="battle-card-level">
                LEVEL ${Number(data.level || 0)}
            </div>

            <div class="battle-card-ability">
                ${escapeHTML(data.ability || "No ability")}
            </div>
        </div>
    `;
}

// ==========================================
// BATTLE SCREEN STYLES
// ==========================================

function addBattleStyles() {
    if (document.getElementById("blammo-battle-styles")) return;

    const style = document.createElement("style");

    style.id = "blammo-battle-styles";

    style.textContent = `
        #practice-battle-screen {
            position: fixed;
            inset: 0;
            z-index: 99999;
            display: none;
            overflow-y: auto;
            padding: 20px;
            background: #080e1c;
            color: white;
            font-family: Arial, sans-serif;
        }

        #practice-battle-screen * {
            box-sizing: border-box;
        }

        .battle-container {
            max-width: 1250px;
            margin: auto;
        }

        .battle-topbar {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 15px;
            padding-bottom: 18px;
            border-bottom: 1px solid #293650;
        }

        .battle-logo {
            color: #e8bd62;
            font-size: 27px;
            font-weight: 900;
            letter-spacing: 2px;
        }

        .battle-exit {
            background: #263149;
            color: white;
            border: 1px solid #485674;
            border-radius: 8px;
            padding: 11px 16px;
            cursor: pointer;
        }

        .battle-heading {
            text-align: center;
            margin: 20px 0;
        }

        .battle-heading h1 {
            color: #e8bd62;
            margin: 0 0 7px;
            font-size: 26px;
        }

        .battle-heading p {
            color: #a9adbb;
            margin: 0;
        }

        .battle-status {
            text-align: center;
            padding: 12px;
            margin-bottom: 18px;
            border: 1px solid #34425c;
            border-radius: 10px;
            background: #111a29;
            color: #e8bd62;
        }

        .battle-player {
            padding: 18px;
            margin-bottom: 18px;
            background: #111a29;
            border: 1px solid #34425c;
            border-radius: 14px;
        }

        .battle-player-heading {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 10px;
            margin-bottom: 14px;
        }

        .battle-player-heading h2 {
            margin: 0;
            font-size: 19px;
        }

        .battle-hp {
            color: #ff7777;
            font-weight: bold;
            font-size: 18px;
        }

        .battle-section-title {
            color: #e8bd62;
            font-size: 12px;
            font-weight: bold;
            letter-spacing: 1px;
            margin: 16px 0 10px;
        }

        .battle-boss {
            min-height: 120px;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            text-align: center;
            background: linear-gradient(135deg, #293956, #141e32);
            border: 1px solid #e8bd62;
            border-radius: 12px;
            padding: 15px;
        }

        .battle-boss-name {
            font-size: 21px;
            font-weight: bold;
            margin: 5px 0;
        }

        .battle-boss-hp {
            color: #ff7777;
            font-weight: bold;
        }

        .battle-field {
            min-height: 150px;
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: center;
            gap: 12px;
            padding: 15px;
            background: #0c1421;
            border: 1px dashed #465574;
            border-radius: 10px;
        }

        .battle-card {
            width: 140px;
            min-height: 155px;
            padding: 12px;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            gap: 8px;
            text-align: center;
            background: linear-gradient(160deg, #293956, #121d32);
            border: 1px solid #d5ad4a;
            border-radius: 10px;
        }

        .battle-card-name {
            font-size: 14px;
            font-weight: bold;
        }

        .battle-card-power {
            color: #e8bd62;
            font-size: 19px;
            font-weight: bold;
        }

        .battle-card-level {
            color: #a9adbb;
            font-size: 12px;
        }

        .battle-card-ability {
            color: #b7c1d5;
            font-size: 10px;
        }

        .battle-empty {
            color: #77849c;
            font-size: 13px;
            text-align: center;
            padding: 20px;
        }

        .battle-hand {
            display: flex;
            gap: 12px;
            overflow-x: auto;
            padding: 12px 2px;
        }

        .battle-info-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 10px;
            margin-top: 15px;
        }

        .battle-info-box {
            padding: 13px;
            background: #17243a;
            border: 1px solid #34425c;
            border-radius: 9px;
            text-align: center;
        }

        .battle-info-box span {
            display: block;
            color: #a9adbb;
            font-size: 11px;
            margin-bottom: 5px;
        }

        .battle-info-box strong {
            color: #e8bd62;
            font-size: 20px;
        }

        .battle-message {
            padding: 14px;
            margin-top: 15px;
            background: #17243a;
            border: 1px solid #34425c;
            border-radius: 9px;
            text-align: center;
            color: #b7c1d5;
        }

        .battle-error {
            color: #ff9292;
        }

        @media(max-width: 600px) {
            #practice-battle-screen {
                padding: 10px;
            }

            .battle-card {
                width: 115px;
            }

            .battle-info-grid {
                grid-template-columns: 1fr;
            }
        }
    `;

    document.head.appendChild(style);
}

// ==========================================
// CREATE SCREEN
// ==========================================

function createBattleScreen() {
    let screen = document.getElementById("practice-battle-screen");

    if (screen) return screen;

    screen = document.createElement("div");
    screen.id = "practice-battle-screen";

    document.body.appendChild(screen);

    return screen;
}

// ==========================================
// LOAD CARD INFORMATION
// ==========================================

async function loadCards() {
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
            image_url
        `)
        .eq("is_active", true);

    if (error) {
        throw new Error(error.message);
    }

    currentCards = data || [];
}

// ==========================================
// LOAD MATCH
// ==========================================

async function loadMatch(matchId) {
    const { data, error } = await supabase.rpc(
        "get_practice_match",
        {
            p_match_id: matchId
        }
    );

    if (error) {
        throw new Error(error.message);
    }

    if (!data) {
        throw new Error("The match could not be found.");
    }

    if (data.status !== "active") {
        throw new Error("This practice match is no longer active.");
    }

    currentMatch = data;

    await loadCards();

    renderBattle();
}

// ==========================================
// RENDER BATTLE
// ==========================================

function renderBoss(boss, hp, title) {
    return `
        <div class="battle-section-title">${title}</div>

        <div class="battle-boss">
            <div class="battle-boss-name">
                ${escapeHTML(boss?.name || "Boss")}
            </div>

            <div class="battle-boss-hp">
                ❤️ ${Number(hp)} / 6 HP
            </div>

            <div class="battle-card-level">
                ${escapeHTML(boss?.rarity || "Boss")}
            </div>
        </div>
    `;
}

function renderField(cards) {
    if (!Array.isArray(cards) || cards.length === 0) {
        return `
            <div class="battle-empty">
                No Bodyguards on the battlefield
            </div>
        `;
    }

    return cards.map(renderBattleCard).join("");
}

function renderHand(cards) {
    if (!Array.isArray(cards) || cards.length === 0) {
        return `
            <div class="battle-empty">
                Your starting hand has not been initialised yet.
            </div>
        `;
    }

    return cards.map(renderBattleCard).join("");
}

function renderBattle() {
    const screen = createBattleScreen();

    const ownState = getOwnState();
    const opponentState = getOpponentState();
    const ownBoss = getBoss();

    const opponentName = currentMatch.opponent || "Opponent";

    screen.innerHTML = `
        <div class="battle-container">

            <div class="battle-topbar">
                <div class="battle-logo">BLAMMO TCG</div>

                <button class="battle-exit" id="battle-exit">
                    EXIT BATTLE
                </button>
            </div>

            <div class="battle-heading">
                <h1>PRACTICE BATTLE</h1>
                <p>Build your strategy. Defeat the opposing Boss.</p>
            </div>

            <div class="battle-status">
                ${currentMatch.status === "active"
                    ? "MATCH FOUND"
                    : "MATCH FINISHED"}
            </div>

            <section class="battle-player">

                <div class="battle-player-heading">
                    <h2>${escapeHTML(opponentName)}</h2>

                    <div class="battle-hp">
                        ❤️ ${opponentState.hp} / 6 HP
                    </div>
                </div>

                ${renderBoss(null, opponentState.hp, "OPPONENT'S BOSS")}

                <div class="battle-section-title">
                    OPPONENT'S BODYGUARDS
                </div>

                <div class="battle-field">
                    ${renderField(opponentState.field)}
                </div>

            </section>

            <section class="battle-player">

                <div class="battle-player-heading">
                    <h2>You</h2>

                    <div class="battle-hp">
                        ❤️ ${ownState.hp} / 6 HP
                    </div>
                </div>

                ${renderBoss(ownBoss, ownState.hp, "YOUR BOSS")}

                <div class="battle-section-title">
                    YOUR BODYGUARDS
                </div>

                <div class="battle-field">
                    ${renderField(ownState.field)}
                </div>

            </section>

            <section class="battle-player">

                <div class="battle-section-title">
                    YOUR HAND
                </div>

                <div class="battle-hand">
                    ${renderHand(ownState.hand)}
                </div>

                <div class="battle-info-grid">

                    <div class="battle-info-box">
                        <span>CARDS IN DECK</span>
                        <strong>${ownState.deck.length}</strong>
                    </div>

                    <div class="battle-info-box">
                        <span>CARDS IN VOID</span>
                        <strong>${ownState.void.length}</strong>
                    </div>

                    <div class="battle-info-box">
                        <span>TURN</span>
                        <strong>${Number(getGameState().turn || 1)}</strong>
                    </div>

                </div>

            </section>

            <div class="battle-message" id="battle-message">
                Waiting for the battle engine to initialise this match.
            </div>

        </div>
    `;

    screen.style.display = "block";

    document.getElementById("battle-exit")
        ?.addEventListener("click", closeBattle);
}

// ==========================================
// REFRESH MATCH
// ==========================================

async function refreshMatch() {
    if (!currentMatch || loading) return;

    loading = true;

    try {
        const { data, error } = await supabase.rpc(
            "get_practice_match",
            {
                p_match_id: currentMatch.match_id
            }
        );

        if (error) throw error;

        if (data) {
            currentMatch = data;
            renderBattle();
        }
    } catch (error) {
        console.error("Battle refresh error:", error);
    } finally {
        loading = false;
    }
}

// ==========================================
// OPEN BATTLE
// ==========================================

export async function openPracticeBattle(matchId) {
    if (!matchId) {
        alert("No practice match ID was provided.");
        return;
    }

    try {
        addBattleStyles();
        createBattleScreen();

        const { data, error } = await supabase.auth.getUser();

        if (error) throw error;

        currentUser = data.user;

        if (!currentUser) {
            throw new Error("You must be logged in.");
        }

        await loadMatch(matchId);

        if (refreshInterval) {
            clearInterval(refreshInterval);
        }

        refreshInterval = setInterval(refreshMatch, 4000);

    } catch (error) {
        console.error("Practice battle error:", error);

        alert(error.message || "Could not open practice battle.");
    }
}

// ==========================================
// CLOSE BATTLE
// ==========================================

function closeBattle() {
    const screen = document.getElementById("practice-battle-screen");

    if (screen) {
        screen.style.display = "none";
    }

    if (refreshInterval) {
        clearInterval(refreshInterval);
        refreshInterval = null;
    }
}

// ==========================================
// MATCH FOUND EVENT
// ==========================================

window.addEventListener("blammoPracticeMatchFound", async event => {
    const matchId = event.detail?.match_id;

    if (matchId) {
        await openPracticeBattle(matchId);
    }
});

// ==========================================
// INITIALISE
// ==========================================

async function initialiseBattle() {
    addBattleStyles();
    createBattleScreen();

    const { data } = await supabase.auth.getUser();

    currentUser = data.user;

    const savedMatch = getSavedMatch();

    if (savedMatch?.match_id) {
        await openPracticeBattle(savedMatch.match_id);
    }
}

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initialiseBattle
    );
} else {
    initialiseBattle();
}

// ==========================================
// END OF PRACTICE BATTLE
// ==========================================
