import TracesMap from '@/components/Map';

export default function Home() {
  return (
    <main className="relative w-full h-[100dvh] overflow-hidden bg-black text-white">
      {/* Background Map Layer */}
      <TracesMap />

      {/* Floating UI Overlay Example */}
      <div className="absolute top-8 left-8 z-10 pointer-events-none">
        <h1 className="text-4xl font-light tracking-widest text-white/90">
          TRACES
        </h1>
        <p className="text-sm text-white/50 mt-2 font-mono">
          THE GEOGRAPHY OF MEMORIES
        </p>
      </div>
    </main>
  );
}
