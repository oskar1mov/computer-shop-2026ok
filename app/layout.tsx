import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Sklep komputerowy",
    template: "%s | Sklep komputerowy",
  },
  description:
    "Projekt zaliczeniowy z przedmiotu Programowanie back-end (lab. 6) - Politechnika Krakowska.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pl">
      <body>
        <div id="page">
          <header id="main-header">
            <div id="logo">
              <Link href="/">
                <img src="/pk-logo.svg" alt="" width={32} height={32} />
                Sklep komputerowy
              </Link>
            </div>
            <nav aria-label="Nawigacja główna">
              <ul>
                <li>
                  <Link href="/">Start</Link>
                </li>
                <li>
                  <Link href="/product-list">Produkty</Link>
                </li>
                <li>
                  <Link href="/basket">Koszyk</Link>
                </li>
                <li>
                  <Link href="/order-history">Historia zamówień</Link>
                </li>
                <li>
                  <Link href="/about">O projekcie</Link>
                </li>
              </ul>
            </nav>
          </header>
          <main>{children}</main>
        </div>
        <footer id="main-footer">
          &copy; {new Date().getFullYear()} Oskar Karimov - Politechnika Krakowska,
          Programowanie back-end, laboratorium 6
        </footer>
      </body>
    </html>
  );
}
