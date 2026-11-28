
import { supabase } from "./supabase.js";

// ==========================================
// BLAMMO TCG - PRACTICE MODE
// 30 CARD DECKS / PRIVATE ROOMS
// ==========================================

let currentUser = null;
let practiceCards = [];
let currentRoomId = null;
let currentRoom = null;
let selectedDeck = {};
let selectedCategory = "All";
let searchTerm = "";
let pollTimer = null;
let lastRoomSignature = "";

const MAX_DECK_SIZE = 30;
const MAX_COPIES = 4;

// ==========================================
// HELPERS
// ==========================================

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function getDeckCount() {
  return Object.values(selectedDeck).reduce(
    (total, quantity) => total + quantity,
    0
  );
}

function getSelectedCardIds() {
  return Object.entries(selectedDeck).flatMap(
    ([id, quantity]) => Array(quantity).fill(id)
  );
}

function getCardById(id) {
  return practiceCards.find(card => String(card.id) === String(id));
}

function showError(message) {
  const element = document.getElementById("practice-error");

  if (element) {
    element.textContent = message;
    element.classList.remove("hidden");
  } else {
    alert(message);
  }
}

function clearError() {
  const element = document.getElementById("practice-error");

  if (element) {
    element.textContent = "";
    element.classList.add("hidden");
  }
}

async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    throw new Error("Please log in before entering Practice Mode.");
  }

  currentUser = data.user;
  return currentUser;
}

// ==========================================
// PRACTICE MODE STYLES
// ==========================================

