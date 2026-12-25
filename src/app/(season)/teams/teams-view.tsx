import Image from "next/image";
import Link from "next/link";
import { PageTransition } from "@/components/layout/page-transition";
import { teamLineup } from "@/components/profile/profile-data";
import styles from "@/components/profile/profile.module.css";
import { teamPaint } from "@/components/profile/team-paint";
import { JsonLd } from "@/components/shared/json-ld";
import { PageHeader } from "@/components/shared/page-header";
import { SeasonNotice } from "@/components/shared/season-notice";
import { getConstructorStandings } from "@/lib/api/jolpica";
import { nowMs } from "@/lib/clock";
import { getDrivers, getTeams } from "@/lib/constants";
import { mapConstructorToTeamId } from "@/lib/constructor-map";
import { seasonPath, type Season } from "@/lib/season";
import { getStatsSeason } from "@/lib/season-state";
import { sectionCopy } from "@/lib/seo/page-copy";
import { createPageMetadata } from "@/lib/seo/metadata";
import { collectionSchema } from "@/lib/seo/schema";

const describe = (season: Season) => `Explore ${season} F1 team lineups, constructor points, race results, engines, bases, team principals, and history.`;

export function teamsMetadata(season: Season) {
  return createPageMetadata({
    ...sectionCopy("teams", season),
    path: seasonPath(season, "/teams"),
  });
}

export async function TeamsView({ season }: { season: Season }) {
  const shown = getStatsSeason(season, nowMs());
  let constructorStandings: Awaited<ReturnType<typeof getConstructorStandings>> = [];
  try {
    constructorStandings = await getConstructorStandings(String(shown));
  } catch (err) {
    console.error("[f1lytics] teams constructor standings fetch failed:", err);
  }

  const standingsByTeam = new Map<string, { position: number; points: number; wins: number }>();

  constructorStandings.forEach((s) => {
    const teamId = mapConstructorToTeamId(s.Constructor.constructorId, s.Constructor.name);
    if (!teamId) return;
    const pos = Number.parseInt(s.position, 10);
    const pts = Number.parseFloat(s.points) || 0;
    const wins = Number.parseInt(s.wins, 10) || 0;
    if (!Number.isNaN(pos)) standingsByTeam.set(teamId, { position: pos, points: pts, wins });
  });

  const sortedTeams = [...Object.values(getTeams(season))].sort((a, b) => {
    const aS = standingsByTeam.get(a.id);
    const bS = standingsByTeam.get(b.id);
    if (aS && bS) return aS.position - bS.position;
    if (aS) return -1;
    if (bS) return 1;
    return 0;
  });

  const maxPoints = Math.max(...sortedTeams.map((t) => standingsByTeam.get(t.id)?.points ?? 0), 1);

  const order = shown === season ? "in championship order" : `in the order they finished ${shown}`;

  return (
    <PageTransition>
      <JsonLd
        data={collectionSchema(
          `${season} F1 teams`,
          describe(season),
          seasonPath(season, "/teams"),
          Object.values(getTeams(season)).map((team) => ({ name: team.name, path: seasonPath(season, `/teams/${team.slug}`) })),
        )}
      />
      <PageHeader
        label="Constructors"
        meta={`${season} season · ${sortedTeams.length} teams · ${getDrivers(season).length} drivers`}
        title="Teams"
        description={`The ${sortedTeams.length} constructors of ${season}, ${order}.`}
      />
      <SeasonNotice season={season} shown={shown} className="px-[var(--page-gutter)] pt-6" />

      <div className={styles.teamGrid}>
        {sortedTeams.map((team, index) => {
          const standing = standingsByTeam.get(team.id);
          const drivers = teamLineup(team, season);
          return (
            <article key={team.id} className={styles.teamCard} style={teamPaint(team.color)}>
              <div className={styles.teamTop}>
                <div className={styles.teamMarks}>
                  <span className={styles.rank}>
                    {standing ? <><span className="sr-only">Position </span>{String(standing.position).padStart(2, "0")}</> : <span aria-hidden>—</span>}
                  </span>
                  <Image src={team.logo} alt="" width={48} height={48} sizes="40px" className={styles.teamLogo} priority={index === 0} />
                </div>
                <p className={styles.teamPoints}>
                  <b>{standing ? standing.points : "—"}</b>
                  <span className={styles.label}>Pts{standing !== undefined && standing.wins > 0 && ` · ${standing.wins} ${standing.wins === 1 ? "win" : "wins"}`}</span>
                </p>
              </div>
              <h2 className={styles.teamName}><Link href={seasonPath(season, `/teams/${team.slug}`)}>{team.name}</Link></h2>
              <p className={styles.label}>{team.engine}</p>
              <div className={styles.meter} aria-hidden><i style={{ width: `${standing ? (standing.points / maxPoints) * 100 : 0}%` }} /></div>
              <div className={styles.chips}>
                {drivers.map((driver) => (
                  <Link key={driver.id} href={seasonPath(season, `/drivers/${driver.slug}`)} className={styles.chip}>
                    <Image src={driver.image} alt="" width={300} height={862} sizes="34px" />
                    <span><b>{driver.lastName}</b>#{driver.number}</span>
                  </Link>
                ))}
              </div>
            </article>
          );
        })}
      </div>
    </PageTransition>
  );
}
