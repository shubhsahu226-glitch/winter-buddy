import { useMemo } from 'react';

export default function FogBackdrop() {
  const flakes = useMemo(() => {
    return Array.from({ length: 28 }, (_, i) => {
      const size = 2 + (i % 4) * 1.1;
      return {
        id: i,
        left: `${(i * 3.7 + (i % 5) * 2.1) % 100}%`,
        size: `${size}px`,
        duration: `${11 + (i % 9) * 2.2}s`,
        delay: `-${(i * 1.9) % 18}s`,
        opacity: 0.25 + (i % 5) * 0.12,
      };
    });
  }, []);

  return (
    <div className="wb-backdrop" aria-hidden="true">
      <div className="wb-orb wb-orb-1" />
      <div className="wb-orb wb-orb-2" />
      <div className="wb-orb wb-orb-3" />
      <div className="wb-fog" />
      <div className="wb-snow-layer">
        {flakes.map((f) => (
          <span
            key={f.id}
            className="wb-flake"
            style={{
              left: f.left,
              width: f.size,
              height: f.size,
              animationDuration: f.duration,
              animationDelay: f.delay,
              opacity: f.opacity,
            }}
          />
        ))}
      </div>
    </div>
  );
}