function addPracticeStyles() {
  if (document.getElementById("practice-styles")) return;

  const style = document.createElement("style");
  style.id = "practice-styles";

  style.textContent = `
    #practice-launch {
      position: fixed;
      right: 24px;
      bottom: 24px;
      z-index: 9000;
      padding: 14px 22px;
      border: 1px solid rgba(112,145,255,.55);
      border-radius: 14px;
      color: white;
      background: linear-gradient(135deg,#2448b8,#743acb);
      font-weight: 900;
      letter-spacing: 1px;
      cursor: pointer;
      box-shadow: 0 8px 30px rgba(49,62,180,.35);
    }

    #practice-launch:hover {
      transform: translateY(-2px);
      filter: brightness(1.15);
    }

    #practice-overlay {
      position: fixed;
      inset: 0;
      z-index: 9500;
      display: none;
      overflow-y: auto;
      padding: 24px;
      background: rgba(5,8,19,.97);
      color: white;
    }

    #practice-overlay.open {
      display: block;
    }

    .practice-shell {
      width: min(1200px,100%);
      margin: 0 auto;
    }

    .practice-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      margin-bottom: 25px;
    }

    .practice-header h1 {
      margin: 0;
      font-size: clamp(24px,4vw,38px);
      font-weight: 1000;
      letter-spacing: 2px;
    }

    .practice-panel {
      padding: 22px;
      margin-bottom: 18px;
      border: 1px solid rgba(255,255,255,.1);
      border-radius: 18px;
      background: linear-gradient(145deg,#141b30,#0c1120);
    }

    .practice-panel h2 {
      margin-top: 0;
    }

    .practice-muted {
      color: #a5aec5;
      font-size: 13px;
    }

    .practice-button {
      border: 0;
      border-radius: 10px;
      padding: 12px 17px;
      background: #315be8;
      color: white;
      font-weight: 900;
      cursor: pointer;
    }

    .practice-button:hover {
      filter: brightness(1.15);
    }

    .practice-button:disabled {
      opacity: .4;
      cursor: not-allowed;
    }

    .practice-button.secondary {
      background: #29344d;
    }

    .practice-button.danger {
      background: #8d3045;
    }

    .practice-input {
      width: 100%;
      max-width: 360px;
      padding: 13px;
      border-radius: 9px;
      border: 1px solid #38445f;
      background: #090f1d;
      color: white;
      font-size: 16px;
      box-sizing: border-box;
    }

    .practice-actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      margin-top: 15px;
    }

    .practice-room-code {
      font-size: 34px;
      font-weight: 1000;
      letter-spacing: 8px;
      color: #8eb3ff;
      margin: 12px 0;
    }

    .practice-player-list {
      display: grid;
      grid-template-columns: repeat(auto-fit,minmax(210px,1fr));
      gap: 12px;
    }

    .practice-player {
      padding: 16px;
      border: 1px solid #35415c;
      border-radius: 12px;
      background: #10192b;
    }

    .practice-player strong {
      display: block;
      margin-bottom: 7px;
    }

    .practice-ready {
      color: #4be39a;
      font-weight: 900;
    }

    .practice-not-ready {
      color: #ffbf5b;
      font-weight: 900;
    }

    .practice-deck-progress {
      height: 9px;
      border-radius: 20px;
      background: #273149;
      overflow: hidden;
      margin: 12px 0;
    }

    .practice-deck-progress span {
      display: block;
      height: 100%;
      background: linear-gradient(90deg,#3979ff,#a34cff);
      transition: width .2s;
    }

    .practice-filters {
      display: flex;
      gap: 7px;
      flex-wrap: wrap;
      margin: 15px 0;
    }

    .practice-filter {
      border: 1px solid #35415c;
      background: #111a2c;
      color: #cbd4e9;
      padding: 8px 12px;
      border-radius: 20px;
      cursor: pointer;
    }

    .practice-filter.active {
      background: #315be8;
      border-color: #315be8;
      color: white;
    }

    .practice-card-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill,minmax(165px,1fr));
      gap: 12px;
      margin-top: 15px;
    }

    .practice-card {
      min-width: 0;
      border: 1px solid #35415c;
      border-radius: 13px;
      padding: 13px;
      background: #10192b;
    }

    .practice-card h3 {
      font-size: 15px;
      margin: 8px 0;
    }

    .practice-card p {
      font-size: 12px;
      color: #a5aec5;
      margin: 5px 0;
    }

    .practice-card button {
      width: 100%;
      margin-top: 9px;
    }

    .practice-card-count {
      color: #8eb3ff;
      font-weight: 900;
    }

    .practice-error {
      color: #ff8798;
      padding: 12px;
      border-radius: 9px;
      background: rgba(255,60,90,.1);
      margin: 12px 0;
    }

    .practice-hidden {
      display: none !important;
    }

    .practice-deck-list {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
      margin-top: 12px;
    }

    .practice-deck-chip {
      padding: 7px 10px;
      border: 1px solid #405278;
      background: #18243b;
      border-radius: 8px;
      font-size: 12px;
    }

    .practice-deck-chip button {
      border: 0;
      background: transparent;
      color: #ff8b9a;
      cursor: pointer;
      margin-left: 6px;
      font-weight: 900;
    }

    @media(max-width:600px) {
      #practice-overlay {
        padding: 12px;
      }

      .practice-panel {
        padding: 15px;
      }

      #practice-launch {
        right: 12px;
        bottom: 12px;
      }

      .practice-room-code {
        font-size: 27px;
        letter-spacing: 5px;
      }
    }
  `;

  document.head.appendChild(style);
}

// ==========================================
// CREATE PRACTICE INTERFACE
// ==========================================

