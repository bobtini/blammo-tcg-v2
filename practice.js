
import { supabase } from "./supabase.js";

const MAX_CARDS = 30;
const MAX_COPIES = 4;
const MAX_FIELD = 3;
const MAX_PLAYS = 2;

const root = document.getElementById("practice-root");

let allCards = [];
let deck = {};
let boss = null;
let difficulty = "medium";
let game = null;
let initialized = false;
let rewardPending = false;

const $ = selector => root.querySelector(selector);

const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;",
  '"': "&quot;", "'": "&#39;"
})[c]);

const cost = card => Math.max(0, Number(card.level) || 0);
const cardPower = card => Math.max(0, Number(card.power) || 0);

function shuffle(array) {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function rollDice() {
  return Math.floor(Math.random() * 6) + 1;
}

function getCard(id) {
  return allCards.find(card => String(card.id) === String(id));
}

function deckSize() {
  return Object.values(deck).reduce((sum, n) => sum + n, 0);
}

async function loadCards() {
  const { data, error } = await supabase
    .from("cards")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) throw error;

  allCards = data || [];

  if (!allCards.some(c => c.category === "Boss")) {
    throw new Error("No Boss cards were found.");
  }

  if (!allCards.some(c => c.category === "Bodyguard")) {
    throw new Error("No Bodyguard cards were found.");
  }
}

function art(card) {
  return card.image_url
    ? `<img src="${esc(card.image_url)}" alt="${esc(card.name)}">`
    : `<div class="practice-placeholder">${esc(card.name?.[0] || "?")}</div>`;
}

function cardHTML(card, options = {}) {
  const isBoss = card.category === "Boss";

  return `
    <article class="practice-card">
      <div class="pc-top">
        <span>${esc(card.category)}</span>
        <span>LV ${cost(card)}</span>
      </div>
      <div class="pc-art">${art(card)}</div>
      <strong>${esc(card.name)}</strong>
      <div class="pc-bottom">
        ${isBoss
          ? `${Number(card.boss_hp) || 6} HP`
          : card.category === "Tool"
            ? "TOOL"
            : `${cardPower(card)} POWER`}
      </div>
      ${options.quantity !== undefined
        ? `<div class="pc-quantity">${options.quantity}/4</div>`
        : ""}
    </article>
  `;
}

function addCard(id) {
  const card = getCard(id);

  if (!card || card.category === "Boss") return;

  if (deckSize() >= MAX_CARDS) {
    alert("Your deck already contains 30 cards.");
    return;
  }

  if ((deck[id] || 0) >= MAX_COPIES) {
    alert("You can only have 4 copies of each card.");
    return;
  }

  deck[id] = (deck[id] || 0) + 1;
  renderBuilder();
}

function removeCard(id) {
  if (!deck[id]) return;

  deck[id]--;

  if (!deck[id]) delete deck[id];

  renderBuilder();
}

