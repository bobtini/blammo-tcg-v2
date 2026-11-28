
import { supabase } from "./supabase.js";

// ==========================================
// BLAMMO TCG - PRACTICE MODE
// ==========================================

const DECK_SIZE = 30;
const MAX_COPIES = 4;
const REFRESH_INTERVAL = 2500;

let currentUser = null;
let currentRoomId = null;
let currentRoomCode = null;
let selectedDeck = {};
let practiceCards = [];
let roomRefreshInterval = null;
let practiceInitialised = false;

// ==========================================
// HELPERS
// ==========================================

function getElement(id) {
  return document.getElementById(id);
}

function showError(message) {
  const errorBox = getElement("practice-error");

  if (errorBox) {
    errorBox.textContent = message;
    errorBox.style.display = "block";
  }

  console.error("PRACTICE ERROR:", message);
}

function clearError() {
  const errorBox = getElement("practice-error");

  if (errorBox) {
    errorBox.textContent = "";
    errorBox.style.display = "none";
  }
}

function showMessage(message) {
  const messageBox = getElement("practice-message");

  if (messageBox) {
    messageBox.textContent = message;
    messageBox.style.display = "block";
  }
}

function hideMessage() {
  const messageBox = getElement("practice-message");

  if (messageBox) {
    messageBox.style.display = "none";
  }
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => {
    const replacements = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };

    return replacements[character];
  });
}

function getDeckCount() {
  return Object.values(selectedDeck).reduce(
    (total, count) => total + count,
    0
  );
}

function getCardCount(cardId) {
  return selectedDeck[cardId] || 0;
}

function stopRoomRefresh() {
  if (roomRefreshInterval) {
    clearInterval(roomRefreshInterval);
    roomRefreshInterval = null;
  }
}

// ==========================================
// LOGIN
// ==========================================

async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser();

  if (error) {
    throw error;
  }

  if (!data.user) {
    throw new Error("Please log in before using Practice Mode.");
  }

  currentUser = data.user;
  return currentUser;
}

// ==========================================
// STYLES
// ==========================================

