import { useEffect } from "react";
import { LABELS, type LabelId } from "../shared/constants";
import { SetupCheck } from "./components/SetupCheck";

export function App() {
  // Inject CSS variables directly from shared/constants.ts so there is one source of truth.
  useEffect(() => {
    const root = document.documentElement;
    for (const key of Object.keys(LABELS) as LabelId[]) {
      root.style.setProperty(`--label-${key}-color`, LABELS[key].color);
      root.style.setProperty(`--label-${key}-soft`, LABELS[key].soft);
    }
  }, []);

  return <SetupCheck />;
}

export default App;
