"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

// A plain link (full page load) that marks itself pending on tap, so the tap registers visibly
// while the next page loads. Client-side routing is avoided here: on some phones it swallowed taps.
export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const path = usePathname();
  const [pending, setPending] = useState(false);
  const current = path === href || path.startsWith(`${href}/`);

  useEffect(() => {
    // Pages restored from the back/forward cache keep their state; clear the pending mark.
    const reset = () => setPending(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  return (
    <a
      href={href}
      aria-current={current ? "page" : undefined}
      className={pending ? "pending" : undefined}
      onClick={(e) => {
        if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) setPending(true);
      }}
    >
      {children}
    </a>
  );
}
