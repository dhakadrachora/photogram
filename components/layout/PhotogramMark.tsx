export default function PhotogramMark({ size = 36 }: { size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 40 40" className="shrink-0" fill="none">
    <rect x="0" y="0" width="40" height="40" rx="13" fill="#171717"/>
    <path d="M11 30V13a3 3 0 0 1 3-3h12a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4h-9" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="m13 24 5-6 5 5 3-3 4 4" stroke="#D4D4D4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <circle cx="25" cy="15" r="2" fill="#F5F5F5"/>
  </svg>;
}
