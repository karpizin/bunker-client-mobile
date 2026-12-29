/** What a node says about itself before sign-in, at /.well-known/bunker. */
export type FoundNode = { id: string; title: string; origin: string };

/** The name people see, the same as the node's own. */
export function nodeTitle(id: string): string {
  return id ? `Bunker ${id.slice(0, 4).toUpperCase()}` : 'Bunker AI';
}

export function parseMarker(body: unknown): { id: string; title: string } | null {
  const marker = body as { schema?: unknown; id?: unknown; title?: unknown } | null;
  if (marker?.schema !== 'bunker.node/v1' || typeof marker.id !== 'string' || !/^[0-9a-f]{16}$/.test(marker.id)) return null;
  const title = typeof marker.title === 'string' ? marker.title.trim().slice(0, 40) : '';
  return { id: marker.id, title: title || nodeTitle(marker.id) };
}

/** One entry per node: the search can meet the same node twice. */
export function distinctNodes(found: FoundNode[]): FoundNode[] {
  const nodes = new Map<string, FoundNode>();
  for (const node of found) if (!nodes.has(node.id)) nodes.set(node.id, node);
  return [...nodes.values()].sort((a, b) => a.title.localeCompare(b.title));
}

/**
 * Stops before anything is sent when another node answers at a known address.
 * This catches a mix-up, not an attacker: the marker is not secret.
 */
export function assertSameNode(knownId: string, answered: { id: string } | null): void {
  if (knownId && answered?.id !== knownId) {
    throw new Error('По этому адресу отвечает другой узел. Если так и должно быть, выберите его в списке или введите адрес заново.');
  }
}
