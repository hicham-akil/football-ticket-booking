import { useState, useRef } from "react";
import { errorText } from "../utils/services.js";

export function useAction() {
  const lock = useRef(false);

  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  
  async function run(fn) {
    if (lock.current) return;
    lock.current = true;
    
    setBusy(true);
    setError("");
    try {
      return await fn();
    } 
    catch (e) {
      setError(errorText(e));
    } 
    finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { busy, error, run, setError };
}
