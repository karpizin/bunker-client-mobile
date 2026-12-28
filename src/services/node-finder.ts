import { Capacitor, registerPlugin } from '@capacitor/core';
import { NODE_PORT } from './gateway-origin';
import { fetchGatewayMetadata } from './gateway-metadata';
import { distinctNodes, parseMarker, type FoundNode } from './node-marker';

interface NodeFinderPlugin {
  search(options: { port: number }): Promise<{ answers: { origin: string; marker: string }[] }>;
}

const NodeFinder = registerPlugin<NodeFinderPlugin>('NodeFinder');

/** Asks the devices of the current Wi-Fi network which of them is a node. */
export async function searchNodes(): Promise<FoundNode[]> {
  if (!Capacitor.isNativePlatform()) return [];
  const { answers } = await NodeFinder.search({ port: NODE_PORT });
  const found: FoundNode[] = [];
  for (const { origin, marker } of answers) {
    try {
      const node = parseMarker(JSON.parse(marker));
      if (node) found.push({ ...node, origin });
    } catch {
      // Some other device on the same port.
    }
  }
  return distinctNodes(found);
}

/** The node's marker, or null when the address belongs to something else. */
export async function readMarker(origin: string) {
  const response = await fetchGatewayMetadata(`${origin}/.well-known/bunker`, {
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(3000),
  });
  return response.ok ? parseMarker(await response.json().catch(() => null)) : null;
}