function addPracticeStyles() {
  if (getElement("practice-styles")) return;

  const style = document.createElement("style");
  style.id = "practice-styles";

  style.textContent = `
    #practice-launch {
      position: fixed;
      right: 24px;
      bottom: 24px;
      z-index: 9998;
      padding: 15px 24px;
      border: 1px solid #65e8ff;
      border-radius: 12px;
      background: linear-gradient(135deg,#102d52,#075d82);
      color: white;
      font-weight: 900;
      letter-spacing: 1px;
      cursor: pointer;
      box-shadow: 0 0 22px #00cfff55;
    }

    #practice-launch:hover {
      transform: translateY(-2px);
      box-shadow: 0 0 28px #00cfff99;
    }

    #practice-overlay {
      display: none;
      position: fixed;
      inset: 0;
      z-index: 9999;
      background: rgba(3,7,18,.96);
      color: white;
      overflow-y: auto;
      padding: 24px;
      box-sizing: border-box;
      font-family: Arial, sans-serif;
    }

    #practice-panel {
      max-width: 1100px;
      margin: 20px auto;
      padding: 25px;
      border: 1px solid #245b7d;
      border-radius: 18px;
      background: #0c1729;
      box-shadow: 0 0 35px #00aaff22;
    }

    .practice-heading {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 15px;
      flex-wrap: wrap;
      margin-bottom: 20px;
    }

    .practice-heading h2 {
      margin: 0;
      color: #69eaff;
      font-size: 28px;
      letter-spacing: 2px;
    }

    .practice-button {
      border: 1px solid #3985a8;
      border-radius: 9px;
      padding: 11px 16px;
      background: #123653;
      color: white;
      font-weight: 800;
      cursor: pointer;
    }

    .practice-button:hover {
      background: #19547a;
    }

    .practice-button:disabled {
      opacity: .5;
      cursor: not-allowed;
    }

    .practice-primary {
      background: linear-gradient(135deg,#087ca8,#00a9c8);
      border-color: #54eaff;
    }

    .practice-danger {
      background: #54202c;
      border-color: #a53d52;
    }

    .practice-section {
      margin-top: 20px;
      padding: 20px;
      border: 1px solid #24445e;
      border-radius: 13px;
      background: #101f34;
    }

    .practice-section h3 {
      margin-top: 0;
      color: #74eaff;
    }

    .practice-input {
      width: 100%;
      max-width: 350px;
      box-sizing: border-box;
      padding: 13px;
      border-radius: 8px;
      border: 1px solid #36708e;
      background: #071323;
      color: white;
      font-size: 16px;
      margin: 7px 0;
    }

    .practice-error {
      display: none;
      padding: 12px;
      margin: 12px 0;
      border: 1px solid #e34b65;
      border-radius: 8px;
      background: #401b29;
      color: #ffb9c5;
      overflow-wrap: anywhere;
    }

    .practice-message {
      display: none;
      padding: 12px;
      margin: 12px 0;
      border: 1px solid #31b6a0;
      border-radius: 8px;
      background: #123c3b;
      color: #a9fff0;
    }

    .practice-room-code {
      display: inline-block;
      padding: 12px 20px;
      margin: 8px 0;
      border: 1px dashed #6beaff;
      border-radius: 10px;
      background: #071323;
      color: #78edff;
      font-size: 27px;
      font-weight: 900;
      letter-spacing: 7px;
    }

    .practice-player-list {
      display: grid;
      grid-template-columns: repeat(auto-fit,minmax(180px,1fr));
      gap: 12px;
    }

    .practice-player {
      padding: 14px;
      border: 1px solid #31516d;
      border-radius: 10px;
      background: #0b1a2c;
    }

    .practice-card-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill,minmax(155px,1fr));
      gap: 12px;
      margin-top: 15px;
    }

    .practice-card {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      min-height: 165px;
      padding: 13px;
      border: 1px solid #38617c;
      border-radius: 11px;
      background: linear-gradient(145deg,#172e49,#0a1729);
      box-sizing: border-box;
    }

    .practice-card h4 {
      margin: 0 0 8px;
      color: #fff;
    }

    .practice-card p {
      margin: 5px 0;
      color: #a9bfd3;
      font-size: 13px;
    }

    .practice-card-controls {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 7px;
      margin-top: 12px;
    }

    .practice-card-controls button {
      width: 35px;
      height: 32px;
      border: 1px solid #4a9bc0;
      border-radius: 7px;
      background: #123d5c;
      color: white;
      font-size: 18px;
      cursor: pointer;
    }

    .practice-card-controls button:disabled {
      opacity: .35;
      cursor: not-allowed;
    }

    .practice-card-controls span {
      font-weight: 900;
      color: #72eaff;
    }

    .practice-toolbar {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      align-items: center;
    }

    .practice-status {
      color: #9eb8ce;
      line-height: 1.6;
    }

    .practice-deck-count {
      color: #6deaff;
      font-size: 20px;
      font-weight: 900;
    }

    .practice-close {
      font-size: 22px;
      padding: 7px 13px;
    }

    @media(max-width:600px) {
      #practice-overlay {
        padding: 8px;
      }

      #practice-panel {
        padding: 14px;
        margin: 5px auto;
      }

      #practice-launch {
        right: 12px;
        bottom: 12px;
      }
    }
  `;

  document.head.appendChild(style);
}

// ==========================================
// INTERFACE
// ==========================================

