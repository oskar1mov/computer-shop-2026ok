import type { Metadata } from "next";
import Link from "next/link";
import NavLink from "./components/NavLink";
import UserMenu from "./components/UserMenu";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Sklep komputerowy",
    template: "%s | Sklep komputerowy",
  },
  description:
    "Projekt zaliczeniowy z przedmiotu Programowanie back-end (lab. 6-9) - Politechnika Krakowska.",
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
                  <NavLink href="/">Start</NavLink>
                </li>
                <li>
                  <NavLink href="/product-list">Produkty</NavLink>
                </li>
                <li>
                  <NavLink href="/basket">Koszyk</NavLink>
                </li>
                <li>
                  <NavLink href="/order-history">Historia zamówień</NavLink>
                </li>
                <li>
                  <NavLink href="/about">O projekcie</NavLink>
                </li>
              </ul>
            </nav>
            <UserMenu />
          </header>
          <main>{children}</main>
        </div>
        <footer id="main-footer">
          &copy; {new Date().getFullYear()} Oskar Karimov - Politechnika Krakowska,
          Programowanie back-end, laboratoria 6-9
        </footer>
      </body>
    </html>
  );
}
