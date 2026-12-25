import { Garage } from "@/components/garage/garage";
import { GARAGE_LEGENDS, getGarageLegend } from "@/lib/garage/legends";
import { createPageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ car?: string }> }) {
  const { car: carId } = await searchParams;
  const car = carId ? getGarageLegend(carId) : null;
  return createPageMetadata({
    title: car ? `${car.year} ${car.team} ${car.name} · ${car.driver}` : "Legendary F1 Cars in 3D: RB19, W11, F2004 & More",
    description: car ? car.story : `Explore ${GARAGE_LEGENDS.length} legendary F1 cars in 3D, from Senna’s MP4/4 to Verstappen’s RB19, with Vettel’s RB9, Button’s Brawn and Alonso’s Renault R25.`,
    path: "/garage",
    imageContext: car ? `/garage?car=${car.id}` : "/garage",
  });
}

export default async function GaragePage({ searchParams }: { searchParams: Promise<{ car?: string }> }) {
  const { car } = await searchParams;
  const selected = getGarageLegend(car);
  return (
    <div className="bg-bg-primary text-text-primary">
      <header className="border-b border-line px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
        <h1 className="font-display text-[clamp(44px,7vw,88px)] uppercase leading-[0.95] tracking-tight">Machines that made history</h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-text-secondary sm:text-base">{GARAGE_LEGENDS.length} legendary cars. {new Set(GARAGE_LEGENDS.map((entry) => entry.driver)).size} world champions. Get closer to the machines behind the moments.</p>
      </header>
      <Garage initialCarId={selected.id} />
    </div>
  );
}
