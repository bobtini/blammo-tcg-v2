
import { supabase } from "./supabase.js";
import { startPracticeMatchmaking } from "./practice-matchmaking.js";

let currentMatch = null;
let currentUser = null;

const battleStyles = `
#practice-battle-screen {
    position: fixed;
    inset: 0;
    z-index: 9999;
    background: #080e1c;
    color: #fff;
    overflow-y: auto;
    font-family: Arial, sans-serif;
    padding: 22px;
    box-sizing: border-box;
}

#practice-battle-screen * {
    box-sizing: border-box;
}

.battle-topbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    border-bottom: 1px solid #29334b;
    padding-bottom: 16px;
    margin-bottom: 20px;
}

.battle-logo {
    color: #f5c451;
    font-size: 25px;
    font-weight: 900;
    letter-spacing: 2px;
}

.battle-exit {
    background: #263149;
    color: white;
    border: 1px solid #485674;
    border-radius: 8px;
    padding: 10px 16px;
    cursor: pointer;
}

.battle-status {
    text-align: center;
    color: #f5c451;
    font-weight: bold;
    margin-bottom: 20px;
    font-size: 17px;
}

.battle-player {
    background: #111b30;
    border: 1px solid #34415d;
    border-radius: 14px;
    padding: 18px;
    margin-bottom: 18px;
}

.battle-player-heading {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    margin-bottom: 15px;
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

.battle-boss {
    min-height: 110px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    background: linear-gradient(135deg, #25324d, #172238);
    border: 1px solid #f5c451;
    border-radius: 12px;
    padding: 18px;
    text-align: center;
}

.battle-boss-name {
    font-size: 21px;
    font-weight: bold;
}

.battle-section-title {
    color: #f5c451;
    font-size: 13px;
    font-weight: bold;
    letter-spacing: 1px;
    margin: 20px 0 10px;
}

.battle-field {
    min-height: 115px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 12px;
    border: 1px dashed #465574;
    border-radius: 10px;
    padding: 12px;
}

.battle-empty {
    color: #7f8ba5;
    font-size: 13px;
}

.battle-card {
    width: 125px;
    min-height: 145px;
    background: linear-gradient(160deg, #293956, #121d32);
    border: 1px solid #d5ad4a;
    border-radius: 10px;
    padding: 12px 8px;
    text-align: center;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 8px;
}

.battle-card-name {
    font-weight: bold;
    font-size: 13px;
}

.battle-card-power {
    color: #f5c451;
    font-size: 19px;
    font-weight: bold;
}

.battle-card-level {
    color: #aab6cd;
    font-size: 12px;
}

.battle-hand {
    display: flex;
    gap: 12px;
    overflow-x: auto;
    padding: 12px 2px 18px;
    min-height: 175px;
}

.battle-hand .battle-card {
    flex: 0 0 125px;
}

.battle-controls {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 12px;
    margin: 20px 0;
}

.battle-button {
    background: linear-gradient(135deg, #f5c451, #d99a25);
    color: #111827;
    border: none;
    border-radius: 9px;
    padding: 13px 22px;
    font-weight: bold;
    cursor: pointer;
}

.battle-button.secondary {
    background: #263149;
    color: white;
    border: 1px solid #485674;
}

.battle-button:disabled {
    opacity: .45;
    cursor: not-allowed;
}

.battle-info {
    background: #111b30;
    border: 1px solid #34415d;
    border-radius: 10px;
    padding: 15px;
    text-align: center;
    color: #aab6cd;
    margin-top: 15px;
}

@media (max-width: 600px) {
    #practice-battle-screen {
        padding: 12px;
    }

    .battle-card {
        width: 110px;
    }

    .battle-hand .battle-card {
        flex-basis: 110px;
    }
}
`;

function addBattleStyles() {
    if (document.getElementById("blammo-battle-styles")) return;

    const style = document.createElement("style");
    style.id = "blammo-battle-styles";
    style.textContent = battleStyles;
    document.head.appendChild(style);
}

function createBattleScreen() {
    let screen = document.getElementById("practice-battle-screen");

    if (screen) return screen;

    screen = document.createElement("div");
    screen.id = "practice-battle-screen";
    screen.style.display = "none";

    document.body.appendChild(screen);

    return screen;
}

