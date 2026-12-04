import { CACHE_TOOLTIP, LABELS, ORIGIN_LABELS, type LabelId } from "../../shared/constants";
import { Icon } from "./icons";

export function LegendBar({
  showTech,
  onToggleTech,
}: {
  showTech?: boolean;
  onToggleTech?: (next: boolean) => void;
}) {
  return (
    <div className="legend-bar" aria-label="Confidence and origin legend">
      <div className="legend-items">
        {(Object.keys(LABELS) as LabelId[]).map((id) => {
          const item = LABELS[id];
          return (
            <span
              key={id}
              className="chip"
              style={{
                background: `var(--label-${id}-soft)`,
                color: `var(--label-${id})`,
                borderColor: `var(--label-${id})`,
              }}
              title={item.meaning}
            >
              <Icon name={item.icon} size={15} />
              {item.title}
            </span>
          );
        })}
        <span className="chip chip-sage" title={CACHE_TOOLTIP}>
          {ORIGIN_LABELS.cache}
        </span>
        <span className="chip chip-lavender">{ORIGIN_LABELS.fresh}</span>
      </div>

      {onToggleTech && (
        <label
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            fontSize: "var(--fs-0)",
            color: "var(--ink-2)",
            cursor: "pointer",
            minHeight: 44,
          }}
        >
          <input
            type="checkbox"
            checked={Boolean(showTech)}
            onChange={(e) => onToggleTech(e.target.checked)}
          />
          Show technical details
        </label>
      )}
    </div>
  );
}
