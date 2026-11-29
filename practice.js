
import { supabase } from "./supabase.js";

const MAX_DECK = 30;
const MAX_COPIES = 4;
const MAX_BODYGUARDS = 3;
const MAX_PLAYS = 2;

let cards = [];
let deck = {};
let selectedBoss = null;
let difficulty = "medium";
let game = null;
let loaded = false;

const root = document.getElementById("practice-root");

const $ = (selector, parent = root) =>
  parent.querySelector(selector);

const shuffle = array => {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

const level = card => Math.max(0, Number(card.level) || 0);
const power = card => Math.max(0, Number(card.power) || 0);

function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
}

function cardHTML(card, extra = "") {
  return `
    <article class="practice-card ${extra}">
      <div class="practice-card-top">
        <span>${safe(card.category)}</span>
        <span>LV ${level(card)}</span>
      </div>
      <div class="practice-card-art">
        ${card.image_url
          ? `<img src="${safe(card.image_url)}" alt="${safe(card.name)}">`
          : `<span>${safe(card.name?.[0] || "?")}</span>`}
      </div>
      <strong>${safe(card.name)}</strong>
      <div class="practice-card-bottom">
        ${card.category === "Boss"
          ? `${Number(card.boss_hp || 6)} HP`
          : card.category === "Tool"
            ? "TOOL"
            : `${power(card)} POWER`}
      </div>
    </article>
  `;
}

async function loadCards() {
  const { data, error } = await supabase
    .from("cards")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) throw error;

  cards = data || [];

  if (!cards.some(card => card.category === "Boss")) {
    throw new Error("No Boss cards were found.");
  }

  if (!cards.some(card => card.category === "Bodyguard")) {
    throw new Error("No Bodyguard cards were found.");
  }
}

function deckCount() {
  return Object.values(deck).reduce((a, b) => a + b, 0);
}

function getCard(id) {
  return cards.find(card => String(card.id) === String(id));
}

function addCard(id) {
  const card = getCard(id);
  if (!card || card.category === "Boss") return;

  if (deckCount() >= MAX_DECK) {
    alert("Your deck already has 30 cards.");
    return;
  }

  if ((deck[id] || 0) >= MAX_COPIES) {
    alert("Maximum 4 copies of each card.");
    return;
  }

  deck[id] = (deck[id] || 0) + 1;
  renderBuilder();
}

function removeCard(id) {
  if (!deck[id]) return;

  deck[id]--;

  if (deck[id] <= 0) delete deck[id];

  renderBuilder();
}

function renderBuilder() {
  const bosses = cards.filter(c => c.category === "Boss");
  const otherCards = cards.filter(c => c.category !== "Boss");

  root.innerHTML = `
    <div class="practice-heading">
      <div>
        <div class="eyebrow">SINGLE PLAYER ARENA</div>
        <h1>PRACTICE <span>MODE</span></h1>
        <p>Build your deck and challenge the AI.</p>
      </div>
      <div class="practice-reward">
        <strong>+150</strong> WIN
        <span>+50 LOSS</span>
      </div>
    </div>

    <section class="practice-panel">
      <h2>01 / CHOOSE YOUR BOSS</h2>
      <div class="practice-boss-grid">
        ${bosses.map(b => `
          <button class="practice-choice ${String(selectedBoss) === String(b.id) ? "selected" : ""}"
            data-boss="${safe(b.id)}">
            ${cardHTML(b)}
            <span>SELECT BOSS</span>
          </button>
        `).join("")}
      </div>
    </section>

    <section class="practice-panel">
      <div class="practice-section-heading">
        <div>
          <h2>02 / BUILD YOUR DECK</h2>
          <p>Choose any cards. Collection ownership does not matter.</p>
        </div>
        <div class="practice-deck-count">
          <strong>${deckCount()}/30</strong>
          <span>CARDS</span>
        </div>
      </div>

      <div class="practice-library">
        ${otherCards.map(card => `
          <div class="practice-library-card">
            ${cardHTML(card)}
            <div class="practice-card-actions">
              <button data-add="${safe(card.id)}">+</button>
              <span>${deck[card.id] || 0}/4</span>
              <button data-remove="${safe(card.id)}">−</button>
            </div>
          </div>
        `).join("")}
      </div>
    </section>

    <section class="practice-panel">
      <h2>03 / CHOOSE YOUR OPPONENT</h2>
      <div class="practice-difficulties">
        ${["easy", "medium", "hard"].map(d => `
          <button data-difficulty="${d}"
            class="${difficulty === d ? "selected" : ""}">
            <strong>${d.toUpperCase()}</strong>
            <span>${
              d === "easy" ? "Casual opponent" :
              d === "medium" ? "Balanced opponent" :
              "Tactical opponent"
            }</span>
          </button>
        `).join("")}
      </div>
      <button id="practice-start" class="primary-button"
        ${deckCount() !== 30 || !selectedBoss ? "disabled" : ""}>
        START PRACTICE BATTLE →
      </button>
      <p class="practice-note">
        One Boss + 30 cards. Maximum 4 copies of each card.
      </p>
    </section>
  `;

  root.querySelectorAll("[data-boss]").forEach(button => {
    button.addEventListener("click", () => {
      selectedBoss = button.dataset.boss;
      renderBuilder();
    });
  });

  root.querySelectorAll("[data-add]").forEach(button => {
    button.addEventListener("click", () => addCard(button.dataset.add));
  });

  root.querySelectorAll("[data-remove]").forEach(button => {
    button.addEventListener("click", () => removeCard(button.dataset.remove));
  });

  root.querySelectorAll("[data-difficulty]").forEach(button => {
    button.addEventListener("click", () => {
      difficulty = button.dataset.difficulty;
      renderBuilder();
    });
  });

  $("#practice-start")?.addEventListener("click", startGame);
}

