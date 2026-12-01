/** Snip's mascot: a pair of scissors with a face on the pivot. */
export const Mascot = ({ className, mood = 'happy' }: { className?: string; mood?: 'happy' | 'wow' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <g strokeLinecap="round">
      <path d="M30 34 L12 6" stroke="var(--paper)" strokeWidth="7" />
      <path d="M34 34 L52 6" stroke="var(--paper)" strokeWidth="7" />
      <path d="M12 6 L20 18" stroke="var(--paper-edge)" strokeWidth="2" />
      <path d="M52 6 L44 18" stroke="var(--paper-edge)" strokeWidth="2" />
      <circle cx="20" cy="50" r="9" fill="none" stroke="var(--accent)" strokeWidth="5" />
      <circle cx="44" cy="50" r="9" fill="none" stroke="var(--accent)" strokeWidth="5" />
      <path d="M28 38 L23 43 M36 38 L41 43" stroke="var(--accent)" strokeWidth="5" />
    </g>
    <circle cx="32" cy="34" r="9" fill="var(--accent)" />
    <circle cx="29" cy="32.5" r="1.6" fill="#0e1a2b" />
    <circle cx="35" cy="32.5" r="1.6" fill="#0e1a2b" />
    {mood === 'wow' ? (
      <circle cx="32" cy="37.5" r="1.8" fill="#0e1a2b" />
    ) : (
      <path d="M29 36.5 Q32 39.5 35 36.5" stroke="#0e1a2b" strokeWidth="1.5" fill="none" strokeLinecap="round" />
    )}
  </svg>
);
