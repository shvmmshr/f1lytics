import Link from "next/link";
import { redirect } from "next/navigation";
import styles from "@/components/lockin/game.module.css";
import { GameHeader } from "@/components/lockin/game-header";
import { AccountForm } from "@/components/lockin/account-form";
import { ComingSoon } from "@/components/lockin/coming-soon";
import { env } from "@/lib/env";
import { getCurrentUser } from "@/lib/auth/session";
import { getProfile } from "@/lib/lockin/profile";
import { createPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata = createPageMetadata({
  title: "Your Lock In Account",
  description: "Display name, email preferences and sign-out for Lock In.",
  path: "/lockin/account",
  noIndex: true,
});

export default async function AccountPage() {
  if (!env.lockInEnabled) return <ComingSoon />;
  const user = await getCurrentUser();
  if (!user) redirect("/lockin/sign-in?next=%2Flockin%2Faccount");
  const profile = await getProfile(user.id);

  return (
    <div className={styles.shell}>
      <GameHeader label="Account" meta="Display name · email preferences · sign out" title={profile?.displayName ?? "Player"}>
        <span className="break-words">Signed in as <span data-showbug-mask>{user.email}</span></span>
      </GameHeader>
      <div className={`${styles.split} mt-7`}>
        <AccountForm displayName={profile?.displayName ?? ""} newsletterOptIn={profile?.newsletterOptIn ?? false} />
        <div className={styles.panel}>
          <p className={styles.panelHead}><span>Your data</span></p>
          <p className={`${styles.small} max-w-prose`}>
            F1lytics stores your email, display name, calls and league memberships. To delete your account, open an issue on{" "}
            <a href="https://github.com/shvmmshr/f1lytics/issues" target="_blank" rel="noopener noreferrer" className={styles.link}>GitHub</a>. Issues are public, so leave your email out of it. The{" "}
            <Link href="/privacy" className={styles.link}>privacy notice</Link> has the details.
          </p>
        </div>
      </div>
    </div>
  );
}
