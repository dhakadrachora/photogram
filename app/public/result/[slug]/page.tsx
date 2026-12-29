import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPublicResult } from '@/lib/publicShareServer';
import { publicPage,memberPage } from '@/lib/pageMetadata';
export const dynamic='force-dynamic';
export const revalidate=0;
type Props={params:Promise<{slug:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {slug}=await params;const result=await getPublicResult(slug);
 if(!result)return memberPage('Result unavailable','This public result is not available.');
 const path='/public/result/'+slug,title='Photogram Battle final result: '+result.left+' – '+result.right;
 const base=publicPage(path,title,'A completed Photogram Friend Battle, shared with both players’ permission. Anonymous side labels and final valid vote totals.');
 return {...base,openGraph:{...base.openGraph,images:[{url:path+'/opengraph-image',width:1200,height:630,alt:'Consent-shared final Battle score'}]},twitter:{...base.twitter,card:'summary_large_image',images:[path+'/opengraph-image']}};
}
export default async function ResultPage({params}:Props){
 const {slug}=await params;const result=await getPublicResult(slug);if(!result)notFound();
 const outcome=result.outcome==='draw'?'Draw':result.outcome==='left'?'Player A wins':'Player B wins';
 return <main className="mx-auto max-w-xl space-y-6 px-5 py-12"><Link href="/" prefetch={false} className="text-sm underline">Photogram</Link><article className="space-y-5 rounded-2xl border border-neutral-200 bg-white p-6"><p className="text-sm font-semibold text-neutral-600">Completed Friend Battle · shared by both participants</p><h1 className="text-3xl font-bold">Final Battle result</h1><div className="grid grid-cols-2 gap-3 text-center"><div className="rounded-xl bg-neutral-100 p-4"><p>Player A</p><p className="text-4xl font-extrabold tabular-nums">{result.left}</p><p className="text-sm">Valid votes</p></div><div className="rounded-xl bg-neutral-100 p-4"><p>Player B</p><p className="text-4xl font-extrabold tabular-nums">{result.right}</p><p className="text-sm">Valid votes</p></div></div><p className="text-lg font-semibold">{outcome}{result.outcome!=='draw'?' by '+Math.abs(result.left-result.right)+' votes':''}</p><p className="text-sm text-neutral-600">These are the recorded votes for a finished match. Participants' member identities, photos, comments and voter information are not public. Either participant can remove this card.</p></article><Link href="/battle-guide" prefetch={false} className="inline-flex min-h-11 items-center rounded-xl bg-neutral-900 px-5 text-white">Learn about Friend Battles</Link><footer className="flex gap-4 text-sm"><Link href="/privacy" prefetch={false} className="underline">Privacy</Link><Link href="/report" prefetch={false} className="underline">Report</Link></footer></main>;
}
