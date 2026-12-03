import { Hono } from "hono";
import { diagRoutes } from "./routes/diag";
import { healthRoutes } from "./routes/health";

const app = new Hono<{ Bindings: Env }>();

// Prevent caching of any API response (health, diagnostics, or future Q&A).
app.use("/api/*", async (c, next) => {
  await next();
  c.header("Cache-Control", "no-store");
});

app.route("/api", healthRoutes);
app.route("/api/diag", diagRoutes);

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
