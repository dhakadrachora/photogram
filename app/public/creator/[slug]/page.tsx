import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPublicCreator } from '@/lib/publicShareServer';
import { publicPage,memberPage } from '@/lib/pageMetadata';
export const dynamic='force-dynamic';
export const revalidate=0;
type Props={params:Promise<{slug:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {slug}=await params;const creator=await getPublicCreator(slug);
 return creator?publicPage('/public/creator/'+slug,creator.alias+' · Photogram creator',creator.note):memberPage('Page unavailable','This public creator page is not available.');
}
export default async function CreatorPage({params}:Props){
 const {slug}=await params;const creator=await getPublicCreator(slug);if(!creator)notFound();
 return <main className="mx-auto max-w-xl space-y-6 px-5 py-12"><Link href="/" prefetch={false} className="text-sm underline">Photogram</Link><article className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-6"><p className="text-sm font-semibold text-neutral-600">Public creator card · voluntary publication</p><h1 className="break-words text-3xl font-bold">{creator.alias}</h1><h2 className="font-semibold">Creative interests</h2><p className="whitespace-pre-wrap break-words leading-relaxed">{creator.note}</p><p className="text-sm text-neutral-600">This is a creator-selected public alias, not a verified identity. Member profile, contact information and photos are not included.</p></article><Link href="/login" prefetch={false} className="inline-flex min-h-11 items-center rounded-xl bg-neutral-900 px-5 text-white">Open Photogram</Link><footer className="flex flex-wrap gap-4 text-sm"><Link href="/privacy" prefetch={false} className="underline">Privacy</Link><Link href="/report" prefetch={false} className="underline">Report a concern</Link></footer></main>;
}
