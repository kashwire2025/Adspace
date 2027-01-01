"use client";

import { useState } from "react";
import Link from "next/link";
import { logout } from "@/lib/actions/auth";

export function AppMobileMenu({items}:{items:{href:string;label:string}[]}) {
  const [open,setOpen]=useState(false);
  return <div className="relative">
    <button type="button" aria-label={open ? "Close navigation menu" : "Open navigation menu"} aria-expanded={open} aria-controls="app-mobile-navigation" onClick={()=>setOpen(value=>!value)} className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-3 py-2 text-sm font-semibold text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>Menu
    </button>
    {open && <div id="app-mobile-navigation" className="absolute right-0 top-full z-50 mt-2 w-[min(19rem,calc(100vw-2rem))] rounded-2xl border border-white/10 bg-navy-950 p-2 shadow-2xl">
      <nav aria-label="Account navigation" className="flex flex-col">{items.map(item=><Link key={item.href} href={item.href} onClick={()=>setOpen(false)} className="rounded-xl px-3 py-3 text-sm font-medium text-white/85 hover:bg-white/10 hover:text-white">{item.label}</Link>)}</nav>
      <div className="mt-2 border-t border-white/10 pt-2"><form action={logout}><button type="submit" className="w-full rounded-xl px-3 py-3 text-left text-sm font-semibold text-white/85 hover:bg-white/10">Sign out</button></form></div>
    </div>}
  </div>;
}
