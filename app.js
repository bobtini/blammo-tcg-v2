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

  if (pageName === "cards") {
    renderCards();
  }

  if (pageName === "collection") {
    renderCollection();
  }
}

// ==========================================
// DASHBOARD
// ==========================================

async function showDashboard(user) {
  if (!user) return;

  if (currentUserId === user.id) return;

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

  if (sessionData.session?.user?.id !== user.id) {
    return;
  }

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
      '<div class="loading-message">Could not load cards. Check that SQL 2 and SQL 3 ran successfully.</div>';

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
  const categoryClass = card.category.toLowerCase();

  const powerText =
    card.category === "Boss"
      ? `${card.boss_hp ?? 6} HP`
      : card.category === "Tool"
        ? "TOOL"
        : `${card.power ?? 0} POWER`;

  return `
    <article
      class="game-card ${categoryClass}"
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
      card.name.toLowerCase().includes(searchTerm) ||
      card.card_code.toLowerCase().includes(searchTerm);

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
    .map(entry => {
      return `
        <div class="collection-card-wrap">
          ${createCardHTML(entry.cards)}
          <div class="muted" style="text-align:center;margin-top:5px">
            OWNED: ${escapeHTML(entry.quantity)}
          </div>
        </div>
      `;
    })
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
    item => item.id === cardElement.dataset.cardId
  );

  openCardDetails(card);
});

collectionGrid.addEventListener("click", event => {
  const cardElement = event.target.closest("[data-card-id]");

  if (!cardElement) return;

  const card = allCards.find(
    item => item.id === cardElement.dataset.cardId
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
