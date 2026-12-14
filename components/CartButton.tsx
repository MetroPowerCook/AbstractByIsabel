"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "./CartProvider";
import { BagIcon } from "./Icons";

/** Round cart button with a count badge (desktop header). */
export function CartButton() {
  const { count } = useCart();
  const onCart = usePathname() === "/cart";
  return (
    <Link
      href="/cart"
      className="cart-circle"
      aria-current={onCart ? "page" : undefined}
      aria-label={`Cart, ${count} ${count === 1 ? "item" : "items"}`}
    >
      <BagIcon size={21} />
      {count > 0 && (
        <span className="cart-badge" aria-hidden="true">
          {count}
        </span>
      )}
    </Link>
  );
}
