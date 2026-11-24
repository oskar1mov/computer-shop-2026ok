import Link from "next/link";

export default function HomePage() {
  return (
    <div id="home">
      <h1>Sklep komputerowy</h1>
      <p>
        Projekt zaliczeniowy z przedmiotu <strong>Programowanie back-end</strong>,
        laboratorium 6 - podstawy architektury i routingu w Next.js.
      </p>

      <dl className="author-card">
        <dt>Autor</dt>
        <dd>Oskar Karimov</dd>
        <dt>Kierunek</dt>
        <dd>Informatyka Stosowana</dd>
        <dt>Rok akademicki</dt>
        <dd>2026/27</dd>
        <dt>Grupa</dt>
        <dd>14K1</dd>
        <dt>Kontakt</dt>
        <dd>oskar.karimov@student.pk.edu.pl</dd>
        <dt>Uczelnia</dt>
        <dd>Politechnika Krakowska im. Tadeusza Kościuszki</dd>
      </dl>

      <p>
        <Link href="/product-list">Przejdź do katalogu produktów</Link>
      </p>
    </div>
  );
}
