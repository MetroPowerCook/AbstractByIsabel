import { CartProvider } from "@/components/CartProvider";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <div className="site-shell">
        <SiteHeader />
        <main id="main">{children}</main>
        <SiteFooter />
      </div>
    </CartProvider>
  );
}
