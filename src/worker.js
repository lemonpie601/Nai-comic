// Cloudflare Worker 진입점: /api/* 는 여기서 처리하고, 나머지는 public/ 정적 파일로 보냅니다.
import { naiHandler } from "./nai.js";
import { vaultHandler } from "./vault.js";

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/nai" || pathname === "/api/vault") {
      if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
      return pathname === "/api/nai" ? naiHandler(request) : vaultHandler(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};
