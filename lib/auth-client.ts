"use client";

// Klient Better Auth w przeglądarce: tylko logowanie, wylogowanie i unieważnianie sesji.
// Endpointy są pod tym samym adresem co strona (/api/auth).
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient();
