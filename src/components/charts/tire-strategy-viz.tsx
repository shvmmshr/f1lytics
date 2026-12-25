import type { OpenF1Stint } from "@/lib/api/types";
import styles from "./tire-strategy.module.css";

interface TireStrategyDriver {
  driverNumber: number;
  label: string;
  /** Team paint for the bar at the left of the row. */
  color?: string;
}

const COMPOUNDS = {
  soft: { name: "Soft", color: "#EF4444" },
  medium: { name: "Medium", color: "#EAB308" },
  hard: { name: "Hard", color: "#F4F4F5" },
  intermediate: { name: "Intermediate", color: "#22C55E" },
  wet: { name: "Wet", color: "#60A5FA" },
} as const;
const UNKNOWN = { name: "Not recorded", color: "#84848F" };

function compoundOf(stint: OpenF1Stint) {
  const name = stint.compound?.toLowerCase().trim();
  return Object.entries(COMPOUNDS).find(([id]) => id === name)?.[1] ?? UNKNOWN;
}

const paint = (color: string) => ({ "--tyre": color }) as React.CSSProperties;

/** One bar per driver, in finishing order: each block is a set of tyres, as long as it lasted. */
export function TireStrategyViz({ stints, drivers }: { stints: readonly OpenF1Stint[]; drivers: readonly TireStrategyDriver[] }) {
  const byDriver = new Map<number, OpenF1Stint[]>();
  for (const stint of stints) byDriver.set(stint.driver_number, [...(byDriver.get(stint.driver_number) ?? []), stint]);
  const classified = drivers.filter((driver) => byDriver.has(driver.driverNumber));
  const others = [...byDriver.keys()].filter((number) => !drivers.some((driver) => driver.driverNumber === number))
    .map((driverNumber): TireStrategyDriver => ({ driverNumber, label: `#${driverNumber}` }));
  const laps = Math.max(1, ...stints.map((stint) => stint.lap_end));
  const used = new Map(stints.map((stint) => [compoundOf(stint).name, compoundOf(stint).color]));

  return (
    <div className={styles.panel}>
      <div className={styles.head}>
        <span className={styles.label}>Stints by driver</span>
        <ul className={styles.key} aria-label="Tyre colours">
          {[...used].map(([name, color]) => <li key={name}><i style={paint(color)} aria-hidden />{name}</li>)}
        </ul>
      </div>
      <ol className={styles.rows}>
        {[...classified, ...others].map((driver) => (
          <li key={driver.driverNumber} className={styles.row} style={driver.color ? { "--team": driver.color } as React.CSSProperties : undefined}>
            <span className={styles.place}>{drivers.indexOf(driver) + 1 || ""}</span>
            <span className={styles.code}>{driver.label}</span>
            <span className={styles.track}>
              {[...(byDriver.get(driver.driverNumber) ?? [])].sort((a, b) => a.stint_number - b.stint_number).map((stint) => {
                const { name, color } = compoundOf(stint);
                const length = Math.max(1, stint.lap_end - stint.lap_start + 1);
                const description = `${name}, laps ${stint.lap_start} to ${stint.lap_end}`;
                return (
                  <span key={stint.stint_number} className={styles.stint} title={description} style={{ ...paint(color), left: `${((stint.lap_start - 1) / laps) * 100}%`, width: `${(length / laps) * 100}%` }}>
                    <span aria-hidden>{length}</span><span className="sr-only">{description}. </span>
                  </span>
                );
              })}
            </span>
          </li>
        ))}
      </ol>
      <p className={styles.scale} aria-hidden><span>Lap 1</span><span>Lap {laps}</span></p>
    </div>
  );
}

