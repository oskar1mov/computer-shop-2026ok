import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "O projekcie",
};

export default function AboutPage() {
  return (
    <div className="placeholder">
      <h1>O sklepie i projekcie</h1>
      <p>
        Sklep komputerowy to projekt rozwijany w ramach kolejnych laboratoriów
        przedmiotu Programowanie back-end na Politechnice Krakowskiej. Celem
        laboratorium 6 jest zbudowanie podstawy aplikacji w Next.js: routingu,
        wspólnego układu strony, odseparowanego od widoku źródła danych
        oraz obsługi sytuacji brzegowych (pusty wynik, nieznany adres, awaria).
      </p>
      <p>
        Katalog produktów korzysta z deterministycznie wygenerowanego zbioru
        danych (100 pozycji) zgodnego z kontraktem z instrukcji laboratoryjnej.
        Koszyk i historia zamówień zostaną zaimplementowane w kolejnych
        laboratoriach.
      </p>
      <p>Autor: Oskar Karimov, kierunek Informatyka Stosowana, grupa 14K1.</p>
    </div>
  );
}
