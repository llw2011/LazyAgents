import { createRoute } from "@hono/zod-openapi";
import { ClientVitalsReport, clientVitals } from "../../client-vitals";
import { type AppDeps, body, createAppRouter, errors, noContent, requireSession, security } from "./context";

const tags = ["System"];

/**
 * How fast an app ran (upstream's `POST /api/app/client-vitals`, kept in this fork without the usage report it sat
 * beside): kept in memory and summed up once a minute into this server's own process vitals. Nothing leaves it.
 */
export function clientVitalsRoutes(deps: AppDeps) {
  const app = createAppRouter(deps);
  /** An app's reports: about one at each start and each return to it, numbers only. */
  const CLIENT_VITALS_PER_USER = { limit: 30, windowMs: 60_000 };
  app.use("/client-vitals", requireSession(deps.auth));
  app.openapi(
    createRoute({
      method: "post",
      path: "/client-vitals",
      tags,
      summary: "How fast an app ran: its cold start, JavaScript stalls, heap and reads per return",
      description:
        "Kept in memory and summed up once a minute into the process's vitals, with nobody's id. Past the per-person limit a report is dropped.",
      security,
      request: { body: body(ClientVitalsReport) },
      responses: { 204: noContent[204], 401: errors[401] },
    }),
    async (c) => {
      const limit = await deps.adapters.rateLimiter.consume(
        `client-vitals:${c.get("user").id}`,
        CLIENT_VITALS_PER_USER,
      );
      if (limit.allowed) clientVitals.add(c.req.valid("json"));
      return c.body(null, 204);
    },
  );
  return app;
}
