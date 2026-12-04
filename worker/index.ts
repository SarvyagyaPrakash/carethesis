import { Hono } from "hono";
import { adminRoutes } from "./routes/admin";
import { askRoutes } from "./routes/ask";
import { diagRoutes } from "./routes/diag";
import { embedRoutes } from "./routes/embed";
import { healthRoutes } from "./routes/health";
import { readPageRoutes } from "./routes/readPage";
import { statsRoutes } from "./routes/stats";
import { transcribeRoutes } from "./routes/transcribe";

const app = new Hono<{ Bindings: Env }>();

// Prevent caching of any API response (health, diagnostics, or future Q&A).
app.use("/api/*", async (c, next) => {
  await next();
  c.header("Cache-Control", "no-store");
});

app.route("/api", healthRoutes);
app.route("/api", askRoutes);
app.route("/api", embedRoutes);
app.route("/api", transcribeRoutes);
app.route("/api", readPageRoutes);
app.route("/api", statsRoutes);
app.route("/api/diag", diagRoutes);
app.route("/api/admin", adminRoutes);

// Return clean JSON errors without stack traces or secret leakage.
app.onError((_err, c) => {
  return c.json({ ok: false, error: "internal_error" }, 500);
});

app.notFound((c) => {
  if (c.req.path.startsWith("/api/")) {
    return c.json({ ok: false, error: "not_found" }, 404);
  }
  return c.text("Not Found", 404);
});

export default app;
