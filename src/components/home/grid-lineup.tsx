import Image from "next/image";
import Link from "next/link";
import { getDriversByTeam } from "@/lib/constants/drivers";
import { getTeams } from "@/lib/constants/teams";
import { CURRENT_SEASON } from "@/lib/season";
import { SectionHeader } from "@/components/shared/broadcast";
import styles from "./home.module.css";

/** Every team and its two drivers. A team opens up on hover or keyboard focus. */
export function GridLineup() {
  return (
    <section className={styles.section} aria-label="Eleven teams, twenty-two seats">
      <div className={styles.inner}>
        <SectionHeader label="Eleven teams, twenty-two seats" right={<span className={styles.meta}>{CURRENT_SEASON} entry list</span>} />
        <p className={styles.lede} style={{ marginTop: 0 }}>The {CURRENT_SEASON} entry list. Nobody runs number 1 this year: Kimi Antonelli keeps 12, and Lando Norris goes back to 4.</p>
        <div className={styles.lineup}>
          {Object.values(getTeams(CURRENT_SEASON)).map((team) => {
            const drivers = getDriversByTeam(team.id, CURRENT_SEASON);
            return (
              <div key={team.id} className={styles.teamRow} style={{ "--team": team.color } as React.CSSProperties}>
                <div className={styles.portraits} aria-hidden>
                  {drivers.map((driver) => <Image key={driver.id} src={driver.image} alt="" width={230} height={661} />)}
                </div>
                <div className={styles.teamBody}>
                  <Link href={`/teams/${team.slug}`} className={`${styles.teamName} block`}>{team.name}</Link>
                  <div className={styles.teamDrivers}>
                    {drivers.map((driver) => (
                      <Link key={driver.id} href={`/drivers/${driver.slug}`} className={styles.teamDriver}>
                        <small>{driver.number}</small>{driver.lastName}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