function buildDeck() {
  const result = [];

  for (const [id, quantity] of Object.entries(deck)) {
    const card = getCard(id);
    for (let i = 0; i < quantity; i++) result.push(card);
  }

  return shuffle(result);
}

function buildAIDeck() {
  const pool = cards.filter(c =>
    c.category !== "Boss"
  );

  const result = [];

  while (result.length < MAX_DECK) {
    const card = pool[Math.floor(Math.random() * pool.length)];
    const count = result.filter(c => String(c.id) === String(card.id)).length;

    if (count < MAX_COPIES) result.push(card);
  }

  return shuffle(result);
}

function draw(player, amount = 1) {
  for (let i = 0; i < amount; i++) {
    if (!player.deck.length) return;
    player.hand.push(player.deck.pop());
  }
}

function createPlayer(boss, cardsInDeck) {
  return {
    boss,
    hp: Number(boss.boss_hp) || 6,
    deck: cardsInDeck,
    hand: [],
    field: [],
    discards: [],
    budget: 0,
    spent: 0,
    plays: 0
  };
}

function rollDice() {
  return Math.floor(Math.random() * 6) + 1;
}

function startTurn(player) {
  player.budget = rollDice();
  player.spent = 0;
  player.plays = 0;
  draw(player);
}

function startGame() {
  if (deckCount() !== MAX_DECK || !selectedBoss) return;

  const boss = getCard(selectedBoss);

  const aiBosses = cards.filter(c => c.category === "Boss");
  const aiBoss = aiBosses[Math.floor(Math.random() * aiBosses.length)];

  game = {
    turn: "player",
    turnNumber: 1,
    log: [],
    finished: false,
    player: createPlayer(boss, buildDeck()),
    ai: createPlayer(aiBoss, buildAIDeck())
  };

  draw(game.player, 3);
  draw(game.ai, 3);

  startTurn(game.player);

  addLog("The battle begins!");
  renderBattle();
}

function addLog(message) {
  if (!game) return;
  game.log.unshift(message);
  game.log = game.log.slice(0, 12);
}

function playCard(index) {
  if (!game || game.finished || game.turn !== "player") return;

  const player = game.player;
  const card = player.hand[index];

  if (!card) return;

  if (player.plays >= MAX_PLAYS) {
    addLog("You have used your two card plays.");
    renderBattle();
    return;
  }

  if (level(card) > player.budget - player.spent) {
    addLog("You do not have enough dice points.");
    renderBattle();
    return;
  }

  if (card.category === "Bodyguard" &&
      player.field.length >= MAX_BODYGUARDS) {
    addLog("Your field is full.");
    renderBattle();
    return;
  }

  player.hand.splice(index, 1);
  player.spent += level(card);
  player.plays++;

  if (card.category === "Bodyguard") {
    player.field.push({
      card,
      power: power(card)
    });
    addLog(`${card.name} entered your field.`);
  } else {
    player.discards.push(card);
    addLog(`${card.name} was played.`);
  }

  renderBattle();
}

