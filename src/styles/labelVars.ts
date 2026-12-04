import { LABELS, type LabelId } from "../../shared/constants";

// Maps shared/constants.ts LABELS into CSS custom properties so UI and highlight colours stay synced.
export function buildLabelCssVars(): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const key of Object.keys(LABELS) as LabelId[]) {
    const item = LABELS[key];
    vars[`--label-${key}`] = item.color;
    vars[`--label-${key}-soft`] = item.soft;
    if (item.highlight) {
      vars[`--label-${key}-hl`] = item.highlight;
    }
  }
  return vars;
}

export function applyLabelCssVars(root: HTMLElement = document.documentElement): void {
  const vars = buildLabelCssVars();
  for (const [name, value] of Object.entries(vars)) {
    root.style.setProperty(name, value);
  }
}
