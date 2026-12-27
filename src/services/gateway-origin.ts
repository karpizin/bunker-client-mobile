export function gatewayOrigin(input: string, legacyPort?: number): string {
  const address = input.trim();
  if (!address || /[\s\\]/.test(address)) {
    throw new Error('Введите адрес узла Bunker AI.');
  }
  const hasScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(address);
  let url: URL;
  try {
    url = new URL(hasScheme ? address : `https://${address}`);
  } catch {
    throw new Error('Проверьте имя, IP-адрес и порт узла.');
  }
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Укажите только адрес и порт узла, без пути и параметров.');
  }
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) {
    throw new Error('Для подключения к узлу по сети нужен HTTPS.');
  }
  if (!hasScheme && !url.port && legacyPort) url.port = String(legacyPort);
  return url.origin;
}
