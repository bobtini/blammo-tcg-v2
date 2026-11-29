
import { supabase } from "./supabase.js";

// ==========================================
// ELEMENTS
// ==========================================

const authScreen = document.getElementById("auth-screen");
const dashboard = document.getElementById("dashboard");
import { supabase } from "./supabase.js";

// ==========================================
// ELEMENTS
// ==========================================

const authScreen = document.getElementById("auth-screen");
const dashboard = document.getElementById("dashboard");

const authForm = document.getElementById("auth-form");
const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const authSubmit = document.getElementById("auth-submit");
const authMessage = document.getElementById("auth-message");

const loginTab = document.getElementById("login-tab");
const signupTab = document.getElementById("signup-tab");

const cardGrid = document.getElementById("card-grid");
const collectionGrid = document.getElementById("collection-grid");
const cardSearch = document.getElementById("card-search");

const cardModal = document.getElementById("card-modal");
const modalContent = document.getElementById("modal-card-content");

const openPackButton = document.getElementById("open-pack-button");

let currentMode = "login";
let currentUserId = null;
let allCards = [];
let ownedCards = [];
let activeFilter = "All";

let playerCoins = 0;
let openingPack = false;

// ==========================================
// GENERAL HELPERS
// ==========================================

function wait(milliseconds) {
  return new Promise(resolve => setTimeout(resolve, milliseconds));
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

function getRarityClass(rarity) {
  const value = String(rarity || "common").trim().toLowerCase();

  const allowed = [
    "common",
    "uncommon",
    "rare",
    "epic",
    "legendary"
  ];

  return allowed.includes(value) ? value : "common";
}

function getRarityName(rarity) {
  const value = getRarityClass(rarity);

  return value.charAt(0).toUpperCase() + value.slice(1);
}

// ==========================================
// FORCE RARITY STYLES
// ==========================================

function ensureRarityStyles() {
  if (document.getElementById("blammo-rarity-styles")) return;

  const style = document.createElement("style");

  style.id = "blammo-rarity-styles";

  style.textContent = `
    .game-card .card-rarity,
    .card-rarity {
      display: inline-block !important;
      position: relative !important;
      visibility: visible !important;
      opacity: 1 !important;
      width: fit-content !important;
      height: auto !important;
      min-height: 0 !important;
      max-width: 100% !important;
      padding: 5px 12px !important;
      margin: 8px auto !important;
      border-radius: 30px !important;
      font-size: 11px !important;
      font-weight: 900 !important;
      line-height: 1.4 !important;
      letter-spacing: 1px !important;
      text-transform: uppercase !important;
      text-align: center !important;
      border: 1px solid currentColor !important;
      box-sizing: border-box !important;
      z-index: 5 !important;
    }

    .game-card .rarity-common,
    .rarity-common {
      color: #b8c0cc !important;
      background: rgba(184,192,204,0.16) !important;
    }

    .game-card .rarity-uncommon,
    .rarity-uncommon {
      color: #39d98a !important;
      background: rgba(57,217,138,0.16) !important;
    }

    .game-card .rarity-rare,
    .rarity-rare {
      color: #45a5ff !important;
      background: rgba(69,165,255,0.16) !important;
    }

    .game-card .rarity-epic,
    .rarity-epic {
      color: #c084fc !important;
      background: rgba(192,132,252,0.18) !important;
      box-shadow: 0 0 12px rgba(192,132,252,0.2) !important;
    }

    .game-card .rarity-legendary,
    .rarity-legendary {
      color: #ffd447 !important;
      background: rgba(255,212,71,0.18) !important;
      box-shadow: 0 0 14px rgba(255,212,71,0.25) !important;
    }

    .game-card .card-name {
      margin-bottom: 3px;
    }
  `;

  document.head.appendChild(style);
}

// ==========================================
// WALLET DISPLAY
// ==========================================

function updateWalletDisplay() {
  const coinElements = document.querySelectorAll(
    "[data-wallet-coins], #wallet-coins, #coin-balance"
  );

  coinElements.forEach(element => {
    element.textContent = playerCoins;
  });

  if (openPackButton && !openingPack) {
    openPackButton.disabled = playerCoins < 100;

    openPackButton.textContent = playerCoins >= 100
      ? "OPEN PACK · 100 🪙"
      : "NOT ENOUGH COINS";
  }
}

async function loadWallet() {
  if (!currentUserId) return;

  const coinElements = document.querySelectorAll(
    "[data-wallet-coins], #wallet-coins, #coin-balance"
  );

  coinElements.forEach(element => {
    element.textContent = "Loading...";
  });

  if (openPackButton) {
    openPackButton.disabled = true;
    openPackButton.textContent = "LOADING...";
  }

  const { data, error } = await supabase.rpc(
    "get_or_create_wallet"
  );

  if (error) {
    console.error("Wallet error:", error);

    coinElements.forEach(element => {
      element.textContent = "--";
    });

    if (openPackButton) {
      openPackButton.disabled = true;
      openPackButton.textContent = "WALLET ERROR";
    }

    return;
  }

  const balance = Number(
    typeof data === "object" && data !== null
      ? data.coins
      : data
  );

  if (!Number.isFinite(balance)) {
    console.error("Unexpected wallet response:", data);
    return;
  }

  playerCoins = balance;
  updateWalletDisplay();
}

// ==========================================
// PACK ANIMATION RESET
// ==========================================

function resetPackAnimation() {
  const pack = document.getElementById("booster-pack");
  const packArea = document.querySelector(".pack-art-area");

  if (pack) {
    pack.classList.remove(
      "opening",
      "opened",
      "pack-open-animation",
      "pack-opened"
    );

    void pack.offsetWidth;
  }

  if (packArea) {
    packArea.classList.remove("pack-flash");
  }
}

// ==========================================
// CINEMATIC PACK ANIMATION
// ==========================================

async function playPackOpeningAnimation() {
  const pack = document.getElementById("booster-pack");
  const packArea = document.querySelector(".pack-art-area");

  if (!pack) {
    console.warn("Booster pack element not found.");
    return;
  }

  resetPackAnimation();

  pack.classList.add("opening");

  await wait(1350);

  if (packArea) {
    packArea.classList.add("pack-flash");
  }

  pack.classList.add("opened");

  await wait(500);
}

// ==========================================
// DISPLAY PACK REWARDS
// ==========================================

async function displayPackRewards(cards) {
  const results = document.getElementById("pack-results");
  const grid = document.getElementById("pack-rewards-grid");
  const packMessage = document.getElementById("pack-message");

  if (!results || !grid) {
    console.error("Pack results elements are missing from index.html.");
    return;
  }

  grid.innerHTML = cards.map((card, index) => {
    const rarity = getRarityClass(card.rarity);

    const art = card.image_url
      ? `<img src="${escapeHTML(card.image_url)}" alt="${escapeHTML(card.name)}">`
      : `<span class="card-placeholder">${escapeHTML(
          String(card.name || "?").charAt(0).toUpperCase()
        )}</span>`;

    const powerText =
      card.category === "Boss"
        ? `${card.boss_hp ?? 6} HP`
        : card.category === "Tool"
          ? "TOOL"
          : `${card.power ?? 0} POWER`;

    return `
      <div
        class="revealed-card rarity-${rarity}"
        data-reveal-index="${index}"
      >
        <div class="revealed-card-inner">

          <div class="revealed-card-top">
            <span>${escapeHTML(card.category)}</span>
            <span>${escapeHTML(card.card_code || "")}</span>
          </div>

          <div class="revealed-card-art">
            ${art}
          </div>

          <div class="revealed-card-name">
            ${escapeHTML(card.name)}
          </div>

          <span class="rarity-label ${rarity}">
            ${escapeHTML(getRarityName(card.rarity))}
          </span>

          <div class="revealed-card-bottom">
            ${escapeHTML(powerText)}
          </div>

        </div>
      </div>
    `;
  }).join("");

  results.classList.remove("hidden");
  results.classList.add("show");

  if (packMessage) {
    packMessage.textContent = "Your cards are being revealed...";
  }

  results.scrollIntoView({
    behavior: "smooth",
    block: "nearest"
  });

  await wait(350);

  const revealedCards = grid.querySelectorAll(".revealed-card");

  for (let index = 0; index < revealedCards.length; index++) {
    const card = revealedCards[index];

    card.classList.add("revealed");

    const rarity = getRarityClass(cards[index]?.rarity);

    if (rarity === "legendary") {
      if (packMessage) {
        packMessage.textContent = "✦ LEGENDARY CARD! ✦";
      }

      await wait(1450);

    } else if (rarity === "epic") {
      if (packMessage) {
        packMessage.textContent = "EPIC CARD DISCOVERED!";
      }

      await wait(1100);

    } else {
      await wait(750);
    }
  }

  if (packMessage) {
    packMessage.textContent = "PACK OPENED! Your new cards are in your collection.";
  }
}

// ==========================================
// OPEN PACK
// ==========================================

async function openPack() {
  if (openingPack || playerCoins < 100) return;

  openingPack = true;

  const errorMessage = document.getElementById("pack-error-message");
  const results = document.getElementById("pack-results");
  const rewardsGrid = document.getElementById("pack-rewards-grid");
  const packMessage = document.getElementById("pack-message");

  if (!errorMessage || !results || !rewardsGrid) {
    console.error("Pack shop elements are missing from index.html.");
    openingPack = false;
    updateWalletDisplay();
    return;
  }

  if (openPackButton) {
    openPackButton.disabled = true;
    openPackButton.textContent = "OPENING PACK...";
  }

  errorMessage.textContent = "";
  errorMessage.classList.remove("error");

  results.classList.add("hidden");
  results.classList.remove("show");
  rewardsGrid.innerHTML = "";

  resetPackAnimation();

  if (packMessage) {
    packMessage.textContent = "Preparing your pack...";
  }

  try {
    const { data, error } = await supabase.rpc("open_card_pack");

    if (error) throw error;

    if (!data || data.success !== true || !Array.isArray(data.cards)) {
      console.error("Unexpected pack response:", data);
      throw new Error("The pack response was not in the expected format.");
    }

    if (data.cards.length !== 5) {
      throw new Error("The pack did not return five cards.");
    }

    const newBalance = Number(data.coins);

    if (!Number.isFinite(newBalance)) {
      throw new Error("The returned wallet balance was invalid.");
    }

    playerCoins = newBalance;
    updateWalletDisplay();

    if (packMessage) {
      packMessage.textContent = "Something special is inside...";
    }

    await playPackOpeningAnimation();

    await displayPackRewards(data.cards);

    await loadCollection();

  } catch (error) {
    console.error("Pack opening error:", error);

    errorMessage.textContent =
      error.message || "Could not open pack.";

    errorMessage.classList.add("error");

    if (packMessage) {
      packMessage.textContent = "Something went wrong. Please try again.";
    }

    await loadWallet();

  } finally {
    openingPack = false;
    updateWalletDisplay();
  }
}

// ==========================================
// ACCOUNT HELPERS
// ==========================================

function usernameToEmail(username) {
  return `${username}@players.blammotcg.com`;
}

function showMessage(message, isError = false) {
  authMessage.textContent = message;
  authMessage.classList.toggle("error", isError);
}

function setMode(mode) {
  currentMode = mode;

  const isSignup = mode === "signup";

  loginTab.classList.toggle("active", !isSignup);
  signupTab.classList.toggle("active", isSignup);

  document.querySelector("#auth-heading h2").textContent =
    isSignup ? "Create your account" : "Welcome back";

  document.querySelector("#auth-heading p").textContent =
    isSignup
      ? "Choose your player name and password."
      : "Enter your player details to continue.";

  authSubmit.textContent = isSignup
    ? "CREATE ACCOUNT"
    : "LOG IN";

  passwordInput.autocomplete = isSignup
    ? "new-password"
    : "current-password";

  showMessage("");
}

function showLogin() {
  currentUserId = null;
  playerCoins = 0;
  ownedCards = [];

  dashboard.classList.add("hidden");
  authScreen.classList.remove("hidden");

  document.getElementById("header-status").textContent =
    "PLAYER ARENA";

  updateWalletDisplay();
}

function showPage(pageName) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.add("hidden");
  });

  document.querySelectorAll(".nav-button").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === pageName
    );
  });

  const selectedPage = document.getElementById(`page-${pageName}`);

  if (selectedPage) {
    selectedPage.classList.remove("hidden");
  }

  if (pageName === "cards") renderCards();
  if (pageName === "collection") renderCollection();
}

