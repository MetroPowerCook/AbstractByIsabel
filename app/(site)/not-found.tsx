import Link from "next/link";

export default function NotFound() {
  return (
    <section className="container section stack" style={{ gap: 20, alignItems: "center", textAlign: "center" }}>
      <h1 className="h2">This page has moved on.</h1>
      <p className="lead">The piece may have found a home, or the link has changed.</p>
      <Link href="/shop" className="btn btn-primary">Browse the shop</Link>
    </section>
  );
}
