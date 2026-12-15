'use client';
import Link from 'next/link';
import PhotogramMark from './PhotogramMark';
export function SidebarBrand() {
  return <Link href="/" className="flex items-center gap-3 px-2 py-3 select-none" aria-label="Photogram home"><PhotogramMark size={36}/><span className="hidden xl:block"><span className="block text-2xl font-bold tracking-[-0.06em] text-[#173d36]">photogram.</span><span className="block text-[9px] uppercase tracking-[0.19em] text-[#596c63]">Life in frames</span></span></Link>;
}
export default SidebarBrand;
