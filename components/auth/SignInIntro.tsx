import Link from 'next/link';
import PhotogramMark from '@/components/layout/PhotogramMark';

export function SignInIntro() {
  return <>
    <PhotogramMark size={78} />
    <h1 className="mt-6 text-[38px] font-extrabold tracking-[-0.065em]">Photogram</h1>
    <p className="mt-2 text-sm text-neutral-600">Play 24-hour 1v1 DP photo Battles.</p>
    <p className="mt-2 max-w-xs text-xs leading-relaxed text-neutral-500">Made in India. Upload one real profile photo, challenge friends and vote. Free to join with Google.</p>
  </>;
}

export function SignInInformation() {
  return <nav aria-label="Photogram information" className="mt-6 flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs font-medium text-neutral-700">
    <Link href="/battle-guide#video-guide" prefetch={false} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-3 font-semibold text-violet-900 hover:bg-violet-100"><span aria-hidden="true">▶</span> Watch video · हिंदी गाइड</Link>
    <Link href="/battle-guide" prefetch={false} className="underline underline-offset-2">Battle rules</Link>
    <Link href="/about" prefetch={false} className="underline underline-offset-2">About</Link>
    <Link href="/help" prefetch={false} className="underline underline-offset-2">Help</Link>
    <Link href="/report" prefetch={false} className="underline underline-offset-2">Contact</Link>
  </nav>;
}

export function SignInOpening() {
  return <>
    <main className="pg-signin-opening pg-auth-screen flex min-h-dvh flex-col items-center justify-center px-5 py-10 text-neutral-950">
      <div className="pg-auth-card flex w-full max-w-[420px] flex-col items-center p-6 text-center sm:p-9">
        <SignInIntro />
        <div role="status" className="mt-8 flex min-h-[52px] w-full items-center justify-center gap-3 rounded-xl border border-neutral-200 bg-white px-5 text-sm font-semibold text-neutral-600"><span className="pg-loading-spinner" aria-hidden="true"/>Opening Photogram…</div>
        <SignInInformation />
      </div>
    </main>
    <div className="pg-signin-returning pg-loading-screen" role="status" aria-label="Opening Photogram"><PhotogramMark size={60}/><span className="pg-loading-spinner" aria-hidden="true"/>Opening Photogram…</div>
  </>;
}
