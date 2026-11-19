import { useCallback, useRef, useState } from "react";

// Same toast pattern the existing pages use, as a reusable hook
export default function useToast(ms = 2800) {
  const [toast, setToast] = useState(null);
  const timer = useRef();
  const show = useCallback((message, tone = "ok") => {
    setToast({ message, tone });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), ms);
  }, [ms]);
  return [toast, show];
}