function createPracticeInterface() {
  if (getElement("practice-overlay")) return;

  const launch = document.createElement("button");
  launch.id = "practice-launch";
  launch.textContent = "⚔ PRACTICE MODE";

  const overlay = document.createElement("div");
  overlay.id = "practice-overlay";

  overlay.innerHTML = `
    <div id="practice-panel">

      <div class="practice-heading">
        <h2>BLAMMO PRACTICE</h2>
        <button id="practice-close" class="practice-button practice-close">
          ✕
        </button>
      </div>

      <div id="practice-error" class="practice-error"></div>
      <div id="practice-message" class="practice-message"></div>

      <div id="practice-home">

        <div class="practice-section">
          <h3>CREATE A PRIVATE ROOM</h3>
          <p class="practice-status">
            Create a room and invite another player using your room code.
          </p>
          <button id="practice-create" class="practice-button practice-primary">
            CREATE ROOM
          </button>
        </div>

        <div class="practice-section">
          <h3>JOIN A ROOM</h3>
          <p class="practice-status">
            Enter the six-character room code from your opponent.
          </p>
          <input
            id="practice-code-input"
            class="practice-input"
            maxlength="6"
            placeholder="ENTER ROOM CODE"
          />
          <br>
          <button id="practice-join" class="practice-button">
            JOIN ROOM
          </button>
        </div>

      </div>

      <div id="practice-room" style="display:none;">

        <div class="practice-section">
          <h3>YOUR ROOM</h3>
          <p class="practice-status">Share this code with your opponent:</p>
          <div id="practice-room-code" class="practice-room-code"></div>
          <br>
          <button id="practice-copy-code" class="practice-button">
            COPY CODE
          </button>
        </div>

        <div class="practice-section">
          <h3>PLAYERS</h3>
          <div id="practice-players" class="practice-player-list"></div>
          <p id="practice-room-status" class="practice-status">
            Waiting for players...
          </p>
        </div>

        <div class="practice-section">
          <h3>BUILD YOUR DECK</h3>
          <p class="practice-status">
            Build a deck of 30 cards. You can use any active card.
            Maximum four copies of each card.
          </p>

          <div class="practice-toolbar">
            <span id="practice-deck-count" class="practice-deck-count">
              0 / 30
            </span>
            <input
              id="practice-search"
              class="practice-input"
              placeholder="Search cards..."
            />
            <select id="practice-category" class="practice-input">
              <option value="All">All Cards</option>
              <option value="Boss">Bosses</option>
              <option value="Bodyguard">Bodyguards</option>
              <option value="Tool">Tools</option>
            </select>
          </div>

          <div id="practice-card-grid" class="practice-card-grid">
            Loading cards...
          </div>

          <div style="margin-top:20px;">
            <button id="practice-save-deck" class="practice-button practice-primary">
              SAVE DECK
            </button>
            <button id="practice-ready" class="practice-button">
              READY UP
            </button>
          </div>

          <p id="practice-deck-status" class="practice-status">
            Your deck has not been saved yet.
          </p>
        </div>

        <div class="practice-section" id="practice-host-controls" style="display:none;">
          <h3>HOST CONTROLS</h3>
          <p class="practice-status">
            Both players must be ready before the host can start.
          </p>
          <button id="practice-start" class="practice-button practice-primary">
            START PRACTICE MATCH
          </button>
        </div>

        <div class="practice-section">
          <button id="practice-leave" class="practice-button practice-danger">
            LEAVE ROOM
          </button>
        </div>

      </div>

    </div>
  `;

  document.body.appendChild(launch);
  document.body.appendChild(overlay);

  launch.addEventListener("click", openPractice);

  getElement("practice-close").addEventListener("click", closePractice);
  getElement("practice-create").addEventListener("click", createRoom);
  getElement("practice-join").addEventListener("click", joinRoom);
  getElement("practice-copy-code").addEventListener("click", copyRoomCode);
  getElement("practice-save-deck").addEventListener("click", saveDeck);
  getElement("practice-ready").addEventListener("click", toggleReady);
  getElement("practice-start").addEventListener("click", startMatch);
  getElement("practice-leave").addEventListener("click", leaveRoom);

  getElement("practice-search").addEventListener("input", renderCards);
  getElement("practice-category").addEventListener("change", renderCards);

  getElement("practice-card-grid").addEventListener("click", event => {
    const button = event.target.closest("[data-card-action]");

    if (!button) return;

    const cardId = button.dataset.cardId;
    const action = button.dataset.cardAction;

    if (action === "add") {
      addCard(cardId);
    } else if (action === "remove") {
      removeCard(cardId);
    }
  });
}

// ==========================================
// OPEN / CLOSE
// ==========================================

async function openPractice() {
  getElement("practice-overlay").style.display = "block";
  clearError();
  hideMessage();

  try {
    await getCurrentUser();
    await loadPracticeCards();
  } catch (error) {
    showError(error.message || "Could not open Practice Mode.");
  }
}

function closePractice() {
  getElement("practice-overlay").style.display = "none";
}

// ==========================================
// LOAD CARDS
// ==========================================

async function loadPracticeCards() {
  const grid = getElement("practice-card-grid");

  grid.innerHTML = "Loading cards...";

  const { data, error } = await supabase
    .from("cards")
    .select("id, name, category, rarity, power, boss_hp, card_code, is_active")
    .eq("is_active", true)
    .order("name", { ascending: true });

  if (error) {
    console.error("PRACTICE CARD LOAD ERROR:", error);
    throw error;
  }

  practiceCards = data || [];

  renderCards();
}

