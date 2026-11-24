"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ariaCurrentFor } from "@/lib/nav";

// Mały komponent kliencki: tylko on potrzebuje usePathname. Układ (layout.tsx)
// i katalog pozostają komponentami serwerowymi - nie dodajemy "use client" wyżej.
export default function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const current = ariaCurrentFor(pathname, href);

  return (
    <Link href={href} aria-current={current} className={current ? "nav-active" : undefined}>
      {children}
    </Link>
  );
}
