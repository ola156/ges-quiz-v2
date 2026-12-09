// A simple brake on repeated requests. It counts in the server's memory, so on Vercel each running copy keeps its own
// count: it stops spam and loops from one person, but it is not a hard global limit.
const hits = new Map();
let lastSweep = 0;

// True when this key has already used up `max` requests inside the last `windowMs`.
export function limited(key, max, windowMs, now = Date.now()) {
  if (now - lastSweep > 60000) {
    lastSweep = now;
    for (const [k, list] of hits) if (!list.length || now - list[list.length - 1] > windowMs * 2) hits.delete(k);
  }
  const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (list.length >= max) { hits.set(key, list); return true; }
  list.push(now);
  hits.set(key, list);
  return false;
}