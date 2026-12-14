import Link from "next/link";
import type { Metadata } from "next";
import { site } from "@/lib/site";
import { Icon } from "@/components/Icons";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <>
      <section className="container section split" style={{ gap: 64, paddingTop: 64, alignItems: "flex-start" }}>
        <div className="portrait portrait-offset" style={{ flexBasis: 380 }}>Studio portrait</div>
        <div className="stack" style={{ gap: 24 }}>
          <p className="eyebrow">About the artist</p>
          <h1 className="h2">{site.artistName}</h1>
          <blockquote className="quote">{site.aboutQuote}</blockquote>
          {site.aboutLong.map((p, i) => (
            <p key={i} className="body" style={{ fontSize: 17 }}>{p}</p>
          ))}
          <div className="stats">
            {site.stats.map((s) => (
              <div key={s.label} className="stack" style={{ gap: 4 }}>
                <span>{s.value}</span>
                <span className="small">{s.label}</span>
              </div>
            ))}
          </div>
          <div className="row" style={{ gap: 12 }}>
            <Link href="/shop" className="btn btn-primary">See the work <span className="arrow"><Icon name="arrow" size={18} /></span></Link>
            <Link href="/commissions" className="btn">Get in touch</Link>
          </div>
        </div>
      </section>
      <section id="faq" className="band">
        <div className="container section stack" style={{ gap: 24, maxWidth: 820 }}>
          <h2 className="h2" style={{ fontSize: "clamp(32px, 3.2vw, 44px)" }}>Shipping, returns &amp; care</h2>
          <div className="accordion" style={{ borderTop: "1px solid var(--line)" }}>
            {site.faq.map((q) => (
              <details key={q.title}>
                <summary>{q.title}</summary>
                <p>{q.body}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