function createPracticeInterface() {
  if (document.getElementById("practice-launch")) return;

  const launch = document.createElement("button");
  launch.id = "practice-launch";
  launch.textContent = "⚔ PRACTICE MODE";
  launch.addEventListener("click", openPractice);

  const overlay = document.createElement("div");
  overlay.id = "practice-overlay";

  overlay.innerHTML = `
    <div class="practice-shell">

      <div class="practice-header">
        <div>
          <div class="practice-muted">BLAMMO TCG</div>
          <h1>PRACTICE ARENA</h1>
        </div>

        <button class="practice-button danger" id="practice-close">
          CLOSE ✕
        </button>
      </div>

      <div id="practice-error" class="practice-error practice-hidden"></div>

      <section id="practice-home">
        <div class="practice-panel">
          <h2>CREATE A ROOM</h2>
          <p class="practice-muted">
            Start a private match and invite one other player.
          </p>
          <button class="practice-button" id="practice-create">
            CREATE ROOM
          </button>
        </div>

        <div class="practice-panel">
          <h2>JOIN A ROOM</h2>
          <p class="practice-muted">
            Enter the six-character code shared by your opponent.
          </p>
          <input
            id="practice-join-code"
            class="practice-input"
            maxlength="6"
            placeholder="ROOM CODE"
            autocomplete="off"
          >
          <div class="practice-actions">
            <button class="practice-button" id="practice-join">
              JOIN ROOM
            </button>
          </div>
        </div>
      </section>

      <section id="practice-room" class="practice-hidden">

        <div class="practice-panel">
          <div class="practice-muted">YOUR ROOM CODE</div>
          <div class="practice-room-code" id="practice-room-code"></div>
          <button class="practice-button secondary" id="practice-copy-code">
            COPY ROOM CODE
          </button>
          <p class="practice-muted" id="practice-room-status">
            Waiting for players...
          </p>
        </div>

        <div class="practice-panel">
          <h2>PLAYERS</h2>
          <div class="practice-player-list" id="practice-players"></div>
        </div>

        <div class="practice-panel" id="practice-deck-panel">
          <h2>BUILD YOUR DECK</h2>
          <p class="practice-muted">
            Choose exactly 30 cards. You can use every active card,
            even if you don't own it. Maximum four copies per card.
          </p>

          <h3 id="practice-deck-count">0 / 30 CARDS</h3>

          <div class="practice-deck-progress">
            <span id="practice-deck-progress" style="width:0%"></span>
          </div>

          <div id="practice-selected-deck" class="practice-deck-list"></div>

          <div class="practice-filters" id="practice-filters">
            <button class="practice-filter active" data-category="All">ALL</button>
            <button class="practice-filter" data-category="Boss">BOSSES</button>
            <button class="practice-filter" data-category="Bodyguard">BODYGUARDS</button>
            <button class="practice-filter" data-category="Tool">TOOLS</button>
          </div>

          <input
            id="practice-card-search"
            class="practice-input"
            placeholder="Search cards..."
          >

          <div id="practice-card-grid" class="practice-card-grid"></div>

          <div class="practice-actions">
            <button class="practice-button" id="practice-ready" disabled>
              SAVE DECK & READY UP
            </button>
            <button class="practice-button secondary" id="practice-unready">
              EDIT DECK
            </button>
          </div>
        </div>

        <div class="practice-panel">
          <h2>MATCH CONTROL</h2>
          <p class="practice-muted" id="practice-match-message">
            Both players must be ready before the host can start.
          </p>
          <button class="practice-button" id="practice-start" disabled>
            START PRACTICE MATCH
          </button>
          <div class="practice-actions">
            <button class="practice-button danger" id="practice-leave">
              LEAVE ROOM
            </button>
          </div>
        </div>

      </section>

      <section id="practice-started" class="practice-hidden">
        <div class="practice-panel">
          <h2>THE MATCH IS READY!</h2>
          <p>
            Both players have joined and confirmed their decks.
          </p>
          <p class="practice-muted">
            Your practice room has started. The next development stage
            is connecting the battle board and card abilities to this room.
          </p>
          <button class="practice-button danger" id="practice-leave-started">
            LEAVE MATCH
          </button>
        </div>
      </section>

    </div>
  `;

  document.body.appendChild(launch);
  document.body.appendChild(overlay);

  launch.addEventListener("click", openPractice);

  document.getElementById("practice-close")
    .addEventListener("click", closePractice);

  document.getElementById("practice-create")
    .addEventListener("click", createRoom);

  document.getElementById("practice-join")
    .addEventListener("click", joinRoom);

  document.getElementById("practice-copy-code")
    .addEventListener("click", copyRoomCode);

  document.getElementById("practice-ready")
    .addEventListener("click", saveDeckAndReady);

  document.getElementById("practice-unready")
    .addEventListener("click", editDeck);

  document.getElementById("practice-start")
    .addEventListener("click", startMatch);

  document.getElementById("practice-leave")
    .addEventListener("click", leaveRoom);

  document.getElementById("practice-leave-started")
    .addEventListener("click", leaveRoom);

  document.getElementById("practice-card-search")
    .addEventListener("input", event => {
      searchTerm = event.target.value.toLowerCase();
      renderPracticeCards();
    });

  document.getElementById("practice-filters")
    .addEventListener("click", event => {
      const button = event.target.closest("[data-category]");
      if (!button) return;

      selectedCategory = button.dataset.category;

      document.querySelectorAll(".practice-filter").forEach(item => {
        item.classList.toggle("active", item === button);
      });

      renderPracticeCards();
    });

  document.getElementById("practice-card-grid")
    .addEventListener("click", event => {
      const button = event.target.closest("[data-add-card]");
      if (!button) return;

      addCardToDeck(button.dataset.addCard);
    });

  document.getElementById("practice-selected-deck")
    .addEventListener("click", event => {
      const button = event.target.closest("[data-remove-card]");
      if (!button) return;

      removeCardFromDeck(button.dataset.removeCard);
    });

  document.getElementById("practice-join-code")
    .addEventListener("input", event => {
      event.target.value = event.target.value
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "");
    });
}

