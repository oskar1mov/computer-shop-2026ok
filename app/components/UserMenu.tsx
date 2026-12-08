import { headers } from "next/headers";
import { getCurrentSession } from "@/lib/session";
import { SignInButton, SignOutButton } from "./AuthButtons";

// Komponent serwerowy: do przeglądarki trafia tylko nazwa użytkownika.
export default async function UserMenu() {
  // Poza try: sygnał renderowania dynamicznego nie może zostać przechwycony.
  await headers();
  let session;
  try {
    session = await getCurrentSession();
  } catch (error) {
    console.error("Nie udało się odczytać sesji:", error);
    // Awaria bazy nie może wyłączyć stron publicznych ani udawać wylogowania.
    return <p className="user-menu">Konto chwilowo niedostępne.</p>;
  }

  return (
    <div className="user-menu">
      {session ? (
        <>
          <span>
            Zalogowano: <strong>{session.user.name}</strong>
          </span>
          <SignOutButton />
        </>
      ) : (
        <SignInButton />
      )}
    </div>
  );
}