function attack(attacker, defender, attackerName) {
  if (attacker.field.length) {
    const guard = attacker.field.shift();

    if (defender.field.length) {
      const target = defender.field[0];

      addLog(`${attackerName}'s ${guard.card.name} attacked ${target.card.name}.`);

      if (guard.power >= target.power) {
        defender.field.shift();
        addLog(`${target.card.name} was defeated.`);
      } else {
        target.power -= guard.power;
        addLog(`${target.card.name} survived with ${target.power} power.`);
      }
    } else {
      defender.hp -= 1;
      addLog(`${attackerName} attacked the opposing Boss!`);
    }
  }

  if (defender.hp <= 0) {
    finishGame(attackerName === "YOU" ? "win" : "loss");
  }
}

function chooseAIPlay(ai) {
  const playable = ai.hand
    .map((card, index) => ({ card, index }))
    .filter(x =>
      level(x.card) <= ai.budget - ai.spent &&
      (x.card.category !== "Bodyguard" ||
       ai.field.length < MAX_BODYGUARDS)
    );

  if (!playable.length) return null;

  if (difficulty === "easy") {
    return playable[Math.floor(Math.random() * playable.length)];
  }

  playable.sort((a, b) => {
    const score = item =>
      item.card.category === "Bodyguard"
        ? power(item.card) * (difficulty === "hard" ? 2 : 1)
        : 1;

    return score(b) - score(a);
  });

  return playable[0];
}

function playAI() {
  const ai = game.ai;

  let safety = 0;

  while (ai.plays < MAX_PLAYS && safety++ < 10) {
    const choice = chooseAIPlay(ai);
    if (!choice) break;

    const card = ai.hand.splice(choice.index, 1)[0];

    ai.spent += level(card);
    ai.plays++;

    if (card.category === "Bodyguard") {
      ai.field.push({ card, power: power(card) });
    } else {
      ai.discards.push(card);
    }

    addLog(`AI played ${card.name}.`);
  }

  if (!game.finished) attack(ai, game.player, "AI");
}

function finishGame(result) {
  if (game.finished) return;

  game.finished = true;
  const reward = result === "win" ? 150 : 50;

  renderBattle();

  const resultTitle = result === "win" ? "VICTORY!" : "DEFEAT!";
  const resultText = result === "win"
    ? "You defeated the AI."
    : "The AI defeated you.";

  root.insertAdjacentHTML("beforeend", `
    <div class="practice-result">
      <div class="eyebrow">MATCH COMPLETE</div>
      <h2>${resultTitle}</h2>
      <p>${resultText}</p>
      <strong>+${reward} COINS</strong>
      <p id="practice-reward-status">Checking reward...</p>
      <button id="practice-again" class="primary-button">
        PLAY AGAIN
      </button>
    </div>
  `);

  $("#practice-again")?.addEventListener("click", renderBuilder);

  awardReward(result);
}

async function awardReward(result) {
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

    if (status) status.textContent = "Coins added to your wallet!";

    const { data: wallet, error: walletError } =
      await supabase.rpc("get_or_create_wallet");

    if (!walletError) {
      const balance = Number(
        typeof wallet === "object" ? wallet?.coins : wallet
      );

      if (Number.isFinite(balance)) {
        document.querySelectorAll(
          "[data-wallet-coins], #wallet-coins, #coin-balance"
        ).forEach(el => el.textContent = balance);
      }
    }
  } catch (error) {
    console.error("Practice reward error:", error);
    if (status) {
      status.textContent =
        "Match complete. Coin rewards need the Supabase reward function.";
    }
  }
}

function endTurn() {
  if (!game || game.finished || game.turn !== "player") return;

  game.turn = "ai";
  renderBattle();

  setTimeout(() => {
    if (!game || game.finished) return;

    startTurn(game.ai);
    playAI();

    if (game.finished) return;

    game.turn = "player";
    game.turnNumber++;

    startTurn(game.player);
    renderBattle();
  }, 650);
}