// ==========================================
// DASHBOARD
// ==========================================

async function showDashboard(user) {
  if (!user || currentUserId === user.id) return;

  currentUserId = user.id;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    console.error("Profile loading error:", error);
  }

  const { data: sessionData } = await supabase.auth.getSession();

  if (sessionData.session?.user?.id !== user.id) return;

  const username =
    profile?.username ||
    user.user_metadata?.username ||
    "PLAYER";

  document.getElementById("player-name").textContent =
    username.toUpperCase();

  document.getElementById("profile-username").textContent =
    username;

  document.getElementById("player-id").textContent =
    user.id;

  document.getElementById("header-status").textContent =
    "CONNECTED";

  authScreen.classList.add("hidden");
  dashboard.classList.remove("hidden");

  showPage("home");

  await loadCards();
  await loadCollection();
  await loadWallet();
}

// ==========================================
// LOAD CARD DATABASE
// ==========================================

async function loadCards() {
  cardGrid.innerHTML =
    '<div class="loading-message">Loading cards...</div>';

  const { data, error } = await supabase
    .from("cards")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) {
    console.error("Card loading error:", error);

    cardGrid.innerHTML =
      '<div class="loading-message">Could not load cards.</div>';

    document.getElementById("card-error").textContent =
      error.message;

    document.getElementById("card-error").classList.add("error");

    return;
  }

  allCards = data || [];

  document.getElementById("total-cards").textContent =
    allCards.length;

  document.getElementById("bodyguard-count").textContent =
    allCards.filter(card => card.category === "Bodyguard").length;

  document.getElementById("tool-count").textContent =
    allCards.filter(card => card.category === "Tool").length;

  document.getElementById("library-count").textContent =
    allCards.length;

  renderCards();
}

