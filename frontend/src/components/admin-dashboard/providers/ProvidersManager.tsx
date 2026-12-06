"use client";

import AccountsManager from "../accounts/AccountsManager";

// Registered service provider accounts, loaded from the backend.
export default function ProvidersManager() {
  return <AccountsManager kind="providers" />;
}