function renderBuilder() {
  const bosses = allCards.filter(c => c.category === "Boss");
  const otherCards = allCards.filter(c => c.category !== "Boss");

  root.innerHTML = `
    <div class="practice-heading">
      <div>
        <div class="practice-eyebrow">SINGLE PLAYER ARENA</div>
        <h1>PRACTICE <span>MODE</span></h1>
        <p>Build your deck and challenge the computer.</p>
      </div>
      <div class="practice-reward">
        <strong>+150</strong> WIN
        <span>+50 LOSS</span>
      </div>
    </div>

    <section class="practice-panel">
      <h2>01 / SELECT YOUR BOSS</h2>
      <div class="practice-boss-grid">
        ${bosses.map(card => `
          <button class="practice-select-card ${String(boss) === String(card.id) ? "selected" : ""}"
            data-boss="${esc(card.id)}">
            ${cardHTML(card)}
            <span>SELECT BOSS</span>
          </button>
        `).join("")}
      </div>
    </section>

    <section class="practice-panel">
      <div class="practice-section-heading">
        <div>
          <h2>02 / BUILD YOUR DECK</h2>
          <p>Every active card is available, even if you don't own it.</p>
        </div>
        <div class="practice-count">
          <strong>${deckSize()}/30</strong>
          <span>CARDS</span>
        </div>
      </div>

      <input id="practice-search" class="practice-search"
        placeholder="Search cards...">

      <div class="practice-filter">
        <button data-filter="All" class="selected">ALL</button>
        <button data-filter="Bodyguard">BODYGUARDS</button>
        <button data-filter="Tool">TOOLS</button>
      </div>

      <div id="practice-library" class="practice-library">
        ${renderLibrary(otherCards)}
      </div>
    </section>

    <section class="practice-panel">
      <h2>03 / CHOOSE AI DIFFICULTY</h2>
      <div class="practice-difficulties">
        ${["easy", "medium", "hard"].map(d => `
          <button data-difficulty="${d}"
            class="${difficulty === d ? "selected" : ""}">
            <strong>${d.toUpperCase()}</strong>
            <span>${{
              easy: "Basic decisions",
              medium: "Balanced gameplay",
              hard: "Stronger tactical plays"
            }[d]}</span>
          </button>
        `).join("")}
      </div>

      <button id="practice-start" class="practice-primary"
        ${deckSize() !== MAX_CARDS || !boss ? "disabled" : ""}>
        START BATTLE →
      </button>

      <p class="practice-note">
        One Boss + 30 cards. Maximum 4 copies of each card.
      </p>
    </section>
  `;

  root.querySelectorAll("[data-boss]").forEach(button => {
    button.addEventListener("click", () => {
      boss = button.dataset.boss;
      renderBuilder();
    });
  });

  root.querySelectorAll("[data-difficulty]").forEach(button => {
    button.addEventListener("click", () => {
      difficulty = button.dataset.difficulty;
      renderBuilder();
    });
  });

  root.querySelectorAll("[data-filter]").forEach(button => {
    button.addEventListener("click", () => {
      root.querySelectorAll("[data-filter]").forEach(b =>
        b.classList.remove("selected")
      );
      button.classList.add("selected");
      renderLibraryFiltered(button.dataset.filter);
    });
  });

  $("#practice-search").addEventListener("input", () => {
    const active = root.querySelector("[data-filter].selected");
    renderLibraryFiltered(active?.dataset.filter || "All");
  });

  $("#practice-start").addEventListener("click", startGame);

  bindLibraryButtons();
}

function renderLibrary(cards) {
  return cards.map(card => `
    <div class="practice-library-card">
      ${cardHTML(card, { quantity: deck[card.id] || 0 })}
      <div class="practice-card-actions">
        <button data-remove="${esc(card.id)}">−</button>
        <span>${deck[card.id] || 0}/4</span>
        <button data-add="${esc(card.id)}">+</button>
      </div>
    </div>
  `).join("");
}

function renderLibraryFiltered(filter) {
  const search = $("#practice-search").value.toLowerCase();

  const filtered = allCards.filter(card => {
    if (card.category === "Boss") return false;

    const categoryMatch =
      filter === "All" || card.category === filter;

    const searchMatch =
      String(card.name).toLowerCase().includes(search) ||
      String(card.card_code || "").toLowerCase().includes(search);

    return categoryMatch && searchMatch;
  });

  $("#practice-library").innerHTML = renderLibrary(filtered);
  bindLibraryButtons();
}

function bindLibraryButtons() {
  root.querySelectorAll("[data-add]").forEach(button => {
    button.addEventListener("click", () => addCard(button.dataset.add));
  });

  root.querySelectorAll("[data-remove]").forEach(button => {
    button.addEventListener("click", () => removeCard(button.dataset.remove));
  });
}

function makeDeck() {
  const result = [];

  for (const [id, quantity] of Object.entries(deck)) {
    const card = getCard(id);

    for (let i = 0; i < quantity; i++) {
      result.push(card);
    }
  }

  return shuffle(result);
}

function makeAIDeck() {
  const pool = allCards.filter(c => c.category !== "Boss");
  const result = [];
  const counts = {};

  while (result.length < MAX_CARDS) {
    const available = pool.filter(c =>
      (counts[c.id] || 0) < MAX_COPIES
    );

    if (!available.length) {
      throw new Error("Not enough cards for an AI deck.");
    }

    let card;

    if (difficulty === "easy") {
      card = available[Math.floor(Math.random() * available.length)];
    } else {
      const bodyguards = available.filter(c =>
        c.category === "Bodyguard"
      );
      const tools = available.filter(c => c.category === "Tool");

      const preferred = difficulty === "hard"
        ? [...bodyguards, ...bodyguards, ...tools]
        : [...bodyguards, ...tools];

      card = preferred.length
        ? preferred[Math.floor(Math.random() * preferred.length)]
        : available[0];
    }

    result.push(card);
    counts[card.id] = (counts[card.id] || 0) + 1;
  }

  return shuffle(result);
}

