import { Icon, type IconName } from "./Icons";

const STEPS: { icon: IconName; title: string }[] = [
  { icon: "comment", title: "Tell her about the piece" },
  { icon: "brush", title: "Approve a sketch & quote" },
  { icon: "box", title: "Painted, shipped, hung" },
];

export function CommissionSteps() {
  return (
    <ol className="steps">
      {STEPS.map((s, i) => (
        <li key={s.title} className="step">
          <span className="step-icon">
            <Icon name={s.icon} size={20} />
          </span>
          <span className="step-num">Step {i + 1}</span>
          <span className="step-title">{s.title}</span>
        </li>
      ))}
    </ol>
  );
}