// ==========================================
// CARD DISPLAY
// ==========================================

function cardArt(card) {
  if (card.image_url) {
    return `
      <img
        src="${escapeHTML(card.image_url)}"
        alt="${escapeHTML(card.name)}"
        loading="lazy"
        onerror="this.style.display='none'"
      >
    `;
  }

  const initial = escapeHTML(
    String(card.name || "?").charAt(0).toUpperCase()
  );

  return `<span class="card-placeholder">${initial}</span>`;
}

function createCardHTML(card) {
  ensureRarityStyles();

  const categoryClass = String(card.category || "").toLowerCase();

  const rarity = getRarityClass(card.rarity);
  const rarityName = getRarityName(card.rarity);

  const powerText =
    card.category === "Boss"
      ? `${card.boss_hp ?? 6} HP`
      : card.category === "Tool"
        ? "TOOL"
        : `${card.power ?? 0} POWER`;

  return `
    <article
      class="game-card ${escapeHTML(categoryClass)}"
      data-card-id="${escapeHTML(card.id)}"
      tabindex="0"
      role="button"
      aria-label="View ${escapeHTML(card.name)}, ${escapeHTML(rarityName)} rarity"
    >
      <div class="card-topline">
        <span class="card-category">${escapeHTML(card.category)}</span>
        <span class="card-level">LEVEL ${escapeHTML(card.level)}</span>
      </div>

      <div class="card-art">
        ${cardArt(card)}
      </div>

      <div class="card-name">${escapeHTML(card.name)}</div>

      <div class="card-rarity rarity-${rarity}">
        ${escapeHTML(rarityName)}
      </div>

      <div class="card-bottom">
        <span class="card-power">${escapeHTML(powerText)}</span>
        <span class="card-code">${escapeHTML(card.card_code)}</span>
      </div>
    </article>
  `;
}

function renderCards() {
  ensureRarityStyles();

  const searchTerm = cardSearch.value.trim().toLowerCase();

  const filteredCards = allCards.filter(card => {
    const matchesCategory =
      activeFilter === "All" ||
      card.category === activeFilter;

    const matchesSearch =
      String(card.name).toLowerCase().includes(searchTerm) ||
      String(card.card_code).toLowerCase().includes(searchTerm);

    return matchesCategory && matchesSearch;
  });

  document.getElementById("library-count").textContent =
    filteredCards.length;

  if (filteredCards.length === 0) {
    cardGrid.innerHTML = `
      <div class="empty-state">
        <h3>No cards found.</h3>
        <p>Try a different search or category.</p>
      </div>
    `;

    return;
  }

  cardGrid.innerHTML = filteredCards
    .map(createCardHTML)
    .join("");
}

// ==========================================
// CARD DETAILS
// ==========================================

