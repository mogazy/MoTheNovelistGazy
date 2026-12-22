import { SurfaceStyle, ThemeMode } from '../types';

interface GlassBackdropProps {
  surfaceStyle: SurfaceStyle;
  theme: ThemeMode;
}

export function GlassBackdrop({ surfaceStyle, theme }: GlassBackdropProps) {
  if (surfaceStyle !== 'glass') return null;

  const palettes: Record<
    ThemeMode,
    { c1: string; c2: string; c3: string; c4: string; c5: string }
  > = {
    bw: {
      c1: 'rgba(99, 102, 241, 0.36)', // soft indigo
      c2: 'rgba(14, 165, 233, 0.32)', // crisp sky cyan
      c3: 'rgba(217, 70, 239, 0.24)', // muted orchid
      c4: 'rgba(245, 158, 11, 0.22)', // warm amber glow
      c5: 'rgba(20, 184, 166, 0.22)', // soft sea teal
    },
    sepia: {
      c1: 'rgba(217, 119, 6, 0.34)', // sunlit amber
      c2: 'rgba(190, 90, 62, 0.26)', // warm terracotta blush
      c3: 'rgba(132, 148, 72, 0.24)', // muted olive sage
      c4: 'rgba(245, 180, 90, 0.26)', // golden honey
      c5: 'rgba(168, 85, 65, 0.2)', // soft cinnamon
    },
    dark: {
      c1: 'rgba(59, 130, 246, 0.36)', // cobalt glow
      c2: 'rgba(139, 92, 246, 0.32)', // deep violet
      c3: 'rgba(20, 184, 166, 0.26)', // calm teal
      c4: 'rgba(236, 72, 153, 0.22)', // muted magenta
      c5: 'rgba(245, 158, 11, 0.18)', // warm gold whisper
    },
  };

  const p = palettes[theme] || palettes.bw;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
    >
      {/* Shape 1: top-right large fluid orb */}
      <div
        className="glass-orb glass-orb-1"
        style={{
          width: '46vw',
          height: '46vw',
          maxWidth: '640px',
          maxHeight: '640px',
          minWidth: '280px',
          minHeight: '280px',
          top: '-10%',
          right: '-8%',
          background: `radial-gradient(circle at 35% 35%, ${p.c1}, transparent 72%)`,
          borderRadius: '62% 38% 46% 54% / 60% 63% 37% 40%',
        }}
      />

      {/* Shape 2: top-left organic cyan/violet wash */}
      <div
        className="glass-orb glass-orb-2"
        style={{
          width: '42vw',
          height: '42vw',
          maxWidth: '580px',
          maxHeight: '580px',
          minWidth: '250px',
          minHeight: '250px',
          top: '14%',
          left: '-10%',
          background: `radial-gradient(circle at 60% 40%, ${p.c2}, transparent 70%)`,
          borderRadius: '44% 56% 65% 35% / 50% 38% 62% 50%',
        }}
      />

      {/* Shape 3: center-right behind writing paper */}
      <div
        className="glass-orb glass-orb-3"
        style={{
          width: '38vw',
          height: '38vw',
          maxWidth: '540px',
          maxHeight: '540px',
          minWidth: '240px',
          minHeight: '240px',
          top: '40%',
          right: '16%',
          background: `radial-gradient(circle at 50% 50%, ${p.c3}, transparent 68%)`,
          borderRadius: '54% 46% 38% 62% / 44% 62% 38% 56%',
        }}
      />

      {/* Shape 4: bottom-left warm accent pool */}
      <div
        className="glass-orb glass-orb-4"
        style={{
          width: '44vw',
          height: '44vw',
          maxWidth: '600px',
          maxHeight: '600px',
          minWidth: '260px',
          minHeight: '260px',
          bottom: '-14%',
          left: '8%',
          background: `radial-gradient(circle at 45% 45%, ${p.c4}, transparent 70%)`,
          borderRadius: '39% 61% 52% 48% / 58% 42% 58% 42%',
        }}
      />

      {/* Shape 5: bottom-right subtle counter-glow */}
      <div
        className="glass-orb glass-orb-5"
        style={{
          width: '34vw',
          height: '34vw',
          maxWidth: '480px',
          maxHeight: '480px',
          minWidth: '220px',
          minHeight: '220px',
          bottom: '4%',
          right: '2%',
          background: `radial-gradient(circle at 50% 50%, ${p.c5}, transparent 72%)`,
          borderRadius: '58% 42% 49% 51% / 40% 56% 44% 60%',
        }}
      />
    </div>
  );
}
