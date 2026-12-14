import { Icon, type IconName } from "./Icons";
import { site } from "@/lib/site";

const ITEMS: { icon: IconName; text: string }[] = [
  { icon: "shield", text: "Signed certificate of authenticity" },
  { icon: "truck", text: "Free insured US shipping" },
  { icon: "returns", text: `${site.returnsDays}-day returns on originals` },
  { icon: "lock", text: "Secure checkout with Stripe" },
];

/** Reassurance points shown under "Add to cart". */
export function TrustList() {
  return (
    <ul className="trust-list">
      {ITEMS.map((i) => (
        <li key={i.icon}>
          <span className="icon-dot">
            <Icon name={i.icon} size={18} />
          </span>
          {i.text}
        </li>
      ))}
    </ul>
  );
}
