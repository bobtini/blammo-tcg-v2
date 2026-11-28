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

let currentMode = "login";
let currentUserId = null;
let allCards = [];
let ownedCards = [];
let activeFilter = "All";

let playerCoins = 0;
let openingPack = false;

// ==========================================
// HTML ESCAPING
// ==========================================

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

  const button = document.getElementById("open-pack-button");

  if (button && !openingPack) {
    button.disabled = playerCoins < 100;
    button.textContent = playerCoins >= 100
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

  const button = document.getElementById("open-pack-button");

  if (button) {
    button.disabled = true;
    button.textContent = "LOADING...";
  }

  const { data, error } = await supabase.rpc(
    "get_or_create_wallet"
  );

  if (error) {
    console.error("Wallet error:", error);

    coinElements.forEach(element => {
      element.textContent = "--";
    });

    if (button) {
      button.disabled = true;
      button.textContent = "WALLET ERROR";
    }

    return;
  }

  // The SQL function returns an integer.
  // This also handles an object response if the function changes later.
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
// BOOSTER PACK SHOP
// ==========================================

function addPackShop() {
  const homePage = document.getElementById("page-home");

  if (!homePage || document.getElementById("pack-shop")) {
    return;
  }

  const styles = document.createElement("style");

  styles.textContent = `
    .pack-shop {
      margin-top: 30px;
      padding: 28px;
      border: 1px solid rgba(243,189,85,.25);
      border-radius: 18px;
      background: linear-gradient(135deg,#17233a,#101827);
    }

    .pack-shop-header {
      display:flex;
      justify-content:space-between;
      align-items:center;
      gap:15px;
      flex-wrap:wrap;
      margin-bottom:25px;
    }

    .pack-shop-header h2 {
      margin:0;
      color:#ffe09a;
    }

    .coin-display {
      background:#080d19;
      border:1px solid rgba(243,189,85,.4);
      border-radius:30px;
      padding:10px 18px;
      color:#ffe09a;
      font-weight:800;
    }

    .pack-shop-content {
      display:flex;
      align-items:center;
      justify-content:center;
      gap:35px;
      flex-wrap:wrap;
    }

    .booster-pack {
      width:155px;
      height:215px;
      border-radius:15px;
      border:2px solid #f3bd55;
      background:linear-gradient(145deg,#283b5d,#101827 65%,#f3bd55);
      display:flex;
      flex-direction:column;
      align-items:center;
      justify-content:center;
      box-shadow:0 12px 35px #0008;
      transition:transform .3s;
      position:relative;
      overflow:hidden;
    }

    .booster-pack:before {
      content:"";
      position:absolute;
      width:250%;
      height:35px;
      background:#ffffff22;
      transform:rotate(-35deg);
      animation:packShine 3s linear infinite;
    }

    .booster-pack:hover {
      transform:translateY(-8px) rotate(-2deg);
    }

    .booster-pack-symbol {
      font-size:55px;
      z-index:1;
      color:#ffe09a;
    }

    .booster-pack-name {
      font-weight:900;
      letter-spacing:2px;
      color:white;
      z-index:1;
      margin-top:12px;
    }

    .booster-pack-subtitle {
      color:#ffe09a;
      font-size:11px;
      letter-spacing:2px;
      z-index:1;
      margin-top:5px;
    }

    @keyframes packShine {
      from {left:-200%;top:0}
      to {left:200%;top:100%}
    }

    .pack-shop-info {
      max-width:260px;
      text-align:center;
    }

    .pack-shop-info h3 {
      color:#fff;
      margin-bottom:8px;
    }

    .pack-shop-info p {
      color:#8d9ab0;
      line-height:1.6;
    }

    .open-pack-button {
      border:0;
      border-radius:9px;
      padding:14px 25px;
      background:linear-gradient(135deg,#ffe09a,#e9a934);
      color:#101827;
      font-weight:900;
      letter-spacing:1px;
      cursor:pointer;
      transition:transform .2s,opacity .2s;
    }

    .open-pack-button:hover:not(:disabled) {
      transform:scale(1.04);
    }

    .open-pack-button:disabled {
      opacity:.45;
      cursor:not-allowed;
    }

    .pack-error-message {
      color:#ff6b72;
      margin-top:12px;
      text-align:center;
      overflow-wrap:anywhere;
    }

    .pack-results {
      margin-top:30px;
      display:none;
    }

    .pack-results.show {
      display:block;
    }

    .pack-results h3 {
      text-align:center;
      color:#ffe09a;
      margin-bottom:20px;
    }

    .pack-rewards-grid {
      display:grid;
      grid-template-columns:repeat(auto-fit,minmax(125px,1fr));
      gap:15px;
    }

    .pack-reward {
      background:#080d19;
      border:1px solid #ffffff20;
      border-radius:12px;
      padding:12px;
      text-align:center;
      opacity:0;
      transform:translateY(15px) scale(.9);
      animation:revealCard .45s ease forwards;
    }

    .pack-reward-art {
      height:105px;
      display:flex;
      justify-content:center;
      align-items:center;
      border-radius:8px;
      background:#17233a;
      margin-bottom:10px;
      overflow:hidden;
    }

    .pack-reward-art img {
      width:100%;
      height:100%;
      object-fit:cover;
    }

    .pack-reward-art span {
      font-size:35px;
      color:#ffe09a;
    }

    .pack-reward strong {
      display:block;
      color:#fff;
      font-size:13px;
      margin-bottom:7px;
    }

    .pack-reward small {
      color:#f3bd55;
      font-weight:800;
      text-transform:uppercase;
    }

    @keyframes revealCard {
      to {
        opacity:1;
        transform:translateY(0) scale(1);
      }
    }

    @media(max-width:520px) {
      .pack-shop {padding:18px}
      .pack-shop-content {gap:20px}
      .booster-pack {width:125px;height:175px}
    }
  `;

  document.head.appendChild(styles);

  homePage.insertAdjacentHTML("beforeend", `
    <section class="pack-shop" id="pack-shop">

      <div class="pack-shop-header">
        <div>
          <h2>BOOSTER PACKS</h2>
          <p class="muted">Expand your collection.</p>
        </div>

        <div class="coin-display">
          🪙 <span data-wallet-coins>Loading...</span> COINS
        </div>
      </div>

      <div class="pack-shop-content">

        <div class="booster-pack">
          <div class="booster-pack-symbol">✦</div>
          <div class="booster-pack-name">BLAMMO</div>
          <div class="booster-pack-subtitle">5 CARD PACK</div>
        </div>

        <div class="pack-shop-info">
          <h3>THE STANDARD PACK</h3>

          <p>
            Five random cards. Discover Bodyguards,
            Tools and powerful Bosses.
          </p>

          <p><strong>PRICE: 100 COINS</strong></p>

          <button
            class="open-pack-button"
            id="open-pack-button"
            disabled
          >
            LOADING...
          </button>

          <div
            class="pack-error-message"
            id="pack-error-message"
          ></div>
        </div>

      </div>

      <div class="pack-results" id="pack-results">
        <h3>✦ YOUR NEW CARDS ✦</h3>
        <div class="pack-rewards-grid" id="pack-rewards-grid"></div>
      </div>

    </section>
  `);

  document.getElementById("open-pack-button")
    .addEventListener("click", openPack);
}

// ==========================================
// DISPLAY PACK REWARDS
// ==========================================

function displayPackRewards(cards) {
  const results = document.getElementById("pack-results");
  const grid = document.getElementById("pack-rewards-grid");

  if (!results || !grid) return;

  grid.innerHTML = cards.map((card, index) => {
    const art = card.image_url
      ? `<img src="${escapeHTML(card.image_url)}" alt="${escapeHTML(card.name)}">`
      : `<span>✦</span>`;

    return `
      <div
        class="pack-reward"
        style="animation-delay:${index * 0.35}s"
      >
        <div class="pack-reward-art">
          ${art}
        </div>

        <strong>${escapeHTML(card.name)}</strong>
        <small>${escapeHTML(card.rarity)}</small>

        <div class="muted">
          ${escapeHTML(card.category)}
        </div>
      </div>
    `;
  }).join("");

  results.classList.add("show");

  results.scrollIntoView({
    behavior: "smooth",
    block: "nearest"
  });
}

// ==========================================
// OPEN PACK
// ==========================================

async function openPack() {
  if (openingPack || playerCoins < 100) return;

  openingPack = true;

  const button = document.getElementById("open-pack-button");
  const errorMessage = document.getElementById("pack-error-message");
  const results = document.getElementById("pack-results");

  button.disabled = true;
  button.textContent = "OPENING PACK...";

  errorMessage.textContent = "";
  results.classList.remove("show");

  document.getElementById("pack-rewards-grid").innerHTML = "";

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

    playerCoins = Number(data.coins);

    if (!Number.isFinite(playerCoins)) {
      throw new Error("The returned wallet balance was invalid.");
    }

    updateWalletDisplay();

    displayPackRewards(data.cards);

    await loadCollection();

  } catch (error) {
    console.error("Pack opening error:", error);

    errorMessage.textContent =
      error.message || "Could not open pack.";

    // Re-fetch the actual balance from Supabase.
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

  addPackShop();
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
      aria-label="View ${escapeHTML(card.name)}"
    >
      <div class="card-topline">
        <span class="card-category">${escapeHTML(card.category)}</span>
        <span class="card-level">LEVEL ${escapeHTML(card.level)}</span>
      </div>

      <div class="card-art">
        ${cardArt(card)}
      </div>

      <div class="card-name">${escapeHTML(card.name)}</div>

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
