
import { supabase } from "./supabase.js";

const root = document.getElementById("practice-mode");

const DECK_SIZE = 31;
const MAX_COPIES = 4;
const STARTING_HAND = 3;

let user = null;
let cards = [];
let room = null;
let selectedDeck = [];
let state = null;
let poll = null;

const $ = id => document.getElementById(id);

function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;",
        '"': "&quot;", "'": "&#39;"
    })[c]);
}

async function init() {
    const { data } = await supabase.auth.getUser();
    user = data.user;

    if (!user) {
        root.innerHTML = "<h2>Please log in first.</h2>";
        return;
    }

    const { data: cardData, error } = await supabase
        .from("cards")
        .select("*")
        .eq("is_active", true)
        .order("sort_order");

    if (error) {
        root.innerHTML = `<p>${esc(error.message)}</p>`;
        return;
    }

    cards = cardData ?? [];
    menu();
}

function menu() {
    stopPolling();

    root.innerHTML = `
        <div class="practice-panel">
            <h1>Practice Mode</h1>
            <p>Create a room or join a friend.</p>

            <button id="pm-create">Create Room</button>

            <div class="pm-join">
                <input id="pm-code" maxlength="6"
                    placeholder="ROOM CODE">
                <button id="pm-join">Join Room</button>
            </div>
        </div>
    `;

    $("pm-create").onclick = createRoom;

    $("pm-join").onclick = () => {
        joinRoom($("pm-code").value.trim().toUpperCase());
    };
}

async function createRoom() {
    const { data, error } = await supabase.rpc(
        "practice_create_room"
    );

    if (error) return alert(error.message);

    room = Array.isArray(data) ? data[0] : data;
    selectedDeck = [];
    await refresh();
}

async function joinRoom(code) {
    if (code.length !== 6) return alert("Enter a six-character code.");

    const { data, error } = await supabase.rpc(
        "practice_join_room",
        { p_code: code }
    );

    if (error) return alert(error.message);

    room = Array.isArray(data) ? data[0] : data;
    selectedDeck = [];
    await refresh();
}

async function getRoom() {
    const { data, error } = await supabase.rpc(
        "practice_get_room",
        { p_room_id: room.id }
    );

    if (error) {
        console.error(error);
        return null;
    }

    return Array.isArray(data) ? data[0] : data;
}

async function refresh() {
    stopPolling();

    const result = await getRoom();
    if (!result) return;

    room = result;

    if (room.status === "active") {
        await loadMatch();
        return;
    }

    renderLobby();

    poll = setInterval(async () => {
        const updated = await getRoom();
        if (!updated) return;

        room = updated;

        if (room.status === "active") {
            stopPolling();
            await loadMatch();
        } else {
            renderLobby();
        }
    }, 2000);
}

function stopPolling() {
    if (poll) clearInterval(poll);
    poll = null;
}

function myPlayer() {
    return (room.players ?? []).find(
        p => p.player_id === user.id
    );
}

function opponent() {
    return (room.players ?? []).find(
        p => p.player_id !== user.id
    );
}

function countBosses() {
    return selectedDeck.filter(id =>
        cards.find(c => c.id === id)?.category === "Boss"
    ).length;
}

function validateDeck() {
    if (selectedDeck.length !== DECK_SIZE) {
        alert("Your deck must have exactly 31 cards.");
        return false;
    }

    if (countBosses() !== 1) {
        alert("Your deck must contain exactly one Boss.");
        return false;
    }

    const counts = {};

    for (const id of selectedDeck) {
        counts[id] = (counts[id] || 0) + 1;

        if (counts[id] > MAX_COPIES) {
            alert("Maximum four copies of each card.");
            return false;
        }
    }

    return true;
}

function addCard(id) {
    const card = cards.find(c => c.id === id);
    if (!card) return;

    if (selectedDeck.length >= DECK_SIZE) {
        return alert("Your deck is full.");
    }

    if (selectedDeck.filter(x => x === id).length >= MAX_COPIES) {
        return alert("Maximum four copies.");
    }

    if (card.category === "Boss" && countBosses() >= 1) {
        return alert("Only one Boss is allowed.");
    }

    if (!["Boss", "Bodyguard", "Tool"].includes(card.category)) {
        return alert("Invalid card category.");
    }

    selectedDeck.push(id);
    renderLobby();
}

function removeCard(id) {
    const index = selectedDeck.indexOf(id);
    if (index >= 0) selectedDeck.splice(index, 1);
    renderLobby();
}