function safeText(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function getCardName(card) {
    return card?.name || card?.card_name || "Unknown card";
}

function renderCard(card) {
    const name = safeText(getCardName(card));
    const power = Number(card?.power || 0);
    const level = Number(card?.level || 0);

    return `
        <div class="battle-card">
            <div class="battle-card-name">${name}</div>
            <div class="battle-card-power">${power} POWER</div>
            <div class="battle-card-level">LEVEL ${level}</div>
        </div>
    `;
}

function renderField(cards) {
    if (!Array.isArray(cards) || cards.length === 0) {
        return `<div class="battle-empty">No Bodyguards on the battlefield</div>`;
    }

    return cards.map(renderCard).join("");
}

function renderHand(cards) {
    if (!Array.isArray(cards) || cards.length === 0) {
        return `<div class="battle-empty">Your starting hand will appear here when the game engine is connected.</div>`;
    }

    return cards.map(renderCard).join("");
}

function getPlayerState(state, playerNumber) {
    return {
        hp: state?.[`player_${playerNumber}_hp`] ?? 6,
        field: state?.[`player_${playerNumber}_field`] ?? [],
        hand: state?.[`player_${playerNumber}_hand`] ?? [],
        deck: state?.[`player_${playerNumber}_deck`] ?? [],
        void: state?.[`player_${playerNumber}_void`] ?? []
    };
}

function renderBattle(match) {
    const screen = createBattleScreen();
    const state = match.game_state || {};

    const playerOne = getPlayerState(state, "one");
    const playerTwo = getPlayerState(state, "two");

    const isPlayerOne = match.player_one === currentUser?.id;

    const ownState = isPlayerOne ? playerOne : playerTwo;
    const opponentState = isPlayerOne ? playerTwo : playerOne;

    const opponentName =
        match.opponent_username || "Opponent";

    screen.innerHTML = `
        <div class="battle-topbar">
            <div class="battle-logo">BLAMMO TCG</div>
            <button class="battle-exit" id="battle-exit-button">
                Leave Battle
            </button>
        </div>

        <div class="battle-status">
            PRACTICE BATTLE
        </div>

        <section class="battle-player">
            <div class="battle-player-heading">
                <h2>${safeText(opponentName)}</h2>
                <div class="battle-hp">
                    ❤️ ${opponentState.hp} / 6 HP
                </div>
            </div>

            <div class="battle-boss">
                <div class="battle-section-title">OPPONENT'S BOSS</div>
                <div class="battle-boss-name">BOSS</div>
            </div>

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

            <div class="battle-boss">
                <div class="battle-section-title">YOUR BOSS</div>
                <div class="battle-boss-name">BOSS</div>
            </div>

            <div class="battle-section-title">
                YOUR BODYGUARDS
            </div>

            <div class="battle-field">
                ${renderField(ownState.field)}
            </div>
        </section>

        <div class="battle-info">
            <strong>YOUR HAND</strong>
            <div class="battle-hand">
                ${renderHand(ownState.hand)}
            </div>
        </div>

        <div class="battle-controls">
            <button class="battle-button" disabled>
                🎲 Roll Dice
            </button>

            <button class="battle-button" disabled>
                Play Card
            </button>

            <button class="battle-button secondary" disabled>
                End Turn
            </button>
        </div>

        <div class="battle-info">
            <div><strong>Deck:</strong> ${ownState.deck.length} cards</div>
            <div><strong>Void:</strong> ${ownState.void.length} cards</div>
            <p>Battle controls will activate when the game engine is connected.</p>
        </div>
    `;

    screen.style.display = "block";

    document.getElementById("battle-exit-button")
        ?.addEventListener("click", leaveBattle);
}

async function loadPracticeBattle(matchId) {
    try {
        if (!currentUser) {
            const { data } = await supabase.auth.getUser();
            currentUser = data.user;
        }

        if (!currentUser) {
            throw new Error("You must be logged in.");
        }

        const { data, error } = await supabase.rpc(
            "get_practice_match",
            { p_match_id: matchId }
        );

        if (error) throw error;

        if (!data) {
            throw new Error("Match could not be found.");
        }

        // Supports either a direct match object or a wrapped result.
        currentMatch = data.match || data;

        if (!currentMatch.game_state) {
            currentMatch.game_state = {};
        }

        if (currentMatch.status !== "active") {
            throw new Error("This match is no longer active.");
        }

        renderBattle(currentMatch);
    } catch (error) {
        console.error("Could not load practice battle:", error);
        alert(error.message || "Could not load the battle.");
    }
}

async function leaveBattle() {
    const confirmed = confirm(
        "Are you sure you want to leave this battle?"
    );

    if (!confirmed) return;

    const screen = document.getElementById("practice-battle-screen");

    if (screen) {
        screen.style.display = "none";
    }

    currentMatch = null;
    sessionStorage.removeItem("blammo_practice_match");
}

export async function openPracticeBattle(matchId) {
    if (!matchId) {
        alert("No practice match was found.");
        return;
    }

    addBattleStyles();
    createBattleScreen();

    await loadPracticeBattle(matchId);
}

async function initialisePracticeBattle() {
    addBattleStyles();
    createBattleScreen();

    const { data } = await supabase.auth.getUser();
    currentUser = data.user;

    const savedMatchId = sessionStorage.getItem(
        "blammo_practice_match"
    );

    if (savedMatchId) {
        await openPracticeBattle(savedMatchId);
    }
}

window.addEventListener("blammoPracticeMatchFound", async event => {
    const matchId = event.detail?.match_id;

    if (matchId) {
        await openPracticeBattle(matchId);
    }
});

document.addEventListener("DOMContentLoaded", initialisePracticeBattle);
