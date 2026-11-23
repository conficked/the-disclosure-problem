"use client";
import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter } from "next/navigation";

function Label({ children }: { children: React.ReactNode }) {
  const { pending } = useLinkStatus();
  return <span className={pending ? "pending" : undefined}>{children}</span>;
}

// Client-side navigation with a pending state, so a tap responds before the next page arrives.
// Prefetching starts on press or hover only: viewport prefetch would render every nav page on
// every page view.
export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const current = path === href || path.startsWith(`${href}/`);
  const warm = () => router.prefetch(href);
  return (
    <Link href={href} prefetch={false} onPointerDown={warm} onMouseEnter={warm} aria-current={current ? "page" : undefined}>
      <Label>{children}</Label>
    </Link>
  );
}