function renderCards() {
  const grid = getElement("practice-card-grid");

  if (!grid) return;

  const search = (
    getElement("practice-search")?.value || ""
  ).toLowerCase();

  const category = getElement("practice-category")?.value || "All";

  const filteredCards = practiceCards.filter(card => {
    const matchesSearch =
      card.name.toLowerCase().includes(search) ||
      (card.card_code || "").toLowerCase().includes(search);

    const matchesCategory =
      category === "All" || card.category === category;

    return matchesSearch && matchesCategory;
  });

  if (!filteredCards.length) {
    grid.innerHTML = "<p>No cards found.</p>";
    return;
  }

  grid.innerHTML = filteredCards.map(card => {
    const count = getCardCount(card.id);

    let stats = "";

    if (card.category === "Boss") {
      stats = `HP: ${card.boss_hp ?? "—"}`;
    } else if (card.power !== null && card.power !== undefined) {
      stats = `Power: ${card.power}`;
    }

    return `
      <div class="practice-card">
        <div>
          <h4>${escapeHTML(card.name)}</h4>
          <p>${escapeHTML(card.category || "Card")}</p>
          <p>${escapeHTML(card.rarity || "Common")}</p>
          <p>${escapeHTML(stats)}</p>
          <p>${escapeHTML(card.card_code || "")}</p>
        </div>

        <div class="practice-card-controls">
          <button
            data-card-action="remove"
            data-card-id="${escapeHTML(card.id)}"
            ${count <= 0 ? "disabled" : ""}
          >−</button>

          <span>${count} / ${MAX_COPIES}</span>

          <button
            data-card-action="add"
            data-card-id="${escapeHTML(card.id)}"
            ${count >= MAX_COPIES || getDeckCount() >= DECK_SIZE ? "disabled" : ""}
          >+</button>
        </div>
      </div>
    `;
  }).join("");

  updateDeckCount();
}

function updateDeckCount() {
  const count = getDeckCount();

  const counter = getElement("practice-deck-count");

  if (counter) {
    counter.textContent = `${count} / ${DECK_SIZE}`;
  }
}

// ==========================================
// DECK BUILDER
// ==========================================

function addCard(cardId) {
  const card = practiceCards.find(
    item => String(item.id) === String(cardId)
  );

  if (!card) return;

  if (getDeckCount() >= DECK_SIZE) {
    showError("Your deck already has 30 cards.");
    return;
  }

  if (getCardCount(cardId) >= MAX_COPIES) {
    showError("You can only have four copies of each card.");
    return;
  }

  clearError();

  selectedDeck[cardId] = getCardCount(cardId) + 1;

  renderCards();
}

function removeCard(cardId) {
  const count = getCardCount(cardId);

  if (count <= 0) return;

  clearError();

  if (count === 1) {
    delete selectedDeck[cardId];
  } else {
    selectedDeck[cardId] = count - 1;
  }

  renderCards();
}

function getDeckArray() {
  const deck = [];

  for (const [cardId, count] of Object.entries(selectedDeck)) {
    for (let i = 0; i < count; i++) {
      deck.push(cardId);
    }
  }

  return deck;
}

async function saveDeck() {
  clearError();

  try {
    if (!currentRoomId) {
      throw new Error("You are not in a room.");
    }

    const deck = getDeckArray();

    if (deck.length !== DECK_SIZE) {
      throw new Error(`Your deck needs exactly ${DECK_SIZE} cards. You currently have ${deck.length}.`);
    }

    const button = getElement("practice-save-deck");
    button.disabled = true;
    button.textContent = "SAVING...";

    const { error } = await supabase.rpc(
      "practice_save_deck",
      {
        p_room_id: currentRoomId,
        p_card_ids: deck
      }
    );

    if (error) throw error;

    showMessage("Deck saved successfully!");
    getElement("practice-deck-status").textContent =
      "Your 30-card deck has been saved.";

    await refreshRoom();

  } catch (error) {
    showError(error.message || "Could not save your deck.");
  } finally {
    const button = getElement("practice-save-deck");

    if (button) {
      button.disabled = false;
      button.textContent = "SAVE DECK";
    }
  }
}

