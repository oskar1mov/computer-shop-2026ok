import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";

export const { GET, POST } = toNextJsHandler(auth);

// Lab 10: PrismaPg i pg wymagają Node.js Runtime (domyślny); Edge nie obsługuje sterownika pg.
export const runtime = "nodejs";
