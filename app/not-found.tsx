import Link from "next/link";

export default function NotFound() {
  return (
    <div className="placeholder">
      <h1>Nie znaleziono strony</h1>
      <p>Pod tym adresem nie ma żadnej zawartości.</p>
      <p>
        <Link href="/">Wróć do strony głównej</Link>
      </p>
    </div>
  );
}
