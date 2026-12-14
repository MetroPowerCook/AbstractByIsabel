"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/Icons";

export function AdminNav({ counts }: { counts: { artworks: number; orders: number; commissions: number; subscribers: number } }) {
  const path = usePathname();
  const items = [
    { href: "/admin", label: "Dashboard", icon: "dashboard" as IconName, count: null as number | null, exact: true },
    { href: "/admin/artworks", label: "Artworks", icon: "picture" as IconName, count: counts.artworks },
    { href: "/admin/orders", label: "Orders to ship", icon: "receipt" as IconName, count: counts.orders },
    { href: "/admin/commissions", label: "Commission requests", icon: "comments" as IconName, count: counts.commissions },
    { href: "/admin/subscribers", label: "Subscribers", icon: "envelope" as IconName, count: counts.subscribers },
  ];
  return (
    <nav aria-label="Admin" className="stack" style={{ gap: 4 }}>
      {items.map((i) => {
        const active = i.exact ? path === i.href : path.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} className="nav-item" aria-current={active ? "page" : undefined}>
            <span className="nav-icon"><Icon name={i.icon} size={18} />{i.label}</span>
            {i.count ? <span style={{ fontSize: 12, color: "#a8a39a" }}>{i.count}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
