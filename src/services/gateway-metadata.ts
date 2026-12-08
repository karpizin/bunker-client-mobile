import { Capacitor, CapacitorHttp } from '@capacitor/core';

// Core health and version are public JSON endpoints without WebView CORS.
export async function fetchGatewayMetadata(url: string, init: RequestInit): Promise<Response> {
  if (!Capacitor.isNativePlatform()) return fetch(url, init);
  const result = await CapacitorHttp.get({
    url, connectTimeout: 3000, readTimeout: 3000, disableRedirects: true,
    responseType: 'text', headers: { 'Cache-Control': 'no-cache' },
  });
  const body = [204, 205, 304].includes(result.status) ? null :
    typeof result.data === 'string' ? result.data : JSON.stringify(result.data);
  return new Response(body, { status: result.status });
}
