import { useCallback, useEffect, useState } from "react";

/**
 * Remembers whether a page's side-detail drawer was explicitly closed via its X button
 * across route switches within the current browser session.
 */
export default function usePersistedDetailClosed(pageKey, user) {
  const storageKey = `${pageKey}DetailClosed_${user?.username || "anon"}_${user?.role || "role"}`;
  const [detailClosed, setDetailClosedState] = useState(() => {
    try {
      return sessionStorage.getItem(storageKey) === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      setDetailClosedState(sessionStorage.getItem(storageKey) === "true");
    } catch {
      setDetailClosedState(false);
    }
  }, [storageKey]);

  const setDetailClosed = useCallback(
    (closed) => {
      setDetailClosedState(closed);
      try {
        if (closed) sessionStorage.setItem(storageKey, "true");
        else sessionStorage.removeItem(storageKey);
      } catch {}
    },
    [storageKey]
  );

  return [detailClosed, setDetailClosed];
}
