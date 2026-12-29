export function AstrolabeWatermark() {
  return (
    <svg
      className="astrolabe-watermark"
      viewBox="0 0 420 420"
      fill="none"
      aria-hidden="true"
    >
      <g stroke="#5d9b84" strokeWidth="0.7" opacity="0.22">
        <circle cx="210" cy="210" r="196" strokeDasharray="2 6" />
        <circle cx="210" cy="210" r="162" />
        <circle cx="210" cy="210" r="118" strokeOpacity="0.65" />
        <circle cx="210" cy="210" r="64" strokeDasharray="3 4" />
        <line x1="14" y1="210" x2="406" y2="210" strokeOpacity="0.55" />
        <line x1="210" y1="14" x2="210" y2="406" strokeOpacity="0.55" />
        <line x1="71" y1="71" x2="349" y2="349" strokeOpacity="0.35" />
        <line x1="349" y1="71" x2="71" y2="349" strokeOpacity="0.35" />
      </g>
      <g stroke="#c49a52" strokeWidth="0.75" opacity="0.26">
        <path d="M 62 292 A 168 168 0 0 1 358 292" />
        <path d="M 96 112 A 150 150 0 0 1 324 112" strokeDasharray="2 4" />
        <circle cx="210" cy="210" r="4" fill="#c49a52" fillOpacity="0.4" />
        <line x1="210" y1="210" x2="342" y2="128" />
        <circle cx="342" cy="128" r="2.5" fill="#c49a52" />
      </g>
      {Array.from({ length: 36 }).map((_, i) => {
        const angle = (i * 10 * Math.PI) / 180;
        const r1 = i % 3 === 0 ? 154 : 158;
        const r2 = 166;
        const x1 = 210 + Math.cos(angle) * r1;
        const y1 = 210 + Math.sin(angle) * r1;
        const x2 = 210 + Math.cos(angle) * r2;
        const y2 = 210 + Math.sin(angle) * r2;
        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={i % 9 === 0 ? "#c49a52" : "#5d9b84"}
            strokeWidth={i % 3 === 0 ? "0.9" : "0.5"}
            opacity="0.32"
          />
        );
      })}
    </svg>
  );
}

export function PortraitAvatar({
  name,
  spriteIndex,
  size = 40,
}: {
  name: string;
  spriteIndex: number | null;
  size?: number;
}) {
  if (spriteIndex != null) {
    const col = spriteIndex % 8;
    const row = Math.floor(spriteIndex / 8);
    return (
      <span
        className="sch-avatar sch-avatar-sprite"
        aria-hidden="true"
        style={{
          width: `${size}px`,
          height: `${size}px`,
          backgroundSize: `${size * 8}px auto`,
          backgroundPosition: `${-col * size}px ${-row * size}px`,
        }}
      />
    );
  }
  const parts = name
    .replace(/['"().]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const initials =
    parts.length <= 1
      ? (parts[0] ?? "?").slice(0, 2).toUpperCase()
      : `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return (
    <span
      className="sch-avatar sch-avatar-mono"
      aria-hidden="true"
      style={{ width: `${size}px`, height: `${size}px`, fontSize: `${Math.max(10, Math.round(size * 0.28))}px` }}
    >
      {initials}
    </span>
  );
}
