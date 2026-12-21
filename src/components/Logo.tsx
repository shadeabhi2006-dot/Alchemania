export function LogoMark({ size = 32, spin = false }: { size?: number; spin?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
      <g fill="none" strokeLinejoin="round" className={spin ? 'origin-center animate-spin-slow' : ''} style={{ transformBox: 'fill-box' }}>
        <circle cx="32" cy="32" r="29" stroke="#8a6fd1" strokeOpacity="0.5" strokeWidth="1.2" strokeDasharray="2 4" />
        <circle cx="32" cy="32" r="24" stroke="#8a6fd1" strokeWidth="1.6" />
      </g>
      <g fill="none" stroke="#d9b45f" strokeWidth="2" strokeLinejoin="round">
        <path d="M32 10 51 43H13zM32 54 13 21h38z" />
      </g>
      <circle cx="32" cy="32" r="4" fill="#d9b45f" />
    </svg>
  );
}