// ==========================================
// OPEN / CLOSE
// ==========================================

async function openPractice() {
  addPracticeStyles();
  createPracticeInterface();

  document.getElementById("practice-overlay").classList.add("open");
  clearError();

  try {
    await getCurrentUser();
    await loadPracticeCards();
  } catch (error) {
    showError(error.message);
  }
}

function closePractice() {
  document.getElementById("practice-overlay")?.classList.remove("open");
}

// ==========================================
// LOAD ALL ACTIVE CARDS
// ==========================================

async function loadPracticeCards() {
  const grid = document.getElementById("practice-card-grid");

  if (grid) {
    grid.innerHTML = "<p>Loading all cards...</p>";
  }

  const { data, error } = await supabase
    .from("cards")
    .select("id, name, category, rarity, power, boss_hp, card_code, is_active")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) {
    throw new Error("Could not load cards: " + error.message);
  }

  practiceCards = data || [];

  if (grid) renderPracticeCards();
}

// ==========================================
// ROOM CREATION
// ==========================================

async function createRoom() {
  clearError();

  try {
    await getCurrentUser();

    const { data, error } = await supabase.rpc(
      "practice_create_room"
    );

    if (error) throw error;

    currentRoomId = data.room_id;
    selectedDeck = {};

    await enterRoom();

  } catch (error) {
    showError(error.message || "Could not create room.");
  }
}

// ==========================================
// JOIN ROOM
// ==========================================

async function joinRoom() {
  clearError();

  const code = document.getElementById("practice-join-code")
    .value.trim().toUpperCase();

  if (code.length !== 6) {
    showError("Enter a valid six-character room code.");
    return;
  }

  try {
    await getCurrentUser();

    const { data, error } = await supabase.rpc(
      "practice_join_room",
      { p_code: code }
    );

    if (error) throw error;

    currentRoomId = data.room_id;
    selectedDeck = {};

    await enterRoom();

  } catch (error) {
    showError(error.message || "Could not join room.");
  }
}

// ==========================================
// ENTER ROOM
// ==========================================

async function enterRoom() {
  document.getElementById("practice-home")
    .classList.add("practice-hidden");

  document.getElementById("practice-room")
    .classList.remove("practice-hidden");

  document.getElementById("practice-started")
    .classList.add("practice-hidden");

  await refreshRoom();

  if (pollTimer) clearInterval(pollTimer);

  pollTimer = setInterval(refreshRoom, 2500);
}

// ==========================================
// REFRESH ROOM
// ==========================================

async function refreshRoom() {
  if (!currentRoomId) return;

  const { data, error } = await supabase.rpc(
    "practice_get_room",
    { p_room_id: currentRoomId }
  );

  if (error) {
    console.error("Practice room refresh:", error.message);
    return;
  }

  currentRoom = data;

  const signature = JSON.stringify(data);

  if (signature !== lastRoomSignature) {
    lastRoomSignature = signature;
    renderRoomStatus();
  }

  if (data.status === "active") {
    document.getElementById("practice-room")
      .classList.add("practice-hidden");

    document.getElementById("practice-started")
      .classList.remove("practice-hidden");
  }
}

// ==========================================
// ROOM DISPLAY
// ==========================================

