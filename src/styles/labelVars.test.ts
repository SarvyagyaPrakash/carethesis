import { describe, expect, it } from "vitest";
import { LABELS } from "../../shared/constants";
import { buildLabelCssVars } from "./labelVars";

describe("src/styles/labelVars", () => {
  it("maps every LABELS entry to CSS custom properties", () => {
    const vars = buildLabelCssVars();
    expect(vars["--label-green"]).toBe(LABELS.green.color);
    expect(vars["--label-green-soft"]).toBe(LABELS.green.soft);
    expect(vars["--label-green-hl"]).toBe(LABELS.green.highlight);
    expect(vars["--label-blue-hl"]).toBe(LABELS.blue.highlight);
    expect(vars["--label-red"]).toBe(LABELS.red.color);
    expect(vars["--label-red-hl"]).toBeUndefined();
  });
});
