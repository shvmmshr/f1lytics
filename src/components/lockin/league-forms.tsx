"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { requestLockIn } from "@/lib/lockin/client-request";
import styles from "./game.module.css";

type FormState = { kind: "idle" | "busy" } | { kind: "error"; message: string };

function FormError({ state }: { state: FormState }) {
  return <p className={styles.formStatus} data-error="true" role="status">{state.kind === "error" ? state.message : ""}</p>;
}

const joinPath = (code: string) => `/api/lockin/leagues/${encodeURIComponent(code)}/join`;

export function CreateLeagueForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [state, setState] = useState<FormState>({ kind: "idle" });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState({ kind: "busy" });
    const fallback = "Could not create the league.";
    const result = await requestLockIn<{ code?: string }>("/api/lockin/leagues", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) }, fallback);
    if (!result.ok || !result.data?.code) {
      setState({ kind: "error", message: result.ok ? fallback : result.error });
      return;
    }
    router.push(`/lockin/l/${result.data.code}`);
  };
  return (
    <form onSubmit={submit} className={`${styles.panel} ${styles.form}`}>
      <div className={styles.panelHead}><h2>Start a league</h2><span>Up to 200 players</span></div>
      <label className={styles.field}>
        League name
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Sunday sofa stewards" minLength={3} maxLength={40} required autoComplete="off" aria-describedby="league-name-help" className={styles.input} />
      </label>
      <p id="league-name-help" className={styles.small}>3 to 40 characters. You get a link to share, with room for 200 players.</p>
      <button type="submit" disabled={state.kind === "busy" || name.trim().length < 3} className={styles.primary}>{state.kind === "busy" ? "Creating" : "Create league"}</button>
      <FormError state={state} />
    </form>
  );
}

export function JoinLeagueForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [state, setState] = useState<FormState>({ kind: "idle" });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState({ kind: "busy" });
    const fallback = "Could not join.";
    const result = await requestLockIn<{ code?: string }>(joinPath(code.trim().toUpperCase()), { method: "POST" }, fallback);
    if (!result.ok || !result.data?.code) {
      setState({ kind: "error", message: result.ok ? fallback : result.error });
      return;
    }
    router.push(`/lockin/l/${result.data.code}`);
  };
  return (
    <form onSubmit={submit} className={`${styles.panel} ${styles.form}`}>
      <div className={styles.panelHead}><h2>Join with a code</h2><span>8 characters</span></div>
      <label className={styles.field}>
        League code
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="8 characters" maxLength={12} required autoComplete="off" autoCapitalize="characters" spellCheck={false} className={`${styles.input} ${styles.codeInput}`} />
      </label>
      <button type="submit" disabled={state.kind === "busy" || code.trim().length < 8} className={styles.plate}>{state.kind === "busy" ? "Joining" : "Join league"}</button>
      <FormError state={state} />
    </form>
  );
}

export function JoinLeagueButton({ code }: { code: string }) {
  const router = useRouter();
  const [state, setState] = useState<FormState>({ kind: "idle" });
  const join = async () => {
    setState({ kind: "busy" });
    const result = await requestLockIn(joinPath(code), { method: "POST" }, "Could not join.");
    if (!result.ok) {
      setState({ kind: "error", message: result.error });
      return;
    }
    router.refresh();
  };
  return (
    <div>
      <button type="button" onClick={join} disabled={state.kind === "busy"} className={styles.primary}>{state.kind === "busy" ? "Joining" : "Join this league"}</button>
      <FormError state={state} />
    </div>
  );
}
