
import { supabase } from "./supabase.js";

let matchmakingInterval = null;
let isChecking = false;

export async function startPracticeMatchmaking(matchFoundCallback) {
    stopPracticeMatchmaking();

    const statusElement = document.getElementById("practice-match-status");

    if (statusElement) {
        statusElement.textContent = "Searching for an opponent...";
    }

    async function checkQueue() {
        if (isChecking) return;

        isChecking = true;

        try {
            const { data, error } = await supabase.rpc(
                "check_practice_matchmaking"
            );

            if (error) throw error;

            if (data.status === "matched") {
                stopPracticeMatchmaking();

                sessionStorage.setItem(
                    "blammo_practice_match",
                    data.match_id
                );

                if (statusElement) {
                    statusElement.textContent =
                        `Opponent found: ${data.opponent_username || "Player"}!`;
                }

                if (typeof matchFoundCallback === "function") {
                    matchFoundCallback(data);
                }

                return;
            }

            if (data.status === "searching") {
                if (statusElement) {
                    statusElement.textContent =
                        "Searching for an opponent...";
                }
            }

            if (data.status === "not_queued") {
                stopPracticeMatchmaking();

                if (statusElement) {
                    statusElement.textContent =
                        "You are no longer in the matchmaking queue.";
                }
            }
        } catch (error) {
            console.error("Practice matchmaking error:", error);

            if (statusElement) {
                statusElement.textContent =
                    "Couldn't check matchmaking. Please try again.";
            }
        } finally {
            isChecking = false;
        }
    }

    await checkQueue();

    matchmakingInterval = setInterval(checkQueue, 3000);
}

export function stopPracticeMatchmaking() {
    if (matchmakingInterval !== null) {
        clearInterval(matchmakingInterval);
        matchmakingInterval = null;
    }
}

export async function cancelPracticeMatchmaking() {
    stopPracticeMatchmaking();

    const { error } = await supabase.rpc("leave_practice_queue");

    if (error) {
        console.error("Could not leave practice queue:", error);
        throw error;
    }

    const statusElement = document.getElementById("practice-match-status");

    if (statusElement) {
        statusElement.textContent = "Matchmaking cancelled.";
    }
}
