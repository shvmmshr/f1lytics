import Link from "next/link";
import { redirect } from "next/navigation";
import styles from "@/components/lockin/game.module.css";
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
    <div className={`${styles.shell} grid items-start gap-12 lg:grid-cols-[1fr_1.1fr]`}>
      <div>
        <h1 className={`${styles.title} [overflow-wrap:anywhere]`}>{profile?.displayName ?? "Player"}</h1>
        <p className={`${styles.lede} break-words`}>Signed in as <span data-showbug-mask>{user.email}</span></p>
        <p className={`${styles.small} mt-8 max-w-prose`}>
          F1lytics stores your email, display name, calls and league memberships. To delete your account, open an issue on{" "}
          <a href="https://github.com/shvmmshr/f1lytics/issues" target="_blank" rel="noopener noreferrer" className={styles.link}>GitHub</a>. Issues are public, so leave your email out of it. The{" "}
          <Link href="/privacy" className={styles.link}>privacy notice</Link> has the details.
        </p>
      </div>
      <AccountForm displayName={profile?.displayName ?? ""} newsletterOptIn={profile?.newsletterOptIn ?? false} />
    </div>
  );
}