function createPlayer(bossCard, cards) {
  return {
    boss: bossCard,
    hp: Number(bossCard.boss_hp) || 6,
    deck: cards,
    hand: [],
    field: [],
    discard: [],
    budget: 0,
    spent: 0,
    plays: 0,
    combinedThisTurn: false
  };
}

function draw(player, count = 1) {
  for (let i = 0; i < count; i++) {
    if (player.deck.length) {
      player.hand.push(player.deck.pop());
    }
  }
}

function startTurn(player) {
  player.budget = rollDice();
  player.spent = 0;
  player.plays = 0;
  player.combinedThisTurn = false;
}

function log(message) {
  game.log.unshift(message);
  game.log = game.log.slice(0, 15);
}

function startGame() {
  if (deckSize() !== MAX_CARDS || !boss) return;

  const playerBoss = getCard(boss);
  const aiBosses = allCards.filter(c => c.category === "Boss");
  const computerBoss =
    aiBosses[Math.floor(Math.random() * aiBosses.length)];

  game = {
    player: createPlayer(playerBoss, makeDeck()),
    ai: createPlayer(computerBoss, makeAIDeck()),
    turn: "player",
    turnNumber: 1,
    log: [],
    finished: false
  };

  draw(game.player, 3);
  draw(game.ai, 3);

  startTurn(game.player);
  log("The battle begins!");
  renderBattle();
}

function playCard(index) {
  if (!game || game.finished || game.turn !== "player") return;

  const p = game.player;
  const card = p.hand[index];

  if (!card) return;

  if (p.plays >= MAX_PLAYS) {
    log("You have reached the two-card play limit.");
    renderBattle();
    return;
  }

  if (cost(card) > p.budget - p.spent) {
    log("Not enough dice points to play that card.");
    renderBattle();
    return;
  }

  if (card.category === "Bodyguard" &&
      p.field.length >= MAX_FIELD) {
    log("Your Bodyguard field is full.");
    renderBattle();
    return;
  }

  p.hand.splice(index, 1);
  p.spent += cost(card);
  p.plays++;

  if (card.category === "Bodyguard") {
    p.field.push({
      card,
      power: cardPower(card),
      turnsRemaining: 2,
      attacked: false
    });
    log(`${card.name} entered your field.`);
  } else {
    p.discard.push(card);
    log(`${card.name} was played.`);
  }

  renderBattle();
}

function combineBodyguards() {
  if (!game || game.finished || game.turn !== "player") return;

  const p = game.player;

  if (p.combinedThisTurn) {
    log("You can only combine once per turn.");
    renderBattle();
    return;
  }

  if (p.field.length < 2) {
    log("You need at least two Bodyguards to combine.");
    renderBattle();
    return;
  }

  const first = Number($("#combine-first").value);
  const second = Number($("#combine-second").value);

  if (first === second || !p.field[first] || !p.field[second]) return;

  const a = p.field[first];
  const b = p.field[second];

  const combined = {
    card: a.card,
    power: a.power + b.power,
    turnsRemaining: 2,
    attacked: false,
    combined: true,
    secondCard: b.card.name
  };

  p.field = p.field.filter((_, index) =>
    index !== first && index !== second
  );

  p.field.push(combined);
  p.combinedThisTurn = true;

  log(`${a.card.name} and ${b.card.name} combined into ${combined.power} power.`);
  renderBattle();
}

function attack(attacker, defender, name) {
  if (!attacker.field.length) return;

  const guard = attacker.field.find(g => !g.attacked);

  if (!guard) return;

  guard.attacked = true;

  if (defender.field.length) {
    const target = defender.field[0];

    log(`${name}'s ${guard.card.name} attacked ${target.card.name}.`);

    if (guard.power >= target.power) {
      defender.field.shift();
      log(`${target.card.name} was defeated.`);
    } else {
      target.power -= guard.power;
      log(`${target.card.name} has ${target.power} power remaining.`);
    }
  } else {
    defender.hp--;
    log(`${name} dealt 1 damage to the Boss.`);
  }

  if (defender.hp <= 0) {
    finishGame(name === "YOU" ? "win" : "loss");
  }
}