function renderBattle() {
  const p = game.player;
  const ai = game.ai;

  root.innerHTML = `
    <div class="practice-heading">
      <div>
        <div class="eyebrow">LIVE MATCH · ${difficulty.toUpperCase()} AI</div>
        <h1>THE <span>ARENA</span></h1>
      </div>
      <button id="practice-quit" class="secondary-button">QUIT MATCH</button>
    </div>

    <div class="practice-arena">
      <section class="practice-player">
        <div class="practice-player-title">
          <span>COMPUTER OPPONENT</span>
          <strong>${ai.hp} HP</strong>
        </div>
        ${cardHTML(ai.boss)}
        <div class="practice-field">
          ${ai.field.map(g => cardHTML(g.card)).join("") ||
            '<span class="practice-empty">NO BODYGUARDS</span>'}
        </div>
        <p>${ai.hand.length} cards in hand · ${ai.deck.length} in deck</p>
      </section>

      <div class="practice-turn-info">
        TURN ${game.turnNumber}
        <span>${game.turn === "player" ? "YOUR TURN" : "AI TURN"}</span>
      </div>

      <section class="practice-player">
        <div class="practice-player-title">
          <span>YOUR BOSS</span>
          <strong>${p.hp} HP</strong>
        </div>
        ${cardHTML(p.boss)}
        <div class="practice-field">
          ${p.field.map(g => cardHTML(g.card)).join("") ||
            '<span class="practice-empty">NO BODYGUARDS</span>'}
        </div>
        <p>${p.hand.length} cards in hand · ${p.deck.length} in deck</p>
      </section>
    </div>

    <div class="practice-budget">
      <div>
        <span>DICE ROLL</span>
        <strong>🎲 ${p.budget}</strong>
      </div>
      <div>
        <span>SPENT</span>
        <strong>${p.spent}/${p.budget}</strong>
      </div>
      <div>
        <span>PLAYS LEFT</span>
        <strong>${MAX_PLAYS - p.plays}</strong>
      </div>
    </div>

    <section class="practice-hand">
      <h2>YOUR HAND</h2>
      <div class="practice-hand-grid">
        ${p.hand.map((card, index) => `
          <button class="practice-hand-card" data-play="${index}"
            ${game.turn !== "player" || game.finished ? "disabled" : ""}>
            ${cardHTML(card)}
            <span>PLAY · COST ${level(card)}</span>
          </button>
        `).join("")}
      </div>
    </section>

    <div class="practice-actions">
      <button id="practice-end-turn" class="primary-button"
        ${game.turn !== "player" || game.finished ? "disabled" : ""}>
        END TURN →
      </button>
    </div>

    <section class="practice-panel">
      <h2>BATTLE LOG</h2>
      <div class="practice-log">
        ${game.log.map(line => `<p>${safe(line)}</p>`).join("")}
      </div>
    </section>
  `;

  root.querySelectorAll("[data-play]").forEach(button => {
    button.addEventListener("click", () => {
      playCard(Number(button.dataset.play));
    });
  });

  $("#practice-end-turn")?.addEventListener("click", endTurn);

  $("#practice-quit")?.addEventListener("click", () => {
    if (confirm("Leave this practice match?")) {
      game = null;
      renderBuilder();
    }
  });
}

async function openPractice() {
  if (loaded) {
    renderBuilder();
    return;
  }

  root.innerHTML = '<div class="loading-message">Loading practice arena...</div>';

  try {
    await loadCards();
    loaded = true;
    renderBuilder();
  } catch (error) {
    console.error(error);
    root.innerHTML = `
      <div class="empty-state">
        <h2>Could not load Practice Mode</h2>
        <p>${safe(error.message)}</p>
        <button id="practice-retry" class="primary-button">RETRY</button>
      </div>
    `;
    $("#practice-retry")?.addEventListener("click", () => {
      loaded = false;
      openPractice();
    });
  }
}

document.querySelectorAll(".nav-button").forEach(button => {
  if (button.dataset.page === "practice") {
    button.addEventListener("click", openPractice);
  }
});
