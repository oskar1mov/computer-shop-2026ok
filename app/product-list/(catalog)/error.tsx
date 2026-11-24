"use client";

import { useEffect } from "react";

// Granica błędu MUSI być komponentem klienckim (dyrektywa "use client" powyżej).
// Nie pokazujemy error.message użytkownikowi - produkcja ogranicza ujawnianie
// szczegółów awarii serwera. `retry()` to aktualne API tej wersji Next.js (16.x) -
// starsze przykłady z dokumentacji używały `reset()`, tutaj prop nazywa się `retry`.
export default function ProductListError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("Błąd renderowania katalogu produktów:", error);
  }, [error]);

  return (
    <div className="error">
      <h1>Coś poszło nie tak</h1>
      <p>Nie udało się wczytać katalogu produktów. Spróbuj ponownie.</p>
      <button type="button" onClick={() => retry()}>
        Spróbuj ponownie
      </button>
    </div>
  );
}
