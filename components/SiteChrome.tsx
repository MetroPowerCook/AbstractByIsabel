import Link from "next/link";
import { site } from "@/lib/site";
import { Icon, InstagramIcon, InstagramWCIcon, PinterestIcon, PinterestWCIcon } from "./Icons";

export { SiteHeader } from "./SiteHeader";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="stack" style={{ gap: 12 }}>
          <span className="serif" style={{ fontSize: 28, color: "var(--ground)" }}>
            {site.brand}
          </span>
          <span style={{ lineHeight: 1.6 }}>Original paintings and fine art prints by {site.artistName}.</span>
          <span className="footer-contact">
            <Icon name="pin" size={16} /> {site.location}
          </span>
          <a className="footer-contact" href={`mailto:${site.email}`}>
            <Icon name="envelope" size={16} /> {site.email}
          </a>
        </div>
        <div className="stack" style={{ gap: 10 }}>
          <h3>Shop</h3>
          <Link href="/shop?filter=originals">Originals</Link>
          <Link href="/shop?filter=prints">Prints</Link>
          <Link href="/commissions">Commissions</Link>
        </div>
        <div className="stack" style={{ gap: 10 }}>
          <h3>Help</h3>
          <Link href="/about#faq">Shipping &amp; returns</Link>
          <Link href="/about#faq">Framing &amp; care</Link>
          <Link href="/commissions">Contact</Link>
        </div>
        <div className="stack" style={{ gap: 10 }}>
          <h3>Follow</h3>
          <div className="social-row">
            <a href={site.social.instagram} target="_blank" rel="noreferrer" aria-label="Instagram">
              <span className="social-swap"><InstagramIcon size={34} /><span className="social-hover"><InstagramWCIcon size={34} /></span></span>
            </a>
            <a href={site.social.pinterest} target="_blank" rel="noreferrer" aria-label="Pinterest">
              <span className="social-swap"><PinterestIcon size={34} /><span className="social-hover"><PinterestWCIcon size={34} /></span></span>
            </a>
          </div>
          <span style={{ fontSize: 13, color: "#a8a39a" }}>See new work in progress</span>
        </div>
      </div>
      <div className="container footer-bottom">
        © {new Date().getFullYear()} {site.artistName}. All artwork © the artist.
      </div>
    </footer>
  );
}
