// Cloudflare Pages Function: 암호화된 설정 보관함
// - 브라우저가 비밀번호로 암호화한 설정(ciphertext)만 받습니다. 서버는 비밀번호도, 원래 키도 모릅니다.
// - 요청마다 인증 토큰(비밀번호에서 따로 유도한 값)을 받아, 저장된 해시와 같을 때만 읽기/덮어쓰기를 허용합니다.
// - KV 바인딩 이름: VAULT
const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
});
const isHex = (s, n) => typeof s === "string" && new RegExp(`^[0-9a-f]{${n}}$`).test(s);
async function sha256Hex(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, "0")).join("");
}
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function onRequestPost({ request, env }) {
  if (!env.VAULT) return json({ message: "서버에 KV(VAULT)가 연결되지 않았습니다. README의 동기화 설정을 확인하세요." }, 501);
  let body;
  try { body = await request.json(); } catch { return json({ message: "잘못된 요청입니다." }, 400); }
  const { action, id, token, data } = body || {};
  if (!isHex(id, 64) || !isHex(token, 64)) return json({ message: "잘못된 요청입니다." }, 400);
  const key = "v1:" + id;
  const tokenHash = await sha256Hex(token);
  const rec = await env.VAULT.get(key, "json");

  if (action === "load") {
    if (!rec || !safeEqual(rec.tokenHash, tokenHash)) return json({ message: "아이디 또는 비밀번호가 맞지 않거나 저장된 설정이 없습니다." }, 404);
    return json({ data: rec.data, updatedAt: rec.updatedAt });
  }
  if (action === "save") {
    if (typeof data !== "string" || data.length > 200000) return json({ message: "저장할 데이터가 너무 크거나 잘못되었습니다." }, 400);
    if (rec && !safeEqual(rec.tokenHash, tokenHash)) return json({ message: "이미 다른 비밀번호로 쓰이는 아이디입니다." }, 403);
    const updatedAt = new Date().toISOString();
    await env.VAULT.put(key, JSON.stringify({ tokenHash, data, updatedAt }));
    return json({ ok: true, updatedAt });
  }
  if (action === "delete") {
    if (!rec || !safeEqual(rec.tokenHash, tokenHash)) return json({ message: "아이디 또는 비밀번호가 맞지 않습니다." }, 404);
    await env.VAULT.delete(key);
    return json({ ok: true });
  }
  return json({ message: "알 수 없는 요청입니다." }, 400);
}
