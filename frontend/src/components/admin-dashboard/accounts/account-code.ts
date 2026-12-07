import type { AccountKind } from "@/lib/admin-api";

// A readable ID such as T-0007 for a tourist or P-0012 for a provider.
export const accountCode = (kind: AccountKind, id: number) => `${kind === "tourists" ? "T" : "P"}-${String(id).padStart(4, "0")}`;