// ==========================================
// CREATE ROOM
// ==========================================

async function createRoom() {
  console.log("PRACTICE: Create Room button clicked");
  clearError();

  const button = getElement("practice-create");

  button.disabled = true;
  button.textContent = "CREATING ROOM...";

  try {
    console.log("PRACTICE: Checking login...");

    await getCurrentUser();

    console.log("PRACTICE: Calling Supabase...");

    const { data, error } = await supabase.rpc(
      "practice_create_room"
    );

    if (error) {
      console.error("SUPABASE CREATE ROOM ERROR:", error);
      throw error;
    }

    console.log("PRACTICE: Room created:", data);

    if (!data || !data.room_id) {
      throw new Error("Supabase did not return a room ID.");
    }

    currentRoomId = data.room_id;
    currentRoomCode = data.room_code || null;
    selectedDeck = {};

    await enterRoom();

  } catch (error) {
    console.error("PRACTICE ROOM ERROR:", error);

    showError(error.message || "Could not create room.");

    alert(
      "Practice Mode error: " +
      (error.message || String(error))
    );

  } finally {
    button.disabled = false;
    button.textContent = "CREATE ROOM";
  }
}

// ==========================================
// JOIN ROOM
// ==========================================

async function joinRoom() {
  clearError();

  const button = getElement("practice-join");
  const code = getElement("practice-code-input").value.trim().toUpperCase();

  if (!code || code.length !== 6) {
    showError("Enter a valid six-character room code.");
    return;
  }

  button.disabled = true;
  button.textContent = "JOINING...";

  try {
    await getCurrentUser();

    const { data, error } = await supabase.rpc(
      "practice_join_room",
      {
        p_code: code
      }
    );

    if (error) throw error;

    if (!data || !data.room_id) {
      throw new Error("Could not find that room.");
    }

    currentRoomId = data.room_id;
    currentRoomCode = code;
    selectedDeck = {};

    await enterRoom();

  } catch (error) {
    showError(error.message || "Could not join room.");
  } finally {
    button.disabled = false;
    button.textContent = "JOIN ROOM";
  }
}

// ==========================================
// ENTER ROOM
// ==========================================

async function enterRoom() {
  getElement("practice-home").style.display = "none";
  getElement("practice-room").style.display = "block";

  getElement("practice-room-code").textContent =
    currentRoomCode || "LOADING";

  await refreshRoom();

  stopRoomRefresh();

  roomRefreshInterval = setInterval(() => {
    refreshRoom().catch(error => {
      console.error("ROOM REFRESH ERROR:", error);
      showError(error.message || "Could not refresh room.");
    });
  }, REFRESH_INTERVAL);
}

// ==========================================
// ROOM STATUS
// ==========================================

async function refreshRoom() {
  if (!currentRoomId) return;

  const { data, error } = await supabase.rpc(
    "practice_get_room",
    {
      p_room_id: currentRoomId
    }
  );

  if (error) throw error;

  if (!data) {
    throw new Error("Room information could not be loaded.");
  }

  if (data.room_code) {
    currentRoomCode = data.room_code;
    getElement("practice-room-code").textContent = data.room_code;
  }

  const players = data.players || [];

  renderPlayers(players);

  const status = getElement("practice-room-status");

  if (data.status === "active") {
    status.textContent = "Practice match started!";
  } else if (players.length < 2) {
    status.textContent = "Waiting for another player to join...";
  } else {
    status.textContent = "Both players are in the room. Build your decks and ready up.";
  }

  const hostControls = getElement("practice-host-controls");

  const isHost = data.host_id === currentUser.id;

  hostControls.style.display = isHost ? "block" : "none";

  const myPlayer = players.find(
    player => player.player_id === currentUser.id
  );

  if (myPlayer) {
    getElement("practice-ready").textContent =
      myPlayer.ready ? "CANCEL READY" : "READY UP";

    if (myPlayer.deck && myPlayer.deck.length === DECK_SIZE) {
      getElement("practice-deck-status").textContent =
        "Your saved deck is ready.";
    }
  }

  const bothReady =
    players.length === 2 &&
    players.every(player =>
      player.ready && player.deck && player.deck.length === DECK_SIZE
    );

  const startButton = getElement("practice-start");

  startButton.disabled = !isHost || !bothReady || data.status === "active";

  if (data.status === "active") {
    startButton.textContent = "MATCH STARTED";
  } else if (!bothReady) {
    startButton.textContent = "WAITING FOR BOTH PLAYERS";
  } else {
    startButton.textContent = "START PRACTICE MATCH";
  }
}