function renderRoomStatus() {
  if (!currentRoom) return;

  document.getElementById("practice-room-code").textContent =
    currentRoom.code;

  const players = currentRoom.players || [];
  const host = currentRoom.host_id === currentUser.id;

  document.getElementById("practice-room-status").textContent =
    players.length < 2
      ? "Waiting for your opponent to join..."
      : "Both players are in the room.";

  document.getElementById("practice-players").innerHTML =
    players.map(player => `
      <div class="practice-player">
        <strong>
          ${escapeHTML(player.username)}
          ${player.player_id === currentRoom.host_id ? " · HOST" : ""}
        </strong>
        <div class="${player.ready ? "practice-ready" : "practice-not-ready"}">
          ${player.ready ? "✓ READY" : "● NOT READY"}
        </div>
        <div class="practice-muted">
          DECK: ${Number(player.deck_count || 0)} / 30
        </div>
      </div>
    `).join("");

  const ownPlayer = players.find(
    player => player.player_id === currentUser.id
  );

  const bothReady =
    players.length === 2 &&
    players.every(player => player.ready && Number(player.deck_count) === 30);

  const startButton = document.getElementById("practice-start");

  startButton.disabled = !host || !bothReady;

  startButton.textContent = host
    ? (bothReady ? "START PRACTICE MATCH" : "WAITING FOR BOTH PLAYERS")
    : "WAITING FOR HOST";

  if (ownPlayer?.ready) {
    document.getElementById("practice-match-message").textContent =
      "Your deck is saved. You are ready!";
  } else {
    document.getElementById("practice-match-message").textContent =
      "Build and save your deck, then ready up.";
  }

  const readyButton = document.getElementById("practice-ready");

  if (ownPlayer?.ready) {
    readyButton.disabled = true;
    readyButton.textContent = "✓ YOU ARE READY";
  } else {
    readyButton.disabled = getDeckCount() !== MAX_DECK_SIZE;
    readyButton.textContent = "SAVE DECK & READY UP";
  }

  document.getElementById("practice-deck-panel")
    .classList.toggle("practice-hidden", Boolean(ownPlayer?.ready));
}

// ==========================================
// DECK BUILDER
// ==========================================

function addCardToDeck(id) {
  const currentCount = getDeckCount();
  const copies = selectedDeck[id] || 0;

  if (currentCount >= MAX_DECK_SIZE) {
    showError("Your deck already has 30 cards.");
    return;
  }

  if (copies >= MAX_COPIES) {
    showError("You can only have four copies of each card.");
    return;
  }

  clearError();

  selectedDeck[id] = copies + 1;

  renderDeckBuilder();
}

function removeCardFromDeck(id) {
  if (!selectedDeck[id]) return;

  selectedDeck[id]--;

  if (selectedDeck[id] <= 0) {
    delete selectedDeck[id];
  }

  renderDeckBuilder();
}

function renderDeckBuilder() {
  const count = getDeckCount();

  document.getElementById("practice-deck-count").textContent =
    `${count} / ${MAX_DECK_SIZE} CARDS`;

  document.getElementById("practice-deck-progress").style.width =
    `${(count / MAX_DECK_SIZE) * 100}%`;

  document.getElementById("practice-ready").disabled =
    count !== MAX_DECK_SIZE;

  const chips = Object.entries(selectedDeck);

  document.getElementById("practice-selected-deck").innerHTML =
    chips.length
      ? chips.map(([id, quantity]) => {
          const card = getCardById(id);

          if (!card) return "";

          return `
            <span class="practice-deck-chip">
              ${escapeHTML(card.name)} ×${quantity}
              <button data-remove-card="${escapeHTML(id)}" aria-label="Remove card">−</button>
            </span>
          `;
        }).join("")
      : '<span class="practice-muted">Your deck is empty.</span>';

  renderPracticeCards();
}

