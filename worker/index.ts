import { Hono } from "hono";
import { isAllowedOrigin } from "./lib/origin";
import { adminRoutes } from "./routes/admin";
import { askRoutes } from "./routes/ask";
import { diagRoutes } from "./routes/diag";
import { embedRoutes } from "./routes/embed";
import { healthRoutes } from "./routes/health";
import { readPageRoutes } from "./routes/readPage";
import { statsRoutes } from "./routes/stats";
import { transcribeRoutes } from "./routes/transcribe";

const app = new Hono<{ Bindings: Env }>();

// Enforce strict headers and Origin validation on all API routes.
app.use("/api/*", async (c, next) => {
  if (c.req.method === "POST") {
    const origin = c.req.header("Origin");
    if (!isAllowedOrigin(origin, c.req.url, c.env.APP_ENV)) {
      return c.json(
        { ok: false, error: "bad_request", message: "Cross-origin requests are not allowed" },
        403,
      );
    }
  }
  await next();
  c.header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  c.header("Cache-Control", "no-store");
  c.header("X-Content-Type-Options", "nosniff");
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