function renderLobby() {
    const mine = myPlayer();
    const theirs = opponent();

    root.innerHTML = `
        <div class="practice-panel">
            <button id="pm-leave">← Leave Room</button>

            <h1>Room ${esc(room.room_code)}</h1>
            <p>Share this code with your opponent.</p>

            <div class="pm-players">
                <div>
                    <h3>You</h3>
                    <p>${mine?.ready ? "Ready ✓" : "Not ready"}</p>
                </div>
                <div>
                    <h3>Opponent</h3>
                    <p>${theirs ? (theirs.ready ? "Ready ✓" : "Not ready") : "Waiting..."}</p>
                </div>
            </div>

            <h2>Build your deck</h2>
            <p>${selectedDeck.length}/31 cards</p>
            <p>Bosses: ${countBosses()}/1</p>

            <div class="pm-selected">
                ${selectedDeck.map(id => {
                    const c = cards.find(x => x.id === id);
                    return `<button data-remove="${esc(id)}">
                        ${esc(c?.name)} ×
                    </button>`;
                }).join("")}
            </div>

            <h2>Card collection</h2>

            <div class="pm-cards">
                ${cards.map(c => {
                    const count = selectedDeck.filter(id => id === c.id).length;
                    return `
                        <div class="pm-card">
                            <strong>${esc(c.name)}</strong>
                            <span>${esc(c.category)}</span>
                            <span>Level ${c.level}</span>
                            <span>Power ${c.power ?? 0}</span>
                            <button data-add="${esc(c.id)}"
                                ${count >= 4 || selectedDeck.length >= 31
                                    ? "disabled" : ""}>
                                Add ${count}/4
                            </button>
                        </div>
                    `;
                }).join("")}
            </div>

            <button id="pm-save">Save Deck</button>
            <button id="pm-ready">${mine?.ready ? "Unready" : "Ready Up"}</button>

            <p>${theirs ? "Waiting for both players to be ready." :
                "Waiting for an opponent to join."}</p>
        </div>
    `;

    $("pm-leave").onclick = leaveRoom;
    $("pm-save").onclick = saveDeck;
    $("pm-ready").onclick = () => setReady(!mine?.ready);

    root.querySelectorAll("[data-add]").forEach(b => {
        b.onclick = () => addCard(b.dataset.add);
    });

    root.querySelectorAll("[data-remove]").forEach(b => {
        b.onclick = () => removeCard(b.dataset.remove);
    });
}

async function saveDeck() {
    if (!validateDeck()) return;

    const { error } = await supabase.rpc("practice_save_deck", {
        p_room_id: room.id,
        p_card_ids: selectedDeck
    });

    if (error) return alert(error.message);

    alert("Deck saved!");
    await refresh();
}

async function setReady(ready) {
    if (ready && !validateDeck()) return;

    const { error } = await supabase.rpc("practice_set_ready", {
        p_room_id: room.id,
        p_ready: ready
    });

    if (error) return alert(error.message);

    await refresh();
}

async function leaveRoom() {
    stopPolling();

    const { error } = await supabase.rpc("practice_leave_room", {
        p_room_id: room.id
    });

    if (error) console.error(error);

    room = null;
    selectedDeck = [];
    state = null;
    menu();
}

async function loadMatch() {
    stopPolling();

    const { data, error } = await supabase.rpc(
        "practice_get_match_state",
        { p_room_id: room.id }
    );

    if (error) {
        root.innerHTML = `
            <div class="practice-panel">
                <h1>Match setup needed</h1>
                <p>${esc(error.message)}</p>
                <button id="pm-leave">Leave Match</button>
            </div>`;
        $("pm-leave").onclick = leaveRoom;
        return;
    }

    state = data;
    renderMatch();
}

function renderMatch() {
    const me = state.players.find(p => p.player_id === user.id);
    const enemy = state.players.find(p => p.player_id !== user.id);
    const isMyTurn = state.current_player_id === user.id;

    root.innerHTML = `
        <div class="practice-panel">
            <h1>BLAMMO BATTLE</h1>

            <div class="pm-players">
                <div>
                    <h3>Opponent</h3>
                    <p>${enemy?.hand_count ?? 3} cards in hand</p>
                </div>
                <div>
                    <h3>You</h3>
                    <p>${me?.hand?.length ?? 3} cards in hand</p>
                </div>
            </div>

            <h2>${isMyTurn ? "Your turn" : "Opponent's turn"}</h2>
            <p>Turn ${state.turn_number}</p>
            <p>Budget: ${state.budget ?? "Not rolled"}</p>
            <p>Remaining: ${state.remaining_budget ?? "Not rolled"}</p>

            <button id="pm-roll"
                ${!isMyTurn || state.budget !== null ? "disabled" : ""}>
                Roll Dice
            </button>

            <h2>Your hand</h2>

            <div class="pm-cards">
                ${(me?.hand ?? []).map(card => `
                    <div class="pm-card">
                        <strong>${esc(card.name)}</strong>
                        <span>Level ${card.level}</span>
                        <span>${esc(card.ability ?? "")}</span>
                        <button data-play="${esc(card.id)}"
                            ${!isMyTurn || state.budget === null ||
                            card.level > state.remaining_budget ? "disabled" : ""}>
                            Play Card
                        </button>
                    </div>
                `).join("")}
            </div>

            <button id="pm-leave">Leave Match</button>
        </div>
    `;

    $("pm-roll").onclick = rollDice;
    $("pm-leave").onclick = leaveRoom;

    root.querySelectorAll("[data-play]").forEach(button => {
        button.onclick = () => playCard(button.dataset.play);
    });
}

async function rollDice() {
    const { data, error } = await supabase.rpc(
        "practice_roll_dice",
        { p_room_id: room.id }
    );

    if (error) return alert(error.message);

    state = data;
    renderMatch();
}

async function playCard(cardId) {
    const { data, error } = await supabase.rpc(
        "practice_play_card",
        {
            p_room_id: room.id,
            p_card_id: cardId
        }
    );

    if (error) return alert(error.message);

    state = data;
    renderMatch();
}

init();
