"use client";
/** The browser side of the saved-plans key (see planKey in lib/leadToken). */
const KEY = "mf-plan-key";
export function getPlanKey() {
  try {
    return localStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
}
export function setPlanKey(k?: string | null) {
  if (!k || !/^[A-Za-z0-9]{12,40}$/.test(k)) return;
  try {
    localStorage.setItem(KEY, k);
  } catch {}
}
/** Reads ?p=… (and ?l=…) from an email link, remembers them, and tidies the address bar. */
export function capturePlanParam() {
  const url = new URL(window.location.href);
  const p = url.searchParams.get("p");
  if (!p) return;
  setPlanKey(p);
  url.searchParams.delete("p");
  window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
}
