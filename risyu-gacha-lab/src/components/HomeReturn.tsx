"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { confirmLeave } from "@/lib/dirty";

export function HomeReturn() {
  const pathname = usePathname();
  if (pathname === "/") return null;
  return (
    <Link href="/" onClick={(e) => { if (!confirmLeave()) e.preventDefault(); }} className="mb-3 inline-flex min-h-10 items-center rounded-full border border-rose bg-white/80 px-3 text-xs font-bold text-berry">
      ← ホームへ戻る
    </Link>
  );
}
