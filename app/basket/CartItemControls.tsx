"use client";

import { useActionState } from "react";
import { removeItemAction, setQuantityAction } from "./actions";

export default function CartItemControls({
  itemId,
  productName,
  quantity,
}: {
  itemId: number;
  productName: string;
  quantity: number;
}) {
  const [setState, setAction, setting] = useActionState(setQuantityAction, null);
  const [removeState, removeAction, removing] = useActionState(removeItemAction, null);
  const pending = setting || removing;
  const setErrors = setState && !setState.ok ? setState.errors : {};
  const removeErrors = removeState && !removeState.ok ? Object.values(removeState.errors) : [];
  const quantityError = setErrors.quantity;
  const otherErrors = [setErrors.itemId, setErrors.form, ...removeErrors].filter(Boolean);
  const inputId = `quantity-${itemId}`;
  const errorId = `${inputId}-error`;

  return (
    <div className="cart-controls">
      {/* noValidate: komunikaty pochodzą z walidacji serwera */}
      <form action={setAction} noValidate>
        <input type="hidden" name="itemId" value={itemId} />
        <label htmlFor={inputId}>Ilość</label>
        <input
          // po zapisie pole pokazuje wartość z serwera
          key={quantity}
          id={inputId}
          name="quantity"
          type="number"
          inputMode="numeric"
          min={1}
          max={99}
          defaultValue={quantity}
          aria-invalid={quantityError ? true : undefined}
          aria-describedby={errorId}
        />
        <button type="submit" disabled={pending} aria-label={`Zmień ilość: ${productName}`}>
          {setting ? "Zapisywanie..." : "Zmień"}
        </button>
      </form>
      <form action={removeAction}>
        <input type="hidden" name="itemId" value={itemId} />
        <button type="submit" disabled={pending} aria-label={`Usuń: ${productName}`}>
          {removing ? "Usuwanie..." : "Usuń"}
        </button>
      </form>
      <p id={errorId} className="field-error" aria-live="polite">
        {quantityError}
      </p>
      {otherErrors.length > 0 && (
        <p className="field-error" role="alert">
          {otherErrors.join(" ")}
        </p>
      )}
      {setState?.ok && !setting && (
        <p className="field-ok" role="status">
          {setState.message}
        </p>
      )}
    </div>
  );
}