function openCardDetails(card) {
  if (!card) return;

  ensureRarityStyles();

  const powerText =
    card.category === "Boss"
      ? `${card.boss_hp ?? 6} HP`
      : card.category === "Tool"
        ? "No power"
        : `${card.power ?? 0} power`;

  const rarity = getRarityClass(card.rarity);
  const rarityName = getRarityName(card.rarity);

  const ability =
    card.ability && card.ability.toLowerCase() !== "none"
      ? card.ability
      : "This card has no special ability.";

  const imageHTML = card.image_url
    ? `<img src="${escapeHTML(card.image_url)}" alt="${escapeHTML(card.name)}">`
    : `<span>${escapeHTML(String(card.name || "?").charAt(0).toUpperCase())}</span>`;

  modalContent.innerHTML = `
    <div class="eyebrow">${escapeHTML(card.category)}</div>

    <div class="modal-card-art">
      ${imageHTML}
    </div>

    <h2>${escapeHTML(card.name)}</h2>

    <div class="card-rarity rarity-${rarity}">
      ${escapeHTML(rarityName)}
    </div>

    <div class="modal-stats">
      <div>
        <span>CARD LEVEL</span>
        <strong>${escapeHTML(card.level)}</strong>
      </div>

      <div>
        <span>${card.category === "Boss" ? "BOSS HP" : "POWER"}</span>
        <strong>${escapeHTML(powerText)}</strong>
      </div>
    </div>

    <div class="ability-box">
      <strong>SPECIAL ABILITY</strong>
      ${escapeHTML(ability)}
    </div>

    <div class="muted" style="margin-top:15px">
      CARD CODE: ${escapeHTML(card.card_code)}
    </div>
  `;

  cardModal.classList.remove("hidden");
}

function closeCardModal() {
  cardModal.classList.add("hidden");
}

// ==========================================
// PLAYER COLLECTION
// ==========================================

async function loadCollection() {
  if (!currentUserId) return;

  const { data, error } = await supabase
    .from("player_cards")
    .select(`
      quantity,
      cards (*)
    `)
    .eq("player_id", currentUserId);

  if (error) {
    console.error("Collection loading error:", error);
    ownedCards = [];
    renderCollection();
    return;
  }

  ownedCards = data || [];

  const uniqueCards = ownedCards.length;

  const totalCopies = ownedCards.reduce(
    (total, entry) => total + Number(entry.quantity || 0),
    0
  );

  document.getElementById("owned-count").textContent =
    totalCopies;

  document.getElementById("collection-unique").textContent =
    uniqueCards;

  document.getElementById("collection-total").textContent =
    totalCopies;

  renderCollection();
}

