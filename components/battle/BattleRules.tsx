import Link from 'next/link';
import { ChevronDown, ShieldCheck } from 'lucide-react';
import { leaderboardMinVotes, mysteryBoxVotes } from '@/lib/friendBattles';

type Props = { sectionId?: string; initiallyOpen?: boolean };

export default function BattleRules({ sectionId = 'battle-rules', initiallyOpen = false }: Props) {
  return <section id={sectionId} className="pg-battle-panel scroll-mt-24 space-y-3 rounded-2xl border border-neutral-200 bg-white p-4 text-neutral-900" aria-labelledby={`${sectionId}-title`}>
    <div className="flex items-start gap-3">
      <ShieldCheck size={22} className="mt-0.5 shrink-0 text-neutral-800" aria-hidden="true" />
      <div className="min-w-0">
        <h2 id={`${sectionId}-title`} className="text-lg font-bold">Battle rules</h2>
        <p className="mt-1 text-sm text-neutral-700">One vote per account. No self-votes. Play fair.</p>
      </div>
    </div>
    <details open={initiallyOpen || undefined} className="group">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl border border-neutral-200 px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2">
        Read all Battle rules <ChevronDown size={18} className="shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <dl className="mt-3 space-y-3 text-sm leading-relaxed text-neutral-700">
        <div><dt className="font-bold text-neutral-950">1. Who can battle?</dt><dd>Both players must follow each other and agree to share their profile photos, names and scores with signed-in members. Pending invites stay private and expire after 24 hours if not accepted. You can send up to 10 invites in 24 hours, with only one open Battle or invite per friend. Wait 24 hours before inviting again after a decline.</dd></div>
        <div><dt className="font-bold text-neutral-950">2. Battle duration</dt><dd>Choose 1, 6 or 24 hours. The timer starts only when the other player accepts. Voting closes automatically at the deadline.</dd></div>
        <div><dt className="font-bold text-neutral-950">3. Voting eligibility</dt><dd>Sign in and verify your email or phone, or use an account that is at least one hour old. Each eligible account gets one vote per Battle. Players cannot vote for their own photo; they may vote for the opponent. You can switch your vote before the timer ends, but never add an extra vote.</dd></div>
        <div><dt className="font-bold text-neutral-950">4. Fair play and privacy</dt><dd>Vote honestly. Do not use fake accounts, bots, bought votes or vote manipulation. Public Battles are visible to signed-in members after acceptance. Live totals are hidden from you until you vote or voting ends. Older Battles keep their original rules.</dd></div>
        <div><dt className="font-bold text-neutral-950">5. Results</dt><dd>The player with the most valid votes wins. Equal scores, including 0–0, are a draw. All finished Battles move to Past. Only public Battle winners with at least {leaderboardMinVotes} valid votes on their own winning side appear in the Battle Leaderboard. Draws, private Battles and wins with fewer votes never qualify. No votes can be cast after the deadline.</dd></div>
        <div><dt className="font-bold text-neutral-950">6. Mystery Box reward</dt><dd>Win an eligible public Battle with at least {mysteryBoxVotes} votes on your own winning side. A 100-vote margin is not required; combined votes do not qualify. The winner can submit one claim from the result card and check its status. The Photogram team handles gift delivery manually. A submitted request is not a delivered gift.</dd></div>
        <div><dt className="font-bold text-neutral-950">7. Comments and safety</dt><dd>Vote before commenting on an eligible Battle. Keep comments respectful and within 280 characters. Harassment, spam and sharing private information are not allowed. Report abusive comments through their Report button or <Link href="/report" className="font-semibold underline underline-offset-2">report a concern</Link>.</dd></div>
      </dl>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold">
        <Link href="/terms" className="underline underline-offset-2">Community rules</Link>
        <Link href="/privacy" className="underline underline-offset-2">Privacy policy</Link>
      </div>
    </details>
  </section>;
}
