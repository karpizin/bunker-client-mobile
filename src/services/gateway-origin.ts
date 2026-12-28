/** The port on which a node's lan-ingress answers phones. */
export const NODE_PORT = 8787;

const HINT = 'По HTTP можно подключаться только к узлу в своей сети.';

/** True for this device, private IPv4 addresses and names of the local network. */
function isLocalHost(host: string): boolean {
  if (host === 'localhost' || host === '[::1]') return true;
  if (/^[a-z0-9-]+\.local$/.test(host)) return true;
  const parts = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(host)?.slice(1).map(Number);
  if (!parts) return false;
  const [a, b] = parts;
  return a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254);
}

export function gatewayOrigin(input: string): string {
  const address = input.trim();
  if (!address || /[\s\\]/.test(address)) {
    throw new Error('Введите адрес узла Bunker AI.');
  }
  const hasScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(address);
  let url: URL;
  try {
    url = new URL(hasScheme ? address : `http://${address}`);
  } catch {
    throw new Error('Проверьте имя, IP-адрес и порт узла.');
  }
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Укажите только адрес и порт узла, без пути и параметров.');
  }
  if (url.protocol === 'https:') return url.origin;
  if (url.protocol !== 'http:' || !isLocalHost(url.hostname)) throw new Error(HINT);
  if (!hasScheme && !url.port) url.port = String(NODE_PORT);
  return url.origin;
}
