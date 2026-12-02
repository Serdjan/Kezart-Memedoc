"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Un lien vers une page publique, marqué « page courante » quand on y est déjà. */
export function LienPage({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  const ici = usePathname().replace(/\/$/, "") === href;
  return (
    <Link href={href} className={className} aria-current={ici ? "page" : undefined}>
      {children}
    </Link>
  );
}
