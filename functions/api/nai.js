// Cloudflare Pages Function: NovelAI 이미지 생성 프록시
// - 요청 본문과 Authorization 헤더를 그대로 NovelAI에 전달합니다.
// - 키/본문을 로그에 남기거나 저장하지 않습니다.
const UPSTREAM = "https://image.novelai.net/ai/generate-image";

export async function onRequestPost({ request }) {
  const auth = request.headers.get("Authorization") || "";
  if (!auth) {
    return new Response(JSON.stringify({ message: "Authorization 헤더가 없습니다." }), {
      status: 401,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }
  const body = await request.text();
  let upstream;
  try {
    upstream = await fetch(UPSTREAM, {
      method: "POST",
      headers: { Authorization: auth, "Content-Type": "application/json" },
      body,
    });
  } catch (e) {
    return new Response(JSON.stringify({ message: "NovelAI 서버에 연결하지 못했습니다." }), {
      status: 502,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }
  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      "Content-Type": upstream.headers.get("Content-Type") || "application/octet-stream",
      "Cache-Control": "no-store",
    },
  });
}

export async function onRequestOptions() {
  return new Response(null, { status: 204 });
}
