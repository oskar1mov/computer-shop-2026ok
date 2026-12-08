"use client";

import Link from "next/link";
import { useActionState } from "react";
import { addProductAction } from "@/app/basket/actions";

// Do klienta trafia tylko id, nazwa i informacja o dostępności.
export default function AddToCartButton({
  productId,
  productName,
  available,
}: {
  productId: number;
  productName: string;
  available: boolean;
}) {
  const [state, action, pending] = useActionState(addProductAction, null);
  const errors = state && !state.ok ? Object.values(state.errors) : [];

  return (
    <form action={action} className="add-to-cart">
      <input type="hidden" name="productId" value={productId} />
      <button type="submit" disabled={pending || !available} aria-label={`Dodaj do koszyka: ${productName}`}>
        {pending ? "Dodawanie..." : "Dodaj do koszyka"}
      </button>
      <p aria-live="polite" className={errors.length ? "field-error" : "field-ok"}>
        {errors.length > 0 && errors.join(" ")}
        {state?.ok && (
          <>
            {state.message} <Link href="/basket">Przejdź do koszyka</Link>
          </>
        )}
      </p>
    </form>
  );
}
