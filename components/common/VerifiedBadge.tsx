import { BadgeCheck } from 'lucide-react';

export function VerifiedBadge({ small = false }: { small?: boolean }) {
  return (
    <span role="img" aria-label="Verified" className="inline-flex shrink-0 align-middle">
      <BadgeCheck
        aria-hidden="true"
        size={small ? 15 : 20}
        className="fill-sky-500 stroke-white [&>path:first-child]:stroke-sky-500"
      />
    </span>
  );
}
