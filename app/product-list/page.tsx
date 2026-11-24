import type { Metadata } from "next";
import Link from "next/link";
import { productRepository } from "@/lib/products/repository";
import { formatPriceZl } from "@/lib/products/format";
import type { SortOrder } from "@/lib/products/types";

export const metadata: Metadata = {
  title: "Produkty",
};

const TYPE_LABELS: Record<string, string> = {
  cpu: "Procesor",
  gpu: "Karta graficzna",
  ram: "Pamięć RAM",
  disk: "Dysk",
};

function isSortOrder(value: unknown): value is SortOrder {
  return value === "name" || value === "newest";
}

export default async function ProductListPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const sortParam = Array.isArray(params.sort) ? params.sort[0] : params.sort;
  const sort: SortOrder = isSortOrder(sortParam) ? sortParam : "name";

  // Rozszerzenie "loading/Suspense" (demo na żądanie, ?slow=1): sztuczne opóźnienie
  // przed odczytem danych, żeby pokazać plik loading.tsx tego segmentu. Bez tego
  // parametru strona działa normalnie, bez opóźnienia.
  if (params.slow !== undefined) {
    await new Promise((resolve) => setTimeout(resolve, 1200));
  }

  const products = await productRepository.getProducts({ sort });

  return (
    <div>
      <h1>Katalog produktów</h1>

      <nav className="product-toolbar" aria-label="Sortowanie">
        <Link href="/product-list?sort=name" className={sort === "name" ? "active" : ""}>
          Nazwa (A-Z)
        </Link>
        <Link href="/product-list?sort=newest" className={sort === "newest" ? "active" : ""}>
          Najnowsze
        </Link>
      </nav>

      {products.length === 0 ? (
        <p>Brak produktów spełniających kryteria.</p>
      ) : (
        <ul className="product-grid">
          {products.map((product) => (
            <li className="product-card" key={product.id}>
              {/* next/image odmawia optymalizacji SVG bez dangerouslyAllowSVG - a ta flaga
                  otwiera dokładnie tę samą klasę podatności (RCE w API optymalizacji obrazów
                  dla SVG), którą świadomie łatamy podbiciem Next.js w tym projekcie (patrz
                  README). Dla lokalnych placeholderów SVG używamy więc zwykłego <img>. */}
              <img
                src={product.image}
                alt={product.name}
                width={120}
                height={120}
                className="product-image"
              />
              <p className="product-type">{TYPE_LABELS[product.type] ?? product.type}</p>
              <h2>{product.name}</h2>
              <p className="product-price">{formatPriceZl(product.price)}</p>
              <p
                className={`product-stock ${product.amount > 0 ? "available" : "unavailable"}`}
              >
                {product.amount > 0 ? `Dostępny (${product.amount} szt.)` : "Niedostępny"}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