function renderPlayers(players) {
  const container = getElement("practice-players");

  container.innerHTML = "";

  players.forEach(player => {
    const isMe = player.player_id === currentUser.id;

    const deckCount = Array.isArray(player.deck)
      ? player.deck.length
      : 0;

    const div = document.createElement("div");
    div.className = "practice-player";

    div.innerHTML = `
      <strong>${isMe ? "YOU" : "OPPONENT"}</strong>
      <p>${player.ready ? "🟢 READY" : "🟡 NOT READY"}</p>
      <p>${deckCount} / ${DECK_SIZE} cards saved</p>
    `;

    container.appendChild(div);
  });
}

// ==========================================
// READY SYSTEM
// ==========================================

async function toggleReady() {
  clearError();

  try {
    if (!currentRoomId) {
      throw new Error("You are not in a room.");
    }

    if (getDeckCount() !== DECK_SIZE) {
      throw new Error("Build and save your complete 30-card deck first.");
    }

    const button = getElement("practice-ready");
    button.disabled = true;

    const { data, error } = await supabase.rpc(
      "practice_set_ready",
      {
        p_room_id: currentRoomId,
        p_ready: true
      }
    );

    if (error) throw error;

    showMessage("You are ready!");

    await refreshRoom();

  } catch (error) {
    showError(error.message || "Could not update ready status.");
  } finally {
    const button = getElement("practice-ready");

    if (button) {
      button.disabled = false;
    }
  }
}

// ==========================================
// START MATCH
// ==========================================

async function startMatch() {
  clearError();

  const button = getElement("practice-start");

  button.disabled = true;
  button.textContent = "STARTING...";

  try {
    if (!currentRoomId) {
      throw new Error("You are not in a room.");
    }

    const { data, error } = await supabase.rpc(
      "practice_start_room",
      {
        p_room_id: currentRoomId
      }
    );

    if (error) throw error;

    showMessage("Practice match started!");

    await refreshRoom();

    // The room is now marked active.
    // The actual battlefield and turn engine
    // must be connected in the next development stage.

  } catch (error) {
    showError(error.message || "Could not start the match.");
  } finally {
    button.disabled = false;
  }
}

// ==========================================
// COPY ROOM CODE
// ==========================================

async function copyRoomCode() {
  if (!currentRoomCode) return;

  try {
    await navigator.clipboard.writeText(currentRoomCode);
    showMessage("Room code copied!");
  } catch (error) {
    showError("Could not copy the room code. Select and copy it manually.");
  }
}

// ==========================================
// LEAVE ROOM
// ==========================================

async function leaveRoom() {
  clearError();

  if (!currentRoomId) {
    resetPracticeScreen();
    return;
  }

  const button = getElement("practice-leave");
  button.disabled = true;

  try {
    const { error } = await supabase.rpc(
      "practice_leave_room",
      {
        p_room_id: currentRoomId
      }
    );

    if (error) throw error;

    stopRoomRefresh();
    resetPracticeScreen();

  } catch (error) {
    showError(error.message || "Could not leave room.");
  } finally {
    button.disabled = false;
  }
}

function resetPracticeScreen() {
  stopRoomRefresh();

  currentRoomId = null;
  currentRoomCode = null;
  selectedDeck = {};

  getElement("practice-room").style.display = "none";
  getElement("practice-home").style.display = "block";

  getElement("practice-code-input").value = "";
  getElement("practice-room-code").textContent = "";

  getElement("practice-card-grid").innerHTML = "";
  getElement("practice-deck-count").textContent = "0 / 30";

  getElement("practice-deck-status").textContent =
    "Your deck has not been saved yet.";

  clearError();
  hideMessage();
}

// ==========================================
// INITIALISE
// ==========================================

function initialisePracticeMode() {
  if (practiceInitialised) return;

  practiceInitialised = true;

  addPracticeStyles();
  createPracticeInterface();

  console.log("BLAMMO PRACTICE MODE INITIALISED");
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initialisePracticeMode
  );
} else {
  initialisePracticeMode();
}
