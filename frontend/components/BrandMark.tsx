/** TeamLink mark: two linked rings, the launch wallet and the website. */
export function BrandMark({ size = 32, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={className} role="img" aria-label="TeamLink">
      <rect width="32" height="32" rx="7" fill="#1B2430" />
      <circle cx="12.5" cy="16" r="6" fill="none" stroke="#EFF2EF" strokeWidth="2.6" />
      <circle cx="19.5" cy="16" r="6" fill="none" stroke="#3FB59F" strokeWidth="2.6" />
      <path d="M15.4 11.2a6 6 0 0 1 0 9.6" fill="none" stroke="#EFF2EF" strokeWidth="2.6" />
    </svg>
  );
}