function renderCollection() {
  ensureRarityStyles();

  if (!ownedCards.length) {
    collectionGrid.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">✦</div>
        <h3>Your collection is waiting.</h3>
        <p>You haven't collected any cards yet.</p>
      </div>
    `;

    return;
  }

  collectionGrid.innerHTML = ownedCards
    .filter(entry => entry.cards)
    .map(entry => `
      <div class="collection-card-wrap">
        ${createCardHTML(entry.cards)}
        <div class="muted" style="text-align:center;margin-top:5px">
          OWNED: ${escapeHTML(entry.quantity)}
        </div>
      </div>
    `)
    .join("");
}

// ==========================================
// EVENT LISTENERS
// ==========================================

if (openPackButton) {
  openPackButton.addEventListener("click", openPack);
} else {
  console.error("Open Pack button not found. Check its ID in index.html.");
}

loginTab.addEventListener("click", () => {
  setMode("login");
});

signupTab.addEventListener("click", () => {
  setMode("signup");
});

document.querySelectorAll(".nav-button").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

document.querySelectorAll("[data-goto]").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.goto);
  });
});

document.querySelectorAll(".filter-button").forEach(button => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;

    document.querySelectorAll(".filter-button").forEach(filter => {
      filter.classList.toggle("active", filter === button);
    });

    renderCards();
  });
});

cardSearch.addEventListener("input", renderCards);

cardGrid.addEventListener("click", event => {
  const cardElement = event.target.closest("[data-card-id]");
  if (!cardElement) return;

  const card = allCards.find(
    item => String(item.id) === cardElement.dataset.cardId
  );

  openCardDetails(card);
});

collectionGrid.addEventListener("click", event => {
  const cardElement = event.target.closest("[data-card-id]");
  if (!cardElement) return;

  const card = allCards.find(
    item => String(item.id) === cardElement.dataset.cardId
  );

  openCardDetails(card);
});

document.getElementById("modal-close")
  .addEventListener("click", closeCardModal);

document.getElementById("modal-backdrop")
  .addEventListener("click", closeCardModal);

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeCardModal();
  }

  if (
    event.key === "Enter" &&
    event.target.matches(".game-card")
  ) {
    event.target.click();
  }
});

// ==========================================
// LOGIN / SIGNUP
// ==========================================

authForm.addEventListener("submit", async event => {
  event.preventDefault();

  const username = usernameInput.value.trim().toLowerCase();
  const password = passwordInput.value;

  if (!/^[a-z0-9_]{3,16}$/.test(username)) {
    showMessage(
      "Use 3–16 characters: lowercase letters, numbers or underscores.",
      true
    );

    return;
  }

  if (password.length < 8) {
    showMessage(
      "Your password must be at least 8 characters.",
      true
    );

    return;
  }

  authSubmit.disabled = true;

  authSubmit.textContent =
    currentMode === "signup"
      ? "CREATING ACCOUNT..."
      : "LOGGING IN...";

  showMessage("");

  try {
    const email = usernameToEmail(username);

    if (currentMode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { username }
        }
      });

      if (error) throw error;

      if (!data.session || !data.user) {
        showMessage(
          "Account created, but no login session was returned. Check that email confirmation is disabled in Supabase.",
          true
        );

        return;
      }

      showMessage("Account created successfully!");
      await showDashboard(data.user);

    } else {
      const { data, error } =
        await supabase.auth.signInWithPassword({
          email,
          password
        });

      if (error) throw error;

      await showDashboard(data.user);
    }

  } catch (error) {
    console.error("Blammo account error:", error);

    let message = error.message || "Something went wrong.";

    if (message.toLowerCase().includes("invalid login credentials")) {
      message = "Incorrect username or password.";
    } else if (message.toLowerCase().includes("already registered")) {
      message = "That username is already taken. Try logging in.";
    } else if (message.toLowerCase().includes("username")) {
      message = "That username could not be used. Try another one.";
    }

    showMessage(message, true);

  } finally {
    authSubmit.disabled = false;

    authSubmit.textContent =
      currentMode === "signup"
        ? "CREATE ACCOUNT"
        : "LOG IN";
  }
});

// ==========================================
// LOG OUT
// ==========================================

document.getElementById("logout-button")
  .addEventListener("click", async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Logout error:", error);
      showMessage(error.message, true);
      return;
    }

    passwordInput.value = "";

    showLogin();
    setMode("login");
  });

// ==========================================
// AUTHENTICATION STATE
// ==========================================

supabase.auth.onAuthStateChange((event, session) => {
  if (session?.user) {
    setTimeout(() => {
      showDashboard(session.user);
    }, 0);
  } else {
    showLogin();
  }
});

// ==========================================
// START WEBSITE
// ==========================================

async function startApp() {
  ensureRarityStyles();

  const { data, error } = await supabase.auth.getSession();

  if (error) {
    console.error("Session error:", error);
    showLogin();
    return;
  }

  if (data.session?.user) {
    await showDashboard(data.session.user);
  } else {
    showLogin();

    <script type="module" src="practice-mode.js"></script>
  }
}

startApp();

const authForm = document.getElementById("auth-form");
const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const authSubmit = document.getElementById("auth-submit");
const authMessage = document.getElementById("auth-message");

const loginTab = document.getElementById("login-tab");
const signupTab = document.getElementById("signup-tab");

const cardGrid = document.getElementById("card-grid");
const collectionGrid = document.getElementById("collection-grid");
const cardSearch = document.getElementById("card-search");

const cardModal = document.getElementById("card-modal");
const modalContent = document.getElementById("modal-card-content");

const openPackButton = document.getElementById("open-pack-button");

let currentMode = "login";
let currentUserId = null;
let allCards = [];
let ownedCards = [];
let activeFilter = "All";

let playerCoins = 0;
let openingPack = false;

// ==========================================
// GENERAL HELPERS
// ==========================================

function wait(milliseconds) {
  return new Promise(resolve => setTimeout(resolve, milliseconds));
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

function getRarityClass(rarity) {
  const value = String(rarity || "common").toLowerCase();

  const allowed = [
    "common",
    "uncommon",
    "rare",
    "epic",
    "legendary"
  ];

  return allowed.includes(value) ? value : "common";
}

// ==========================================
// WALLET DISPLAY
// ==========================================

function getCoinElements() {
  return document.querySelectorAll(
    "[data-wallet-coins], #wallet-coins, #coin-balance, #wallet-balance"
  );
}

function updateWalletDisplay() {
  const coinElements = getCoinElements();

  coinElements.forEach(element => {
    element.textContent = playerCoins;
  });

  if (openPackButton && !openingPack) {
    openPackButton.disabled = playerCoins < 100;

    openPackButton.textContent = playerCoins >= 100
      ? "OPEN PACK · 100 🪙"
      : "NOT ENOUGH COINS";
  }
}

async function loadWallet() {
  if (!currentUserId) return;

  const coinElements = getCoinElements();

  coinElements.forEach(element => {
    element.textContent = "Loading...";
  });

  if (openPackButton) {
    openPackButton.disabled = true;
    openPackButton.textContent = "LOADING...";
  }

  const { data, error } = await supabase.rpc(
    "get_or_create_wallet"
  );

  if (error) {
    console.error("Wallet error:", error);

    coinElements.forEach(element => {
      element.textContent = "--";
    });

    if (openPackButton) {
      openPackButton.disabled = true;
      openPackButton.textContent = "WALLET ERROR";
    }

    return;
  }

  const balance = Number(
    typeof data === "object" && data !== null
      ? data.coins
      : data
  );

  if (!Number.isFinite(balance)) {
    console.error("Unexpected wallet response:", data);

    coinElements.forEach(element => {
      element.textContent = "--";
    });

    return;
  }

  playerCoins = balance;
  updateWalletDisplay();
}

// ==========================================
// PACK ANIMATION RESET
// ==========================================

function resetPackAnimation() {
  const pack = document.getElementById("booster-pack");
  const packArea = document.querySelector(".pack-art-area");

  if (pack) {
    pack.classList.remove(
      "opening",
      "opened",
      "pack-open-animation",
      "pack-opened"
    );

    void pack.offsetWidth;
  }

  if (packArea) {
    packArea.classList.remove("pack-flash");
  }
}

// ==========================================
// CINEMATIC PACK ANIMATION
// ==========================================

async function playPackOpeningAnimation() {
  const pack = document.getElementById("booster-pack");
  const packArea = document.querySelector(".pack-art-area");

  if (!pack) {
    console.warn("Booster pack element not found.");
    return;
  }

  resetPackAnimation();

  pack.classList.add("opening");

  await wait(1350);

  if (packArea) {
    packArea.classList.add("pack-flash");
  }

  pack.classList.add("opened");

  await wait(500);
}

// ==========================================
// DISPLAY PACK REWARDS
// ==========================================

async function displayPackRewards(cards) {
  const results = document.getElementById("pack-results");
  const grid = document.getElementById("pack-rewards-grid");
  const packMessage = document.getElementById("pack-message");

  if (!results || !grid) {
    console.error("Pack results elements are missing from index.html.");
    return;
  }

  grid.innerHTML = cards.map((card, index) => {
    const rarity = getRarityClass(card.rarity);

    const art = card.image_url
      ? `<img src="${escapeHTML(card.image_url)}" alt="${escapeHTML(card.name)}">`
      : `<span class="card-placeholder">${escapeHTML(
          String(card.name || "?").charAt(0).toUpperCase()
        )}</span>`;

    const powerText =
      card.category === "Boss"
        ? `${card.boss_hp ?? 6} HP`
        : card.category === "Tool"
          ? "TOOL"
          : `${card.power ?? 0} POWER`;

    return `
      <div
        class="revealed-card rarity-${rarity}"
        data-reveal-index="${index}"
      >
        <div class="revealed-card-inner">

          <div class="revealed-card-top">
            <span>${escapeHTML(card.category)}</span>
            <span>${escapeHTML(card.card_code || "")}</span>
          </div>

          <div class="revealed-card-art">
            ${art}
          </div>

          <div class="revealed-card-name">
            ${escapeHTML(card.name)}
          </div>

          <span class="rarity-label ${rarity}">
            ${escapeHTML(card.rarity || "Common")}
          </span>

          <div class="revealed-card-bottom">
            ${escapeHTML(powerText)}
          </div>

        </div>
      </div>
    `;
  }).join("");

  results.classList.remove("hidden");
  results.classList.add("show");

  if (packMessage) {
    packMessage.textContent = "Your cards are being revealed...";
  }

  results.scrollIntoView({
    behavior: "smooth",
    block: "nearest"
  });

  await wait(350);

  const revealedCards = grid.querySelectorAll(".revealed-card");

  for (let index = 0; index < revealedCards.length; index++) {
    const card = revealedCards[index];

    card.classList.add("revealed");

    const rarity = getRarityClass(
      cards[index]?.rarity
    );

    if (rarity === "legendary") {
      if (packMessage) {
        packMessage.textContent = "✦ LEGENDARY CARD! ✦";
      }

      await wait(1450);

    } else if (rarity === "epic") {
      if (packMessage) {
        packMessage.textContent = "EPIC CARD DISCOVERED!";
      }

      await wait(1100);

    } else {
      await wait(750);
    }
  }

  if (packMessage) {
    packMessage.textContent = "PACK OPENED! Your new cards are in your collection.";
  }
}

// ==========================================
// OPEN PACK
// ==========================================

async function openPack() {
  if (openingPack || playerCoins < 100) return;

  openingPack = true;

  const errorMessage = document.getElementById("pack-error-message");
  const results = document.getElementById("pack-results");
  const rewardsGrid = document.getElementById("pack-rewards-grid");
  const packMessage = document.getElementById("pack-message");

  if (!errorMessage || !results || !rewardsGrid) {
    console.error("Pack shop elements are missing from index.html.");
    openingPack = false;
    updateWalletDisplay();
    return;
  }

  if (openPackButton) {
    openPackButton.disabled = true;
    openPackButton.textContent = "OPENING PACK...";
  }

  errorMessage.textContent = "";
  errorMessage.classList.remove("error");

  results.classList.add("hidden");
  results.classList.remove("show");
  rewardsGrid.innerHTML = "";

  resetPackAnimation();

  if (packMessage) {
    packMessage.textContent = "Preparing your pack...";
  }

  try {
    const { data, error } = await supabase.rpc("open_card_pack");

    if (error) throw error;

    if (!data || data.success !== true || !Array.isArray(data.cards)) {
      console.error("Unexpected pack response:", data);
      throw new Error("The pack response was not in the expected format.");
    }

    if (data.cards.length !== 5) {
      throw new Error("The pack did not return five cards.");
    }

    const newBalance = Number(data.coins);

    if (!Number.isFinite(newBalance)) {
      throw new Error("The returned wallet balance was invalid.");
    }

    playerCoins = newBalance;
    updateWalletDisplay();

    if (packMessage) {
      packMessage.textContent = "Something special is inside...";
    }

    await playPackOpeningAnimation();

    await displayPackRewards(data.cards);

    await loadCollection();

  } catch (error) {
    console.error("Pack opening error:", error);

    errorMessage.textContent =
      error.message || "Could not open pack.";

    errorMessage.classList.add("error");

    if (packMessage) {
      packMessage.textContent = "Something went wrong. Please try again.";
    }

    await loadWallet();

  } finally {
    openingPack = false;
    updateWalletDisplay();
  }
}

// ==========================================
// ACCOUNT HELPERS
// ==========================================

function usernameToEmail(username) {
  return `${username}@players.blammotcg.com`;
}

function showMessage(message, isError = false) {
  authMessage.textContent = message;
  authMessage.classList.toggle("error", isError);
}

function setMode(mode) {
  currentMode = mode;

  const isSignup = mode === "signup";

  loginTab.classList.toggle("active", !isSignup);
  signupTab.classList.toggle("active", isSignup);

  document.querySelector("#auth-heading h2").textContent =
    isSignup ? "Create your account" : "Welcome back";

  document.querySelector("#auth-heading p").textContent =
    isSignup
      ? "Choose your player name and password."
      : "Enter your player details to continue.";

  authSubmit.textContent = isSignup
    ? "CREATE ACCOUNT"
    : "LOG IN";

  passwordInput.autocomplete = isSignup
    ? "new-password"
    : "current-password";

  showMessage("");
}

function showLogin() {
  currentUserId = null;
  playerCoins = 0;
  ownedCards = [];

  dashboard.classList.add("hidden");
  authScreen.classList.remove("hidden");

  document.getElementById("header-status").textContent =
    "PLAYER ARENA";

  updateWalletDisplay();
}

function showPage(pageName) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.add("hidden");
  });

  document.querySelectorAll(".nav-button").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === pageName
    );
  });

  const selectedPage = document.getElementById(`page-${pageName}`);

  if (selectedPage) {
    selectedPage.classList.remove("hidden");
  }

  if (pageName === "cards") renderCards();
  if (pageName === "collection") renderCollection();
}

// ==========================================
// DASHBOARD
// ==========================================

async function showDashboard(user) {
  if (!user || currentUserId === user.id) return;

  currentUserId = user.id;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    console.error("Profile loading error:", error);
  }

  const { data: sessionData } = await supabase.auth.getSession();

  if (sessionData.session?.user?.id !== user.id) return;

  const username =
    profile?.username ||
    user.user_metadata?.username ||
    "PLAYER";

  document.getElementById("player-name").textContent =
    username.toUpperCase();

  document.getElementById("profile-username").textContent =
    username;

  document.getElementById("player-id").textContent =
    user.id;

  document.getElementById("header-status").textContent =
    "CONNECTED";

  authScreen.classList.add("hidden");
  dashboard.classList.remove("hidden");

  showPage("home");

  await loadCards();
  await loadCollection();
  await loadWallet();
}

// ==========================================
// LOAD CARD DATABASE
// ==========================================

async function loadCards() {
  cardGrid.innerHTML =
    '<div class="loading-message">Loading cards...</div>';

  const { data, error } = await supabase
    .from("cards")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) {
    console.error("Card loading error:", error);

    cardGrid.innerHTML =
      '<div class="loading-message">Could not load cards.</div>';

    document.getElementById("card-error").textContent =
      error.message;

    document.getElementById("card-error").classList.add("error");

    return;
  }

  allCards = data || [];

  document.getElementById("total-cards").textContent =
    allCards.length;

  document.getElementById("bodyguard-count").textContent =
    allCards.filter(card => card.category === "Bodyguard").length;

  document.getElementById("tool-count").textContent =
    allCards.filter(card => card.category === "Tool").length;

  document.getElementById("library-count").textContent =
    allCards.length;

  renderCards();
}

// ==========================================
// CARD DISPLAY
// ==========================================

function cardArt(card) {
  if (card.image_url) {
    return `
      <img
        src="${escapeHTML(card.image_url)}"
        alt="${escapeHTML(card.name)}"
        loading="lazy"
        onerror="this.style.display='none'"
      >
    `;
  }

  const initial = escapeHTML(
    card.name.charAt(0).toUpperCase()
  );

  return `<span class="card-placeholder">${initial}</span>`;
}

function createCardHTML(card) {
  const categoryClass = String(card.category || "").toLowerCase();

  const rarity = getRarityClass(card.rarity);

  const rarityName = rarity.charAt(0).toUpperCase() + rarity.slice(1);

  const powerText =
    card.category === "Boss"
      ? `${card.boss_hp ?? 6} HP`
      : card.category === "Tool"
        ? "TOOL"
        : `${card.power ?? 0} POWER`;

  return `
    <article
      class="game-card ${escapeHTML(categoryClass)}"
      data-card-id="${escapeHTML(card.id)}"
      tabindex="0"
      role="button"
      aria-label="View ${escapeHTML(card.name)}, ${escapeHTML(rarityName)} rarity"
    >
      <div class="card-topline">
        <span class="card-category">${escapeHTML(card.category)}</span>
        <span class="card-level">LEVEL ${escapeHTML(card.level)}</span>
      </div>

      <div class="card-art">
        ${cardArt(card)}
      </div>

      <div class="card-name">${escapeHTML(card.name)}</div>

      <span class="card-rarity rarity-${rarity}">
        ${escapeHTML(rarityName)}
      </span>

      <div class="card-bottom">
        <span class="card-power">${powerText}</span>
        <span class="card-code">${escapeHTML(card.card_code)}</span>
      </div>
    </article>
  `;
}

function renderCards() {
  const searchTerm = cardSearch.value.trim().toLowerCase();

  const filteredCards = allCards.filter(card => {
    const matchesCategory =
      activeFilter === "All" ||
      card.category === activeFilter;

    const matchesSearch =
      String(card.name).toLowerCase().includes(searchTerm) ||
      String(card.card_code).toLowerCase().includes(searchTerm);

    return matchesCategory && matchesSearch;
  });

  document.getElementById("library-count").textContent =
    filteredCards.length;

  if (filteredCards.length === 0) {
    cardGrid.innerHTML = `
      <div class="empty-state">
        <h3>No cards found.</h3>
        <p>Try a different search or category.</p>
      </div>
    `;

    return;
  }

  cardGrid.innerHTML = filteredCards
    .map(createCardHTML)
    .join("");
}

// ==========================================
// CARD DETAILS
// ==========================================

function openCardDetails(card) {
  if (!card) return;

  const powerText =
    card.category === "Boss"
      ? `${card.boss_hp ?? 6} HP`
      : card.category === "Tool"
        ? "No power"
        : `${card.power ?? 0} power`;

  const rarity = getRarityClass(card.rarity);
  const rarityName = rarity.charAt(0).toUpperCase() + rarity.slice(1);

  const ability =
    card.ability && card.ability.toLowerCase() !== "none"
      ? card.ability
      : "This card has no special ability.";

  const imageHTML = card.image_url
    ? `<img src="${escapeHTML(card.image_url)}" alt="${escapeHTML(card.name)}">`
    : `<span>${escapeHTML(card.name.charAt(0).toUpperCase())}</span>`;

  modalContent.innerHTML = `
    <div class="eyebrow">${escapeHTML(card.category)}</div>

    <div class="modal-card-art">
      ${imageHTML}
    </div>

    <h2>${escapeHTML(card.name)}</h2>

    <span class="card-rarity rarity-${rarity}">
      ${escapeHTML(rarityName)}
    </span>

    <div class="modal-stats">
      <div>
        <span>CARD LEVEL</span>
        <strong>${escapeHTML(card.level)}</strong>
      </div>

      <div>
        <span>${card.category === "Boss" ? "BOSS HP" : "POWER"}</span>
        <strong>${escapeHTML(powerText)}</strong>
      </div>
    </div>

    <div class="ability-box">
      <strong>SPECIAL ABILITY</strong>
      ${escapeHTML(ability)}
    </div>

    <div class="muted" style="margin-top:15px">
      CARD CODE: ${escapeHTML(card.card_code)}
    </div>
  `;

  cardModal.classList.remove("hidden");
}

function closeCardModal() {
  cardModal.classList.add("hidden");
}

// ==========================================
// PLAYER COLLECTION
// ==========================================

async function loadCollection() {
  if (!currentUserId) return;

  const { data, error } = await supabase
    .from("player_cards")
    .select(`
      quantity,
      cards (*)
    `)
    .eq("player_id", currentUserId);

  if (error) {
    console.error("Collection loading error:", error);
    ownedCards = [];
    renderCollection();
    return;
  }

  ownedCards = data || [];

  const uniqueCards = ownedCards.length;

  const totalCopies = ownedCards.reduce(
    (total, entry) => total + Number(entry.quantity || 0),
    0
  );

  document.getElementById("owned-count").textContent =
    totalCopies;

  document.getElementById("collection-unique").textContent =
    uniqueCards;

  document.getElementById("collection-total").textContent =
    totalCopies;

  renderCollection();
}

function renderCollection() {
  if (!ownedCards.length) {
    collectionGrid.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">✦</div>
        <h3>Your collection is waiting.</h3>
        <p>You haven't collected any cards yet.</p>
      </div>
    `;

    return;
  }

  collectionGrid.innerHTML = ownedCards
    .filter(entry => entry.cards)
    .map(entry => `
      <div class="collection-card-wrap">
        ${createCardHTML(entry.cards)}
        <div class="muted" style="text-align:center;margin-top:5px">
          OWNED: ${escapeHTML(entry.quantity)}
        </div>
      </div>
    `)
    .join("");
}

