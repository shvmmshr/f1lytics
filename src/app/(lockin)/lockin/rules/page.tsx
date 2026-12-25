import Link from "next/link";
import { GameHeader } from "@/components/lockin/game-header";
import styles from "@/components/lockin/game.module.css";
import { ScoringGuide } from "@/components/lockin/scoring-guide";
import { SectionHeader } from "@/components/shared/broadcast";
import { maxPoints } from "@/lib/lockin/scoring";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata = createPageMetadata({
  title: "Lock In rules and scoring",
  description: "How Lock In is scored, when calls close and how ties are broken. Free to play, with no betting, entry fees or prizes.",
  path: "/lockin/rules",
});

const RULES = [
  { title: "When calls close", text: ["Calls close when Grand Prix qualifying starts, or sprint qualifying on a sprint weekend. Only a card saved to your account before then counts. A draft or a practice card is not an entry.", "One round is open at a time. The next one opens when the current one closes."] },
  { title: "How results settle", text: ["Scores come from the published classification, usually within a few hours of the flag. A result that is not published yet is left unscored, never counted as zero.", "In a round, the closest winning margin breaks a tie, then exact calls. Over the season it is exact calls, then who joined first."] },
  { title: "No money, no prizes", text: ["Lock In is free. There are no bets, entry fees, deposits, prize pools or prizes of any kind. Points cannot be bought, sold or redeemed.", "Do not use a league to take wagers, collect money or promise rewards. Gambling promotions are not allowed."] },
  { title: "Fair play", text: ["One account per person. Do not impersonate anyone, automate entries or abuse other players."] },
] as const;

export default function RulesPage() {
  return (
    <div className={styles.shell}>
      <GameHeader label="Rules" meta={`${RULES.length + 1} sections · up to ${maxPoints(false)} points a weekend · ${maxPoints(true)} with a sprint · free to play`} title="Rules and scoring" />
      <div className={`${styles.split} ${styles.even} mt-7`}>
        <ScoringGuide />
        <div className={styles.rules}>
          {RULES.map((rule) => (
            <section key={rule.title} className={styles.rule}>
              <SectionHeader label={rule.title} />
              {rule.text.map((paragraph) => <p key={paragraph} className={styles.text}>{paragraph}</p>)}
            </section>
          ))}
          <section className={styles.rule}>
            <SectionHeader label="Report a problem" />
            <p className={styles.text}>Open a request on GitHub with the page and a short description. Requests are public, so leave out personal details. The <Link href="/privacy" className="underline underline-offset-4">privacy notice</Link> covers what the game stores.</p>
            <a href="https://github.com/shvmmshr/f1lytics/issues/new?title=Lock%20In%20support" target="_blank" rel="noopener noreferrer" className={`${styles.secondary} mt-5`}>Report on GitHub</a>
          </section>
        </div>
      </div>
    </div>
  );
}
