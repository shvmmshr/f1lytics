"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth/client";
import styles from "./game.module.css";

const CONSENT_KEY = "lockin-consent";

type FormState = { kind: "idle" | "busy" | "sent" } | { kind: "error"; message: string };

interface SignInFormProps {
  googleEnabled: boolean;
  magicLinkEnabled: boolean;
  /** Path to return to after sign-in. */
  next: string;
}

export function SignInForm({ googleEnabled, magicLinkEnabled, next }: SignInFormProps) {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<FormState>({ kind: "idle" });

  const rememberConsent = () => {
    try {
      localStorage.setItem(CONSENT_KEY, consent ? "yes" : "no");
    } catch {
      /* ignore */
    }
  };

  const google = async () => {
    setState({ kind: "busy" });
    rememberConsent();
    // On success the browser leaves for Google, so only a failure comes back here.
    const started = await authClient.signIn.social({ provider: "google", callbackURL: next }).then(({ error }) => !error, () => false);
    if (!started) setState({ kind: "error", message: "Google sign-in did not start. Try again." });
  };

  const magic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setState({ kind: "error", message: "Enter a valid email address." });
      return;
    }
    setState({ kind: "busy" });
    rememberConsent();
    try {
      const { error } = await authClient.signIn.magicLink({ email, callbackURL: next, newUserCallbackURL: next });
      if (!error) setState({ kind: "sent" });
      else setState({ kind: "error", message: error.status === 429 ? "Too many attempts. Wait a minute and try again." : "Could not send the link. Check the address and try again." });
    } catch {
      setState({ kind: "error", message: "Network problem. Check your connection and try again." });
    }
  };

  if (state.kind === "sent") {
    return (
      <div role="status" className={styles.panel}>
        <div className={styles.panelHead}><span>Link sent</span><span>Lasts 15 minutes</span></div>
        <h2 className={styles.panelTitle}>Check your email</h2>
        <p className="mt-4 leading-relaxed text-text-secondary">We sent a link to <strong className="break-all text-text-primary">{email}</strong>. It works once and lasts 15 minutes. You can close this tab.</p>
        <button type="button" onClick={() => setState({ kind: "idle" })} className={`${styles.secondary} mt-6`}>Use another address</button>
      </div>
    );
  }

  if (!googleEnabled && !magicLinkEnabled) {
    return <p className={`${styles.panel} leading-relaxed text-text-secondary`}>Sign-in is being set up. Your calls stay on this device until it is ready.</p>;
  }

  return (
    <div className={`${styles.panel} ${styles.form}`}>
      <div className={styles.panelHead}><h2>Sign in</h2><span>No password</span></div>
      {googleEnabled && <button type="button" onClick={google} disabled={state.kind === "busy"} className={`${styles.plate} w-full`}>Continue with Google</button>}
      {magicLinkEnabled && (
        <form onSubmit={magic} className={`${styles.form} w-full`}>
          <label className={styles.field}>
            {googleEnabled ? "Or use your email" : "Email"}
            <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={styles.input} />
          </label>
          <button type="submit" disabled={state.kind === "busy"} className={`${styles.primary} w-full`}>{state.kind === "busy" ? "One moment" : "Email me a sign-in link"}</button>
        </form>
      )}
      <label className={styles.check}>
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>Email me a short race weekend briefing and Lock In reminders. Unsubscribe any time.</span>
      </label>
      <p className={styles.formStatus} data-error="true" role="status">{state.kind === "error" ? state.message : ""}</p>
      <p className={styles.small}>By continuing you accept that F1lytics stores your email, a display name and your calls. See the <a href="/privacy" className={styles.link}>privacy notice</a>.</p>
    </div>
  );
}
