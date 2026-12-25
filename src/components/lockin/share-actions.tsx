"use client";

import { useState } from "react";
import styles from "./game.module.css";

/** Capabilities are checked on click, so the server and the browser render the same buttons. */
export function ShareActions({ url, text }: { url: string; text: string }) {
  const [message, setMessage] = useState("");
  const copy = async () => {
    try { await navigator.clipboard.writeText(`${text}\n${url}`); setMessage("Copied"); }
    catch { setMessage(`Copying is blocked. Your link is ${url}`); }
  };
  const share = async () => {
    if (typeof navigator.share !== "function") return copy();
    try { await navigator.share({ title: "Lock In", text, url }); }
    catch (error) { if (!(error instanceof Error && error.name === "AbortError")) await copy(); }
  };
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={share} className={styles.secondary}>Share</button>
        <button type="button" onClick={copy} className={styles.secondary}>Copy link</button>
        <a href={`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`} target="_blank" rel="noopener noreferrer" className={styles.secondary}>WhatsApp</a>
        <a href={`https://x.com/intent/post?text=${encodeURIComponent(`${text}\n${url}`)}`} target="_blank" rel="noopener noreferrer" className={styles.secondary}>Post on X</a>
      </div>
      <p className={`${styles.small} mt-2 min-h-6 break-all`} role="status">{message}</p>
    </div>
  );
}