function aiPlay() {
  const ai = game.ai;

  let safety = 0;

  while (ai.plays < MAX_PLAYS && safety++ < 10) {
    const playable = ai.hand
      .map((card, index) => ({ card, index }))
      .filter(x =>
        cost(x.card) <= ai.budget - ai.spent &&
        (x.card.category !== "Bodyguard" ||
          ai.field.length < MAX_FIELD)
      );

    if (!playable.length) break;

    let choice;

    if (difficulty === "easy") {
      choice = playable[Math.floor(Math.random() * playable.length)];
    } else {
      playable.sort((a, b) => {
        const score = item =>
          item.card.category === "Bodyguard"
            ? cardPower(item.card)
            : 0;
        return score(b) - score(a);
      });
      choice = playable[0];
    }

    const card = ai.hand.splice(choice.index, 1)[0];

    ai.spent += cost(card);
    ai.plays++;

    if (card.category === "Bodyguard") {
      ai.field.push({
        card,
        power: cardPower(card),
        turnsRemaining: 2,
        attacked: false
      });
    } else {
      ai.discard.push(card);
    }

    log(`AI played ${card.name}.`);
  }

  if (!game.finished) attack(ai, game.player, "AI");
}

function endTurn() {
  if (!game || game.finished || game.turn !== "player") return;

  attack(game.player, game.ai, "YOU");
  if (game.finished) return;

  game.turn = "ai";
  renderBattle();

  setTimeout(() => {
    if (!game || game.finished) return;

    draw(game.ai);
    startTurn(game.ai);
    aiPlay();

    if (game.finished) return;

    game.player.field.forEach(g => {
      g.turnsRemaining--;
      g.attacked = false;
    });

    game.ai.field.forEach(g => {
      g.turnsRemaining--;
      g.attacked = false;
    });

    game.player.field = game.player.field.filter(g =>
      g.turnsRemaining > 0
    );

    game.ai.field = game.ai.field.filter(g =>
      g.turnsRemaining > 0
    );

    game.turn = "player";
    game.turnNumber++;

    draw(game.player);
    startTurn(game.player);
    renderBattle();
  }, 650);
}

async function finishGame(result) {
  if (!game || game.finished) return;

  game.finished = true;
  game.result = result;

  const reward = result === "win" ? 150 : 50;

  renderBattle();

  root.insertAdjacentHTML("beforeend", `
    <section class="practice-result">
      <div class="practice-eyebrow">MATCH COMPLETE</div>
      <h2>${result === "win" ? "VICTORY!" : "DEFEAT!"}</h2>
      <p>${result === "win"
        ? "You defeated the computer."
        : "The computer won this match."}</p>
      <strong>+${reward} COINS</strong>
      <p id="practice-reward-status">Checking your reward...</p>
      <button id="practice-again" class="practice-primary">
        BACK TO DECK BUILDER
      </button>
    </section>
  `);

  $("#practice-again").addEventListener("click", renderBuilder);

  await awardReward(result);
}

async function awardReward(result) {
  if (rewardPending) return;

  rewardPending = true;

  const status = $("#practice-reward-status");

  try {
    const { data, error } = await supabase.rpc(
      "award_practice_reward",
      { p_result: result }
    );

    if (error) throw error;

    if (data?.success === false) {
      throw new Error(data.message || "Reward was not accepted.");
    }

    const { data: wallet, error: walletError } =
      await supabase.rpc("get_or_create_wallet");

    if (walletError) throw walletError;

    const coins = Number(
      typeof wallet === "object" ? wallet?.coins : wallet
    );

    if (Number.isFinite(coins)) {
      document.querySelectorAll("[data-wallet-coins]").forEach(el => {
        el.textContent = coins;
      });
    }

    if (status) status.textContent = "Reward credited successfully!";
  } catch (error) {
    console.error("Practice reward error:", error);

    if (status) {
      status.textContent =
        "Match saved locally, but the Supabase reward function is not configured yet.";
    }
  } finally {
    rewardPending = false;
  }
}

