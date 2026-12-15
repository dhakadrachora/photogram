'use client';
import Link from 'next/link';
import PhotogramMark from './PhotogramMark';
export function SidebarBrand() {
  return <Link href="/" className="flex items-center gap-3 px-2 py-3 select-none" aria-label="Photogram home"><PhotogramMark size={36}/><span className="hidden xl:block"><span className="block text-xl font-bold tracking-tight text-neutral-900">Photogram</span></span></Link>;
}
export default SidebarBrand;
