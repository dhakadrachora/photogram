'use client';
import Link, { useLinkStatus } from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { LayoutGrid, Compass, MessagesSquare, Swords } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { friendBattlesEnabled } from '@/lib/friendBattles';

function NavigationProgress() {
  const {pending} = useLinkStatus();
  return pending ? <span className="pg-route-pending" role="status"><span className="sr-only">Opening page…</span></span> : null;
}

export function MobileBottomNav() {
  const pathname = usePathname() || '';
  const { user } = useAuth();
  const items = [{ href:'/', label:'Home', icon: LayoutGrid }, {href:'/explore',label:'People',icon:Compass}, friendBattlesEnabled ? {href:'/battle',label:'Battles',icon:Swords} : {href:'/direct',label:'Inbox',icon:MessagesSquare}];
  const navItem = (item: typeof items[number]) => {
    const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
    const Icon = item.icon;
    return <Link key={item.href} href={item.href} prefetch={item.href==='/'||item.href==='/battle'?undefined:false} aria-current={active?'page':undefined} className={'pg-studio-nav-item '+(active?'pg-studio-nav-active':'')}><Icon size={21} strokeWidth={active?2.3:1.7}/><span>{item.label}</span><NavigationProgress /></Link>;
  };
  return <nav aria-label="Main navigation" className="pg-bottom-bar pg-studio-dock fixed bottom-0 left-0 right-0 z-30 md:hidden flex items-center justify-around">
    {navItem(items[0])}{navItem(items[1])}
    {navItem(items[2])}
    <Link href="/profile" prefetch={false} aria-label="Profile" aria-current={pathname.startsWith('/profile')?'page':undefined} className={'pg-studio-nav-item '+(pathname.startsWith('/profile')?'pg-studio-nav-active':'')}>
      <Image src={user?.avatar_url || '/avatar-default.svg'} alt="" width={24} height={24} className="h-6 w-6 rounded-full object-cover"/><span>Profile</span><NavigationProgress />
    </Link>
  </nav>;
}
export default MobileBottomNav;