function renderPracticeCards() {
  const grid = document.getElementById("practice-card-grid");

  if (!grid) return;

  const filtered = practiceCards.filter(card => {
    const categoryMatch =
      selectedCategory === "All" ||
      card.category === selectedCategory;

    const searchMatch =
      String(card.name).toLowerCase().includes(searchTerm) ||
      String(card.card_code || "").toLowerCase().includes(searchTerm);

    return categoryMatch && searchMatch;
  });

  if (!filtered.length) {
    grid.innerHTML = "<p>No cards found.</p>";
    return;
  }

  grid.innerHTML = filtered.map(card => {
    const copies = selectedDeck[String(card.id)] || 0;
    const full = getDeckCount() >= MAX_DECK_SIZE;
    const maxed = copies >= MAX_COPIES;

    return `
      <article class="practice-card">
        <div class="practice-muted">
          ${escapeHTML(card.category)}
        </div>

        <h3>${escapeHTML(card.name)}</h3>

        <p>RARITY: ${escapeHTML(card.rarity || "Common")}</p>

        <p>
          ${card.category === "Boss"
            ? `${escapeHTML(card.boss_hp ?? 6)} HP`
            : card.category === "Tool"
              ? "TOOL"
              : `${escapeHTML(card.power ?? 0)} POWER`}
        </p>

        <p class="practice-card-count">
          IN DECK: ${copies} / 4
        </p>

        <button
          class="practice-button"
          data-add-card="${escapeHTML(card.id)}"
          ${full || maxed ? "disabled" : ""}
        >
          ${maxed ? "MAX COPIES" : full ? "DECK FULL" : "+ ADD CARD"}
        </button>
      </article>
    `;
  }).join("");
}

// ==========================================
// SAVE DECK AND READY
// ==========================================

async function saveDeckAndReady() {
  clearError();

  const ids = getSelectedCardIds();

  if (ids.length !== MAX_DECK_SIZE) {
    showError("Your deck must contain exactly 30 cards.");
    return;
  }

  try {
    const { error: saveError } = await supabase.rpc(
      "practice_save_deck",
      {
        p_room_id: currentRoomId,
        p_card_ids: ids
      }
    );

    if (saveError) throw saveError;

    const { error: readyError } = await supabase.rpc(
      "practice_set_ready",
      {
        p_room_id: currentRoomId,
        p_ready: true
      }
    );

    if (readyError) throw readyError;

    await refreshRoom();

  } catch (error) {
    showError(error.message || "Could not save your deck.");
  }
}

// ==========================================
// EDIT DECK
// ==========================================

async function editDeck() {
  clearError();

  try {
    const { error } = await supabase.rpc(
      "practice_set_ready",
      {
        p_room_id: currentRoomId,
        p_ready: false
      }
    );

    if (error) throw error;

    document.getElementById("practice-deck-panel")
      .classList.remove("practice-hidden");

    await refreshRoom();

  } catch (error) {
    showError(error.message);
  }
}

// ==========================================
// START MATCH
// ==========================================

async function startMatch() {
  clearError();

  try {
    const { error } = await supabase.rpc(
      "practice_start_room",
      { p_room_id: currentRoomId }
    );

    if (error) throw error;

    await refreshRoom();

  } catch (error) {
    showError(error.message || "Could not start the match.");
  }
}

// ==========================================
// COPY ROOM CODE
// ==========================================

async function copyRoomCode() {
  if (!currentRoom?.code) return;

  try {
    await navigator.clipboard.writeText(currentRoom.code);

    const button = document.getElementById("practice-copy-code");
    button.textContent = "COPIED!";

    setTimeout(() => {
      button.textContent = "COPY ROOM CODE";
    }, 1500);

  } catch {
    showError("Could not copy the room code. Select and copy it manually.");
  }
}

// ==========================================
// LEAVE ROOM
// ==========================================

async function leaveRoom() {
  if (!currentRoomId) return;

  clearError();

  try {
    const { error } = await supabase.rpc(
      "practice_leave_room",
      { p_room_id: currentRoomId }
    );

    if (error) throw error;

    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }

    currentRoomId = null;
    currentRoom = null;
    selectedDeck = {};
    lastRoomSignature = "";

    document.getElementById("practice-room")
      .classList.add("practice-hidden");

    document.getElementById("practice-started")
      .classList.add("practice-hidden");

    document.getElementById("practice-home")
      .classList.remove("practice-hidden");

    document.getElementById("practice-join-code").value = "";

  } catch (error) {
    showError(error.message || "Could not leave room.");
  }
}

// ==========================================
// INITIALISE
// ==========================================

function initialisePracticeMode() {
  addPracticeStyles();
  createPracticeInterface();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialisePracticeMode);
} else {
  initialisePracticeMode();
}
