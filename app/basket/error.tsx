"use client";

// Awaria odczytu koszyka: bezpieczny komunikat, bez treści błędu bazy.
export default function BasketError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <div className="error" role="alert">
      <h1>Nie udało się wczytać koszyka</h1>
      <p>Twoje dane nie zostały usunięte. Spróbuj ponownie za chwilę.</p>
      {error.digest && <p>Kod błędu: {error.digest}</p>}
      <button type="button" onClick={() => retry()}>
        Spróbuj ponownie
      </button>
    </div>
  );
}