// ==========================================
// EVENT LISTENERS
// ==========================================

if (openPackButton) {
  openPackButton.addEventListener("click", openPack);
} else {
  console.error("Open Pack button not found. Check its ID in index.html.");
}

loginTab.addEventListener("click", () => {
  setMode("login");
});

signupTab.addEventListener("click", () => {
  setMode("signup");
});

document.querySelectorAll(".nav-button").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

document.querySelectorAll("[data-goto]").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.goto);
  });
});

document.querySelectorAll(".filter-button").forEach(button => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;

    document.querySelectorAll(".filter-button").forEach(filter => {
      filter.classList.toggle("active", filter === button);
    });

    renderCards();
  });
});

cardSearch.addEventListener("input", renderCards);

cardGrid.addEventListener("click", event => {
  const cardElement = event.target.closest("[data-card-id]");
  if (!cardElement) return;

  const card = allCards.find(
    item => String(item.id) === cardElement.dataset.cardId
  );

  openCardDetails(card);
});

collectionGrid.addEventListener("click", event => {
  const cardElement = event.target.closest("[data-card-id]");
  if (!cardElement) return;

  const card = allCards.find(
    item => String(item.id) === cardElement.dataset.cardId
  );

  openCardDetails(card);
});

document.getElementById("modal-close")
  .addEventListener("click", closeCardModal);

