
import { supabase } from "./supabase.js";

const authScreen = document.getElementById("auth-screen");
const dashboard = document.getElementById("dashboard");
const authForm = document.getElementById("auth-form");
const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const authSubmit = document.getElementById("auth-submit");
const authMessage = document.getElementById("auth-message");
const loginTab = document.getElementById("login-tab");
const signupTab = document.getElementById("signup-tab");

let currentMode = "login";
let currentUserId = null;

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

  authSubmit.textContent = isSignup ? "CREATE ACCOUNT" : "LOG IN";
  passwordInput.autocomplete = isSignup
    ? "new-password"
    : "current-password";

  showMessage("");
}

function showLogin() {
  currentUserId = null;
  dashboard.classList.add("hidden");
  authScreen.classList.remove("hidden");
  document.getElementById("header-status").textContent = "PLAYER ARENA";
}

async function showDashboard(user) {
  if (!user || currentUserId === user.id) return;

  currentUserId = user.id;

  const { data, error } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    console.error("Profile loading error:", error);
  }

  // Check that the player hasn't logged out while the profile loaded
  const { data: sessionData } = await supabase.auth.getSession();

  if (sessionData.session?.user?.id !== user.id) return;

  const username =
    data?.username ||
    user.user_metadata?.username ||
    "PLAYER";

  document.getElementById("player-name").textContent =
    username.toUpperCase();

  document.getElementById("player-id").textContent = user.id;
  document.getElementById("header-status").textContent = "CONNECTED";

  authScreen.classList.add("hidden");
  dashboard.classList.remove("hidden");
}

loginTab.addEventListener("click", () => setMode("login"));
signupTab.addEventListener("click", () => setMode("signup"));

authForm.addEventListener("submit", async (event) => {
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
    showMessage("Your password must be at least 8 characters.", true);
    return;
  }

  authSubmit.disabled = true;
  authSubmit.textContent =
    currentMode === "signup" ? "CREATING ACCOUNT..." : "LOGGING IN...";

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
      const { data, error } = await supabase.auth.signInWithPassword({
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
      currentMode === "signup" ? "CREATE ACCOUNT" : "LOG IN";
  }
});

document.getElementById("logout-button").addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();

  if (error) {
    showMessage(error.message, true);
    return;
  }

  passwordInput.value = "";
  showLogin();
  setMode("login");
});

supabase.auth.onAuthStateChange((event, session) => {
  if (session?.user) {
    // Defer Supabase requests until after the auth callback finishes
    setTimeout(() => showDashboard(session.user), 0);
  } else {
    showLogin();
  }
});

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

