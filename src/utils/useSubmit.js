import { useState } from "react";

// Runs an async form action with a "busy" flag and hands errors to onError
export default function useSubmit(onError) {
  const [busy, setBusy] = useState(false);
  const run = async (fn) => { setBusy(true); try { await fn(); } catch (err) { onError(err); } finally { setBusy(false); } };
  return [busy, run];
}