function renderBattle() {
  if (!game) return;

  const p = game.player;
  const ai = game.ai;

  root.innerHTML = `
    <div class="practice-heading">
      <div>
        <div class="practice-eyebrow">LIVE MATCH · ${difficulty.toUpperCase()}</div>
        <h1>THE <span>ARENA</span></h1>
      </div>
      <button id="practice-quit" class="practice-secondary">QUIT</button>
    </div>

    <div class="practice-battle">
      <section class="practice-player">
        <h2>COMPUTER · ${ai.hp} HP</h2>
        ${cardHTML(ai.boss)}
        <div class="practice-field">
          ${ai.field.map(g => `
            <div class="practice-field-card">
              ${cardHTML(g.card)}
              <strong>${g.power} POWER</strong>
            </div>
          `).join("") || "<span>NO BODYGUARDS</span>"}
        </div>
        <p>${ai.hand.length} cards in hand · ${ai.deck.length} in deck</p>
      </section>

      <div class="practice-turn">
        TURN ${game.turnNumber}
        <strong>${game.turn === "player" ? "YOUR TURN" : "AI TURN"}</strong>
      </div>

      <section class="practice-player">
        <h2>YOUR BOSS · ${p.hp} HP</h2>
        ${cardHTML(p.boss)}
        <div class="practice-field">
          ${p.field.map((g, i) => `
            <div class="practice-field-card">
              ${cardHTML(g.card)}
              <strong>${g.power} POWER</strong>
              <small>${g.turnsRemaining} turns remaining</small>
            </div>
          `).join("") || "<span>NO BODYGUARDS</span>"}
        </div>
        <p>${p.hand.length} cards in hand · ${p.deck.length} in deck</p>
      </section>
    </div>

    <div class="practice-budget">
      <div><span>DICE ROLL</span><strong>🎲 ${p.budget}</strong></div>
      <div><span>SPENT</span><strong>${p.spent}/${p.budget}</strong></div>
      <div><span>PLAYS LEFT</span><strong>${MAX_PLAYS - p.plays}</strong></div>
    </div>

    <section class="practice-panel">
      <h2>YOUR HAND</h2>
      <div class="practice-hand">
        ${p.hand.map((card, index) => `
          <button class="practice-hand-card" data-play="${index}"
            ${game.turn !== "player" ? "disabled" : ""}>
            ${cardHTML(card)}
            <span>PLAY · COST ${cost(card)}</span>
          </button>
        `).join("")}
      </div>
    </section>

    <section class="practice-panel">
      <h2>COMBINE BODYGUARDS</h2>
      <p>Combine two of your Bodyguards into one with their power added together.</p>
      <div class="practice-combine">
        <select id="combine-first">
          ${p.field.map((g, i) =>
            `<option value="${i}">${esc(g.card.name)} · ${g.power}</option>`
          ).join("")}
        </select>
        <select id="combine-second">
          ${p.field.map((g, i) =>
            `<option value="${i}">${esc(g.card.name)} · ${g.power}</option>`
          ).join("")}
        </select>
        <button id="practice-combine"
          ${game.turn !== "player" || p.field.length < 2 || p.combinedThisTurn ? "disabled" : ""}>
          COMBINE
        </button>
      </div>
    </section>

    <button id="practice-end-turn" class="practice-primary"
      ${game.turn !== "player" ? "disabled" : ""}>
      END TURN →
    </button>

    <section class="practice-panel">
      <h2>BATTLE LOG</h2>
      <div class="practice-log">
        ${game.log.map(line => `<p>${esc(line)}</p>`).join("")}
      </div>
    </section>
  `;

  root.querySelectorAll("[data-play]").forEach(button => {
    button.addEventListener("click", () =>
      playCard(Number(button.dataset.play))
    );
  });

  $("#practice-end-turn").addEventListener("click", endTurn);
  $("#practice-combine").addEventListener("click", combineBodyguards);

  $("#practice-quit").addEventListener("click", () => {
    if (confirm("Leave this match?")) {
      game = null;
      renderBuilder();
    }
  });
}

async function openPractice() {
  if (initialized) {
    game ? renderBattle() : renderBuilder();
    return;
  }

  root.innerHTML = "<p>Loading Practice Mode...</p>";

  try {
    await loadCards();
    initialized = true;
    renderBuilder();
  } catch (error) {
    console.error(error);
    root.innerHTML = `
      <section class="practice-panel">
        <h2>Could not load cards</h2>
        <p>${esc(error.message)}</p>
        <button id="practice-retry" class="practice-primary">RETRY</button>
      </section>
    `;

    $("#practice-retry").addEventListener("click", () => {
      initialized = false;
      openPractice();
    });
  }
}

document.querySelectorAll(".nav-button[data-page='practice']")
  .forEach(button => {
    button.addEventListener("click", openPractice);
  });
