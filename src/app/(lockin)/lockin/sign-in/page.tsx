import { redirect } from "next/navigation";
import styles from "@/components/lockin/game.module.css";
import { ComingSoon } from "@/components/lockin/coming-soon";
import { SignInForm } from "@/components/lockin/sign-in-form";
import { env } from "@/lib/env";
import { getCurrentUser } from "@/lib/auth/session";
import { safeReturnPath } from "@/lib/lockin/return-path";
import { createPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata = createPageMetadata({
  title: "Sign in to Lock In",
  description: "Sign in with Google or a one-time email link to lock in your F1 calls.",
  path: "/lockin/sign-in",
  noIndex: true,
});

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  if (!env.lockInEnabled) return <ComingSoon />;
  const target = safeReturnPath(next);
  const user = await getCurrentUser();
  if (user) redirect(target);

  return (
    <div className={`${styles.shell} grid items-start gap-12 lg:grid-cols-[1.1fr_1fr]`}>
      <div>
        <h1 className={styles.title}>Make your calls count</h1>
        <p className={styles.lede}>Sign in to enter your card, join leagues and climb the season leaderboard. There is no password to remember, and the calls you have already made stay on this device.</p>
      </div>
      <SignInForm googleEnabled={env.googleEnabled} magicLinkEnabled={env.magicLinkEnabled} next={target} />
    </div>
  );
}
