import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";

const handlers = toNextJsHandler(auth);
const getRoutes = new Set(["/verify-email", "/get-session"]);
const postRoutes = new Set(["/sign-in/email", "/sign-up/email", "/sign-out", "/request-password-reset", "/reset-password", "/send-verification-email"]);
function handle(request: Request, method: "GET" | "POST") {
  const path = new URL(request.url).pathname.replace(/^\/api\/auth/, "");
  const allowed = method === "GET"
    ? getRoutes.has(path) || /^\/reset-password\/[\w-]+$/.test(path)
    : postRoutes.has(path);
  if (!allowed) return new Response(null, { status: 404 });
  return handlers[method](request);
}
export const GET = (request: Request) => handle(request, "GET");
export const POST = (request: Request) => handle(request, "POST");
