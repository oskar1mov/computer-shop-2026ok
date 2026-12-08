"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

type Outcome = { error: { message?: string } | null };

/** Po sukcesie pełne przeładowanie: nawigacja i chronione widoki czytają sesję od nowa. */
function useAuthAction() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(operation: () => Promise<Outcome>, failure: string, reloadTo?: string) {
    setPending(true);
    setError(null);
    try {
      const { error } = await operation();
      if (error) throw new Error(error.message);
      if (reloadTo) window.location.assign(reloadTo);
    } catch {
      setError(failure);
      setPending(false);
    }
  }

  return { pending, error, run };
}

export function SignInButton() {
  const { pending, error, run } = useAuthAction();
  return (
    <span className="auth-control">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          run(
            // powrót wyłącznie na stałą ścieżkę aplikacji
            () => authClient.signIn.social({ provider: "github", callbackURL: "/basket" }),
            "Logowanie nie powiodło się."
          )
        }
      >
        {pending ? "Przekierowanie..." : "Zaloguj przez GitHub"}
      </button>
      {error && <span role="alert">{error}</span>}
    </span>
  );
}

export function SignOutButton() {
  const { pending, error, run } = useAuthAction();
  return (
    <span className="auth-control">
      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => authClient.signOut(), "Wylogowanie nie powiodło się.", "/basket")}
      >
        {pending ? "Wylogowywanie..." : "Wyloguj"}
      </button>
      {error && <span role="alert">{error}</span>}
    </span>
  );
}

/** Rozszerzenie "Sesje na wielu urządzeniach". */
export function RevokeSessionsButtons() {
  const { pending, error, run } = useAuthAction();

  async function revokeAll(): Promise<Outcome> {
    const result = await authClient.revokeSessions(); // usuwa wszystkie sesje w bazie
    if (!result.error) await authClient.signOut(); // czyści cookie w tej przeglądarce
    return result;
  }

  return (
    <span className="auth-control">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          run(() => authClient.revokeOtherSessions(), "Nie udało się unieważnić sesji.", "/basket")
        }
      >
        Wyloguj inne urządzenia
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => run(revokeAll, "Nie udało się unieważnić sesji.", "/basket")}
      >
        Wyloguj wszystkie urządzenia
      </button>
      {error && <span role="alert">{error}</span>}
    </span>
  );
}
