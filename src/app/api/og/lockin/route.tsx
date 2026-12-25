import { F1 } from "@/components/shared/broadcast";
import { env } from "@/lib/env";
import { driverById, labelForDriverId } from "@/lib/lockin/board-data";
import { getShare, type ShareRow } from "@/lib/lockin/queries";
import { getRoundByDate, type Round } from "@/lib/lockin/rounds";
import type { PickScore, Stamp } from "@/lib/lockin/scoring";
import { loadSocialPicture } from "@/lib/seo/social-assets";
import { cleanSocialText, shortRaceName } from "@/lib/seo/social-card";
import { PlayerStage, renderSocialImage, respondWithCard, type PodiumStep } from "@/lib/seo/social-image";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VERDICTS: Record<Stamp, { text: string; color: string } | undefined> = {
  hit: { text: "Called it", color: F1.green },
  close: { text: "Close", color: F1.amber },
  miss: { text: "Missed", color: F1.fg2 },
  pending: undefined,
};

async function podiumStep(place: PodiumStep["place"], driverId: string, score: PickScore | undefined): Promise<PodiumStep> {
  const driver = driverById(driverId);
  return {
    place,
    name: driver?.lastName ?? labelForDriverId(driverId),
    color: driver?.color ?? F1.fg3,
    picture: await loadSocialPicture(driverId),
    verdict: score && VERDICTS[score.stamp],
  };
}

function otherCall(label: string, driverId: string, score: PickScore | null | undefined): string {
  const name = driverById(driverId)?.lastName ?? labelForDriverId(driverId);
  const verdict = score && VERDICTS[score.stamp];
  return verdict ? `${label}: ${name}, ${verdict.text.toLowerCase()}` : `${label}: ${name}`;
}

function resultLine(share: ShareRow): string {
  if (!share.score) return share.result.raceSettled ? "Not scored" : "Locked in";
  const { points, rank, players } = share.score;
  const total = `${points} ${points === 1 ? "point" : "points"}`;
  if (!rank) return total;
  return players ? `${total}, ${rank} of ${players}` : `${total}, rank ${rank}`;
}

async function playerStage(share: ShareRow, round: Round) {
  const { picks, score } = share;
  const podium = await Promise.all([
    podiumStep(1, picks.p1, score?.breakdown.p1),
    podiumStep(2, picks.p2, score?.breakdown.p2),
    podiumStep(3, picks.p3, score?.breakdown.p3),
  ]);
  const others = [
    otherCall("Pole", picks.pole, score?.breakdown.pole),
    otherCall("Fastest lap", picks.fastestLap, score?.breakdown.fastestLap),
  ];
  if (round.isSprint && picks.sprintWinner) others.push(otherCall("Sprint", picks.sprintWinner, score?.breakdown.sprintWinner));
  return <PlayerStage player={cleanSocialText(share.displayName, 24) || "A player"} race={shortRaceName(round.fullName)} result={resultLine(share)} others={others} podium={podium} />;
}

/** Share card for one player's round. Cached briefly; results change once. */
export async function GET(request: Request) {
  const shareId = new URL(request.url).searchParams.get("share") ?? "";
  const share = env.lockInEnabled && shareId
    ? await getShare(shareId).catch((error: unknown) => {
        console.warn("[f1lytics] share card lookup failed:", error instanceof Error ? error.name : "unknown error");
        return null;
      })
    : null;
  const round = share ? getRoundByDate(share.raceDate) : undefined;
  if (!share || !round) return renderSocialImage({ path: "/lockin" });
  return respondWithCard(await playerStage(share, round), {
    note: "Lock In, a free predictions game",
    cacheControl: "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
  });
}
