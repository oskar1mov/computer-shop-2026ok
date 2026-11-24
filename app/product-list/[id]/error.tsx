"use client";

import Link from "next/link";
import { useEffect } from "react";

// Awaria odczytu szczegółów (np. błąd repozytorium) - to NIE jest brak produktu.
// Użytkownik nie widzi szczegółów błędu serwera; w produkcji error.message jest
// zastąpiony ogólnym komunikatem, a digest pozwala znaleźć wpis w logu serwera.
export default function ProductDetailsError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("Błąd wczytywania szczegółów produktu:", error);
  }, [error]);

  return (
    <div className="error">
      <h1>Nie udało się wczytać produktu</h1>
      <p>Wystąpił błąd po stronie serwera. Spróbuj ponownie za chwilę.</p>
      {error.digest && (
        <p className="error-digest">
          Identyfikator błędu: <code>{error.digest}</code>
        </p>
      )}
      <button type="button" onClick={() => retry()}>
        Spróbuj ponownie
      </button>
      <p>
        <Link href="/product-list">Wróć do katalogu</Link>
      </p>
    </div>
  );
}
