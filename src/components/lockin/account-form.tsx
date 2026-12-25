"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { requestLockIn } from "@/lib/lockin/client-request";
import { authClient } from "@/lib/auth/client";
import styles from "./game.module.css";

type FormState = { kind: "idle" | "busy" | "saved" } | { kind: "error"; message: string };

export function AccountForm({ displayName, newsletterOptIn }: { displayName: string; newsletterOptIn: boolean }) {
  const router = useRouter();
  const [name, setName] = useState(displayName);
  const [opt, setOpt] = useState(newsletterOptIn);
  const [state, setState] = useState<FormState>({ kind: "idle" });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setState({ kind: "busy" });
    const result = await requestLockIn("/api/lockin/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: name, newsletterOptIn: opt }),
    }, "Could not save.");
    if (!result.ok) {
      setState({ kind: "error", message: result.error });
      return;
    }
    setState({ kind: "saved" });
    router.refresh();
  };

  const signOut = async () => {
    setState({ kind: "busy" });
    const signedOut = await authClient.signOut().then(({ error }) => !error, () => false);
    if (!signedOut) {
      setState({ kind: "error", message: "You are still signed in. Check your connection and try again." });
      return;
    }
    router.push("/lockin");
    router.refresh();
  };

  return (
    <form onSubmit={save} className={`${styles.panel} ${styles.form}`}>
      <div className={styles.panelHead}><h2>Profile</h2><span>Shown on leaderboards</span></div>
      <label className={styles.field}>
        Display name
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} required autoComplete="nickname" aria-describedby="display-name-help" className={styles.input} />
      </label>
      <p id="display-name-help" className={styles.small}>Everyone sees this on leaderboards and share cards. 2 to 24 letters, digits, spaces or underscores.</p>
      <label className={styles.check}>
        <input type="checkbox" checked={opt} onChange={(e) => setOpt(e.target.checked)} />
        <span>Email me a race weekend briefing and Lock In reminders.</span>
      </label>
      <div className={styles.actions}>
        <button type="submit" disabled={state.kind === "busy"} className={styles.primary}>{state.kind === "busy" ? "One moment" : "Save changes"}</button>
        <button type="button" onClick={signOut} disabled={state.kind === "busy"} className={`${styles.secondary} ${styles.tall}`}>Sign out</button>
      </div>
      <p className={styles.formStatus} data-error={state.kind === "error"} role="status">{state.kind === "saved" ? "Saved." : state.kind === "error" ? state.message : ""}</p>
    </form>
  );
}
