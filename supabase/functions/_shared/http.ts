export function corsHeaders(origin: string | null, siteUrl: string): HeadersInit {
  const allowedOrigin = siteUrl.replace(/\/$/, '');
  return {
    'Access-Control-Allow-Origin': origin === allowedOrigin ? allowedOrigin : 'null',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
    'Content-Type': 'application/json',
  };
}

export function jsonResponse(body: unknown, status: number, headers: HeadersInit): Response {
  return new Response(JSON.stringify(body), { status, headers });
}

export function isAllowedOrigin(request: Request, siteUrl: string): boolean {
  const origin = request.headers.get('origin');
  return origin === siteUrl.replace(/\/$/, '');
}
