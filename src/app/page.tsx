import { MapView } from "@/components/MapView";

export default function Home() {
  return (
    <main className="relative h-dvh w-full overflow-hidden">
      <MapView apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? ""} />
    </main>
  );
}
