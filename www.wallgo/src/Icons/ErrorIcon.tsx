// src/Icons/ErrorStateIcon.tsx
// Universal error illustration (403 / 404 / 500 ...): a radar-style signal that is interrupted
// by a spark. Colors come from currentColor. By default it uses --special-purple (falls back to
// the inherited text color if the variable isn't defined).
// Override size and color with your own className, e.g. className="w-32 h-32 text-indigo-500".

interface ErrorStateIconProps {
  className?: string;
}

export default function ErrorStateIcon({
  className = 'w-24 h-24 text-[var(--special-purple)]',
}: ErrorStateIconProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {/* Outer signal ring (broken at the top right) */}
      <path d="M54.95 19.79A26 26 0 1 1 44.21 9.05" strokeOpacity={0.35} />

      {/* Glass disc behind the inner ring */}
      <circle cx="32" cy="32" r="18" fill="currentColor" fillOpacity={0.06} stroke="none" />

      {/* Inner signal ring (broken at the top right) */}
      <path d="M48.91 25.84A18 18 0 1 1 38.16 15.09" strokeOpacity={0.6} />

      {/* Spark in the interruption */}
      <path
        d="M47.56 12.4Q47.56 16.44 51.6 16.44Q47.56 16.44 47.56 20.5Q47.56 16.44 43.5 16.44Q47.56 16.44 47.56 12.4Z"
        fill="currentColor"
      />

      {/* Core node + alert mark */}
      <circle cx="32" cy="32" r="11" fill="currentColor" fillOpacity={0.12} />
      <path d="M32 27V33.5" />
      <circle cx="32" cy="37.6" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}