document.getElementById("modal-backdrop")
  .addEventListener("click", closeCardModal);

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeCardModal();
  }

  if (
    event.key === "Enter" &&
    event.target.matches(".game-card")
  ) {
    event.target.click();
  }
});

// ==========================================
// LOGIN / SIGNUP
// ==========================================

authForm.addEventListener("submit", async event => {
  event.preventDefault();

  const username = usernameInput.value.trim().toLowerCase();
  const password = passwordInput.value;

  if (!/^[a-z0-9_]{3,16}$/.test(username)) {
    showMessage(
      "Use 3–16 characters: lowercase letters, numbers or underscores.",
      true
    );

    return;
  }

  if (password.length < 8) {
    showMessage(
      "Your password must be at least 8 characters.",
      true
    );

    return;
  }

  authSubmit.disabled = true;

  authSubmit.textContent =
    currentMode === "signup"
      ? "CREATING ACCOUNT..."
      : "LOGGING IN...";

  showMessage("");

  try {
    const email = usernameToEmail(username);

    if (currentMode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { username }
        }
      });

      if (error) throw error;

      if (!data.session || !data.user) {
        showMessage(
          "Account created, but no login session was returned. Check that email confirmation is disabled in Supabase.",
          true
        );

        return;
      }

      showMessage("Account created successfully!");
      await showDashboard(data.user);

    } else {
      const { data, error } =
        await supabase.auth.signInWithPassword({
          email,
          password
        });

      if (error) throw error;

      await showDashboard(data.user);
    }

  } catch (error) {
    console.error("Blammo account error:", error);

    let message = error.message || "Something went wrong.";

    if (message.toLowerCase().includes("invalid login credentials")) {
      message = "Incorrect username or password.";
    } else if (message.toLowerCase().includes("already registered")) {
      message = "That username is already taken. Try logging in.";
    } else if (message.toLowerCase().includes("username")) {
      message = "That username could not be used. Try another one.";
    }

    showMessage(message, true);

  } finally {
    authSubmit.disabled = false;

    authSubmit.textContent =
      currentMode === "signup"
        ? "CREATE ACCOUNT"
        : "LOG IN";
  }
});

// ==========================================
// LOG OUT
// ==========================================

document.getElementById("logout-button")
  .addEventListener("click", async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Logout error:", error);
      showMessage(error.message, true);
      return;
    }

    passwordInput.value = "";

    showLogin();
    setMode("login");
  });

// ==========================================
// AUTHENTICATION STATE
// ==========================================

supabase.auth.onAuthStateChange((event, session) => {
  if (session?.user) {
    setTimeout(() => {
      showDashboard(session.user);
    }, 0);
  } else {
    showLogin();
  }
});

// ==========================================
// START WEBSITE
// ==========================================

async function startApp() {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    console.error("Session error:", error);
    showLogin();
    return;
  }

  if (data.session?.user) {
    await showDashboard(data.session.user);
  } else {
    showLogin();
  }
}

startApp();
