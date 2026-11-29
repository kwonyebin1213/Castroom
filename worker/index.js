const MODEL = 'gpt-image-2.5-flare';
const MAX = 8 * 1024 * 1024;
const decode64 = (value) => Uint8Array.from(atob(value), (byte) => byte.charCodeAt(0));
const json = (data, status = 200) => Response.json(data, {
  status, headers: { 'Cache-Control': 'no-store' }
});

async function generate(request, env) {
  if (request.headers.get('Origin') !== new URL(request.url).origin) {
    return json({ error: '스튜디오에서 생성 요청을 보내주세요.' }, 403);
  }
  if (!env.OPENAI_API_KEY) return json({ error: '이미지 생성 API 키가 아직 설정되지 않았습니다.' }, 503);
  if (Number(request.headers.get('Content-Length')) > MAX + 65536) {
    return json({ error: '8MB 이하 이미지를 올려주세요.' }, 413);
  }
  let input;
  try {
    input = await request.formData();
  } catch {
    return json({ error: '이미지 업로드 형식을 확인해주세요.' }, 400);
  }
  const id = String(input.get('model') ?? '');
  const file = input.get('product');
  const backdrop = input.get('background');
  const backgrounds = { studio: 'neutral seamless fashion studio', white: 'solid soft white background', gray: 'muted gray gradient background' };
  if (!Object.hasOwn(assets, id) || !Object.hasOwn(backgrounds, backdrop) ||
      !(file instanceof File) || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      !file.size || file.size > MAX) {
    return json({ error: '모델과 배경을 선택하고 8MB 이하 JPG, PNG, WebP를 올려주세요.' }, 400);
  }
  const payload = new FormData();
  payload.set('model', MODEL);
  payload.set('size', '1024x1536');
  payload.set('output_format', 'jpeg');
  payload.set('prompt', 'Create one realistic vertical ecommerce fashion photograph. The first reference is the casted adult person: preserve their identity, face, hairstyle and proportions. The second reference is the exact product: show the person naturally wearing or carrying it, preserving color, construction, pattern and visible branding. Replace any conflicting wardrobe with the product. Compose for product visibility with natural soft lighting and a ' + backgrounds[backdrop] + '.');
  payload.append('image[]', new Blob([decode64(assets[id])], { type: 'image/jpeg' }), 'castroom-model.jpg');
  const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type];
  payload.append('image[]', file, 'product.' + extension);
  try {
    const upstream = await fetch('https://api.openai.com/v1/images/edits', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + env.OPENAI_API_KEY },
      body: payload, signal: AbortSignal.timeout(125000)
    });
    if (!upstream.ok) {
      if (upstream.status === 429) return json({ error: 'API 사용량 한도에 도달했습니다. 잠시 후 다시 시도해주세요.' }, 429);
      if (upstream.status === 401 || upstream.status === 403) return json({ error: 'OpenAI 프로젝트의 API 키와 모델 접근 권한을 확인해주세요.' }, 502);
      return json({ error: '이미지 생성 요청을 처리하지 못했습니다. 상품 사진을 확인한 뒤 다시 시도해주세요.' }, 502);
    }
    const result = await upstream.json();
    if (!result.data?.[0]?.b64_json) return json({ error: '생성된 이미지가 없습니다.' }, 502);
    return new Response(decode64(result.data[0].b64_json), {
      headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store' }
    });
  } catch {
    return json({ error: '이미지 생성 연결이 지연됐습니다. 다시 시도해주세요.' }, 504);
  }
}

export default {
  async fetch(request, env = {}) {
    const path = new URL(request.url).pathname;
    if (request.method === 'GET' && path === '/') return new Response(html, {
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff' }
    });
    if (request.method === 'GET' && path === '/api/status') return json({ ready: Boolean(env.OPENAI_API_KEY), model: MODEL });
    if (request.method === 'POST' && path === '/api/generate') return generate(request, env);
    const artworkName = path.startsWith('/art/') ? path.slice(5) : '';
    if (request.method === 'GET' && Object.hasOwn(artwork, artworkName)) {
      return new Response(decode64(artwork[artworkName]), {
        headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=3600' }
      });
    }
    const asset = path.match(/^\/models\/(0[1-5])\.jpg$/);
    if (request.method === 'GET' && asset) return new Response(decode64(assets[asset[1]]), {
      headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=3600' }
    });
    return json({ error: '페이지를 찾을 수 없습니다.' }, 404);
  }
};
