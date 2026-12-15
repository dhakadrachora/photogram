'use client';

import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { demoProfiles, type DemoGroup } from './data';

const PAGE_SIZE = 12;
const focus = 'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-700';
const outline = `rounded-full border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-800 hover:bg-slate-100 ${focus}`;
const badge = 'rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-amber-950';
const tone = (hue: number) => ({ '--demo-hue': hue } as CSSProperties);

export default function DemoGallery() {
  const { user } = useAuth();
  const [view, setView] = useState<'posts' | 'people'>('posts');
  const [group, setGroup] = useState<DemoGroup | 'all'>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [likes, setLikes] = useState<ReadonlySet<string>>(new Set());
  const [follows, setFollows] = useState<ReadonlySet<number>>(new Set());
  const profileHeading = useRef<HTMLHeadingElement>(null);
  const listingHeading = useRef<HTMLHeadingElement>(null);
  const entered = useRef(false);
  const profile = selected === null ? undefined : demoProfiles[selected];

  useEffect(() => {
    if (profile) {
      entered.current = true;
      profileHeading.current?.focus();
    } else if (entered.current) listingHeading.current?.focus();
  }, [profile]);

  const q = search.trim().toLowerCase().replace(/^@/, '');
  const filtered = demoProfiles.filter(person =>
    (group === 'all' || person.group === group) &&
    (!q || [person.name, person.handle, person.interest].some(s => s.toLowerCase().includes(q)))
  );
  const visible = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const allPosts = filtered.flatMap(person => person.posts.map(post => ({person, post})));
  const visiblePosts = allPosts.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const followers = profile ? demoProfiles.filter(person => person.follows.includes(profile.id)) : [];

  function toggle<T>(items: ReadonlySet<T>, value: T) {
    const next = new Set(items);
    if (next.has(value)) next.delete(value); else next.add(value);
    return next;
  }

  return (
    <section lang="hi" aria-label="Fictional demo community" className="min-h-dvh bg-slate-50 text-slate-950">
      <div className="mx-auto max-w-5xl px-4 pb-12 pt-5 sm:px-7 sm:pt-8">
        <nav aria-label="मुख्य लिंक" className="mb-5 flex flex-wrap items-center justify-between gap-3 text-sm">
          <Link className={`font-bold ${focus}`} href="/">← Photogram</Link>
          <Link className={outline} href={user ? "/explore" : "/login?mode=signup"}>{user ? "असली कम्युनिटी" : "अपना असली अकाउंट बनाएं"}</Link>
        </nav>
        <header className="rounded-3xl bg-indigo-950 px-5 py-6 text-white sm:px-8 sm:py-8">
          <span className={badge}>Demo · काल्पनिक</span>
          <h1 className="mt-4 text-3xl font-bold sm:text-4xl">Photogram Demo Gallery</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-indigo-100 sm:text-base">
            100 काल्पनिक प्रोफ़ाइल (50 लड़के, 50 लड़कियाँ) और 200 नमूना पोस्ट। पोस्ट, चित्र, लाइक, कमेंट और फ़ॉलो सिर्फ़ उदाहरण हैं। यहाँ किए गए बदलाव असली अकाउंट में नहीं जाते और पेज रीफ़्रेश पर मिट जाते हैं।
          </p>
        </header>

        {profile ? (
          <section aria-labelledby="demo-profile" className="mt-6 space-y-4">
            <button className={outline} type="button" onClick={() => setSelected(null)}>← सभी Demo प्रोफ़ाइल</button>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <span className={badge}>Demo Profile</span>
              <h2 ref={profileHeading} tabIndex={-1} id="demo-profile" className="mt-3 text-2xl font-bold">{profile.name}</h2>
              <p className="mt-1 text-sm text-slate-700">@{profile.handle} · {profile.interest}</p>
              <button type="button" aria-pressed={follows.has(profile.id)} className={`mt-3 ${outline}`} onClick={() => setFollows(current => toggle(current, profile.id))}>
                {follows.has(profile.id) ? 'Demo फ़ॉलो हटाएं' : 'Demo फ़ॉलो करें'}
              </button>
              <p className="mt-4 text-sm font-semibold">Demo Followers ({followers.length})</p>
              <ul className="mt-2 flex flex-wrap gap-2">{followers.map(person => <li key={person.id}><button type="button" className={`text-sm ${outline}`} onClick={() => setSelected(person.id)}>Demo @{person.handle}</button></li>)}</ul>
              <p className="mt-4 text-sm font-semibold">Demo Following ({profile.follows.length})</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {profile.follows.map(id => <li key={id}><button type="button" className={`text-sm ${outline}`} onClick={() => setSelected(id)}>Demo @{demoProfiles[id].handle}</button></li>)}
              </ul>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {profile.posts.map(post => (
                <article key={post.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <div aria-hidden="true" style={tone(post.hue)} className="relative grid h-40 place-items-center overflow-hidden bg-[hsl(var(--demo-hue)_55%_83%)]">
                    <span className="size-24 rounded-full bg-white/70" />
                    <span className="absolute -bottom-7 left-1/4 h-24 w-1/2 -rotate-12 rounded-t-full bg-[hsl(var(--demo-hue)_47%_34%)]" />
                  </div>
                  <div className="p-4">
                    <span className={badge}>Demo Post</span>
                    <h3 className="mt-3 text-lg font-bold">{post.title}</h3>
                    <p className="mt-1 text-sm text-slate-700">{post.caption}</p>
                    <button type="button" aria-pressed={likes.has(post.id)} className={`my-3 text-sm ${outline}`} onClick={() => setLikes(current => toggle(current, post.id))}>
                      {likes.has(post.id) ? 'Demo लाइक हटाएं' : 'Demo लाइक करें'} · {post.likesFrom.length + Number(likes.has(post.id))}
                    </button>
                    <p className="text-sm font-semibold">Demo कमेंट</p>
                    <ul className="mt-2 space-y-2 text-sm leading-5">
                      {post.comments.map(comment => <li key={comment.who}><button type="button" className={`font-semibold text-indigo-800 underline ${focus}`} onClick={() => setSelected(comment.who)}>@{demoProfiles[comment.who].handle}</button>: {comment.body}</li>)}
                    </ul>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : (
          <section aria-labelledby="demo-directory" className="mt-6">
            <h2 ref={listingHeading} tabIndex={-1} id="demo-directory" className="text-2xl font-bold">Demo कम्युनिटी</h2>
            <div className="mt-4 flex flex-wrap gap-2" aria-label="Demo view">
              <button type="button" aria-pressed={view === 'posts'} className={`${outline} aria-pressed:border-indigo-800 aria-pressed:bg-indigo-100`} onClick={() => {setView('posts');setPage(0);}}>Demo Posts (200)</button>
              <button type="button" aria-pressed={view === 'people'} className={`${outline} aria-pressed:border-indigo-800 aria-pressed:bg-indigo-100`} onClick={() => {setView('people');setPage(0);}}>Demo Profiles (100)</button>
            </div>
            <label className="mt-4 block max-w-md text-sm font-semibold">काल्पनिक नाम, रुचि या यूज़रनेम खोजें
              <input type="search" className={`mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base ${focus}`} value={search} onChange={event => { setSearch(event.target.value); setPage(0); }} placeholder="जैसे demo_001" />
            </label>
            <div className="mt-3 flex flex-wrap gap-2" aria-label="Demo फ़िल्टर">
              {([['all','सभी'], ['men','लड़के'], ['women','लड़कियाँ']] as const).map(([value, label]) => (
                <button key={value} type="button" aria-pressed={group === value} className={`${outline} aria-pressed:border-indigo-800 aria-pressed:bg-indigo-100`} onClick={() => { setGroup(value); setPage(0); }}>{label}</button>
              ))}
            </div>
            {view === 'posts' ? <>
              <p role="status" className="my-4 text-sm text-slate-700">{allPosts.length} Demo पोस्ट</p>
              <div className="grid gap-4 sm:grid-cols-2">
                {visiblePosts.map(({person, post}) => <article key={post.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <div className="flex items-center justify-between gap-2 p-3"><button type="button" onClick={() => setSelected(person.id)} className={`text-left text-sm font-bold text-indigo-800 ${focus}`}>{person.name} · @{person.handle}</button><span className={badge}>Demo Post</span></div>
                  <button type="button" aria-label={`Open Demo profile ${person.handle}`} onClick={() => setSelected(person.id)} style={tone(post.hue)} className="relative grid h-44 w-full place-items-center overflow-hidden bg-[hsl(var(--demo-hue)_55%_83%)]">
                    <span className="size-24 rounded-full bg-white/70" aria-hidden="true"/><span className="absolute -bottom-7 left-1/4 h-24 w-1/2 -rotate-12 rounded-t-full bg-[hsl(var(--demo-hue)_47%_34%)]" aria-hidden="true"/>
                  </button>
                  <div className="space-y-3 p-4"><h3 className="font-bold">{post.title}</h3><p className="text-sm">{post.caption}</p><button type="button" aria-pressed={likes.has(post.id)} className={`text-sm ${outline}`} onClick={() => setLikes(current => toggle(current, post.id))}>{likes.has(post.id) ? 'Demo लाइक हटाएं' : 'Demo लाइक करें'} · {post.likesFrom.length + Number(likes.has(post.id))}</button>
                    <p className="text-xs font-semibold text-slate-600">Demo कमेंट</p>
                    {post.comments.map(comment => <p key={comment.who} className="text-sm"><button type="button" className="font-semibold text-indigo-800 underline" onClick={() => setSelected(comment.who)}>@{demoProfiles[comment.who].handle}</button>: {comment.body}</p>)}
                  </div>
                </article>)}
              </div>
            </> : <>
            <p role="status" className="my-4 text-sm text-slate-700">{filtered.length ? `${filtered.length} Demo प्रोफ़ाइल में से ${page * PAGE_SIZE + 1}–${page * PAGE_SIZE + visible.length}` : 'कोई Demo प्रोफ़ाइल नहीं मिली।'}</p>
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map(person => (
                <li key={person.id}>
                  <button type="button" onClick={() => setSelected(person.id)} className={`flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left hover:border-indigo-500 ${focus}`}>
                    <span aria-hidden="true" style={tone(person.hue)} className="grid size-10 shrink-0 place-items-center rounded-full bg-[hsl(var(--demo-hue)_55%_88%)] text-xs font-black">D</span>
                    <span className="min-w-0 flex-1"><span className="block font-bold">{person.name}</span><span className="block text-xs text-slate-700">@{person.handle}</span></span>
                    <span className={badge}>Demo</span>
                  </button>
                </li>
              ))}
            </ul>
            </>}
            <div className="mt-5 flex flex-wrap gap-3">
              {page > 0 && <button type="button" className={outline} onClick={() => { setPage(page - 1); listingHeading.current?.focus(); }}>← पिछला</button>}
              {(page + 1) * PAGE_SIZE < (view === 'posts' ? allPosts.length : filtered.length) && <button type="button" className={outline} onClick={() => { setPage(page + 1); listingHeading.current?.focus(); }}>अगला →</button>}
            </div>
          </section>
        )}
      </div>
    </section>
  );
}
