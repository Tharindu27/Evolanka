"use client";

import AccountsManager from "../accounts/AccountsManager";

// Registered tourist accounts, loaded from the backend.
export default function TouristsManager() {
  return <AccountsManager kind="tourists" />;
}
