const ALLOWED = new Set(['api.deezer.com', 'itunes.apple.com', 'api.audius.co', 'archive.org']);

export default async function handler(req, res) {
  const target = String(req.query?.url || '');
  try {
    const parsed = new URL(target);
    if (!ALLOWED.has(parsed.hostname)) {
      return res.status(403).json({ error: 'Host not allowed' });
    }
    const r = await fetch(target);
    const data = await r.json();
    res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=300');
    return res.status(200).json(data);
  } catch {
    return res.status(500).json({ error: 'Proxy failed' });
  }
}