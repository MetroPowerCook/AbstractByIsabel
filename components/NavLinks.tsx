/** The main menu links, shared by the desktop pill bar and the phone menu. */
export const NAV_LINKS = [
  { href: "/", label: "Home", match: [] as string[], exact: true },
  { href: "/shop", label: "Shop", match: ["/shop", "/art"] },
  { href: "/commissions", label: "Commissions", match: ["/commissions"] },
  { href: "/about", label: "About", match: ["/about"] },
];

export function isActive(link: (typeof NAV_LINKS)[number], path: string) {
  if (link.exact) return path === link.href;
  return link.match.some((m) => path === m || path.startsWith(`${m}/`));
}
