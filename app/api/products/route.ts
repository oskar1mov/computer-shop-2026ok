import { NextResponse } from "next/server";
import { productRepository } from "@/lib/products/repository";
import { PRODUCT_TYPES, type ProductType, type SortOrder } from "@/lib/products/types";

// Rozszerzenie (p. 9 instrukcji): read-only GET /api/products z filtrem kategorii
// i sortowaniem. Strona serwerowa (/product-list) NIE odpytuje tego endpointu -
// obie współdzielą ten sam moduł repozytorium, bez zbędnego żądania HTTP.

function isProductType(value: string): value is ProductType {
  return (PRODUCT_TYPES as readonly string[]).includes(value);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const typeParam = searchParams.get("type");
  if (typeParam !== null && !isProductType(typeParam)) {
    return NextResponse.json(
      { error: `Nieprawidłowa wartość parametru "type". Dozwolone: ${PRODUCT_TYPES.join(", ")}.` },
      { status: 400 }
    );
  }

  const sortParam = searchParams.get("sort");
  if (sortParam !== null && sortParam !== "name" && sortParam !== "newest") {
    return NextResponse.json(
      { error: 'Nieprawidłowa wartość parametru "sort". Dozwolone: name, newest.' },
      { status: 400 }
    );
  }

  try {
    const products = await productRepository.getProducts({
      type: typeParam ?? undefined,
      sort: (sortParam as SortOrder | null) ?? undefined,
    });
    return NextResponse.json(products, { status: 200 });
  } catch (error) {
    // Lab 10: log wskazuje operację i kod błędu (np. ECONNREFUSED, P1001, 53300 = za dużo
    // połączeń), bez adresu bazy i treści SQL. Użytkownik dostaje ogólny komunikat.
    const code = (error as { code?: string }).code ?? (error as Error).name;
    console.error(`[api/products] odczyt katalogu nie powiódł się (code=${code})`);
    return NextResponse.json({ error: "Katalog jest chwilowo niedostępny." }, { status: 503 });
  }
}

// Lab 10: PrismaPg i pg wymagają Node.js Runtime (domyślny); Edge nie obsługuje sterownika pg.
export const runtime = "nodejs";
