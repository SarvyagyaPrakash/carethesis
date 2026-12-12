import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import HomePage from "./pages/HomePage";

const HowItWorksPage = lazy(() => import("./pages/HowItWorksPage"));
const ChatPage = lazy(() => import("./pages/ChatPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const EvaluationPage = lazy(() => import("./pages/EvaluationPage"));
const DesignPage = lazy(() => import("./pages/DesignPage"));
const DevReadCheckPage = lazy(() => import("./pages/DevReadCheckPage"));
const OgPage = lazy(() => import("./pages/OgPage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));

export function App() {
  return (
    <BrowserRouter>
      <AppShell>
        <Suspense fallback={<div className="container" style={{ paddingTop: "var(--s6)" }}>Loading…</div>}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/chat/:id" element={<ChatPage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/evaluation" element={<EvaluationPage />} />
            {import.meta.env.DEV && <Route path="/design" element={<DesignPage />} />}
            {import.meta.env.DEV && <Route path="/dev/read-check" element={<DevReadCheckPage />} />}
            {import.meta.env.DEV && <Route path="/og" element={<OgPage />} />}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </AppShell>
    </BrowserRouter>
  );
}

export default App;
