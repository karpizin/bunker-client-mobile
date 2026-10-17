export async function firstAvailableHost(
  probes: Array<Promise<string | null>>,
  timeoutMs: number,
): Promise<string | null> {
  if (probes.length === 0) return null;

  const available = probes.map(async (probe) => {
    const host = await probe;
    if (!host) throw new Error('host unavailable');
    return host;
  });

  try {
    return await Promise.race([
      Promise.any(available),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
    ]);
  } catch {
    return null;
  }
}
