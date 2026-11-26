/* Thin fetch wrapper for the PHP API (XAMPP / WAMP). */
const API_BASE = 'api';   // relative to index.html

async function api(path, options = {}) {
  const opts = {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  };
  if (opts.body && typeof opts.body === 'object') {
    opts.body = JSON.stringify(opts.body);
  }
  const res = await fetch(`${API_BASE}/${path}`, opts);
  const data = await res.json().catch(() => ({ ok: false, error: 'Invalid JSON response' }));
  if (!res.ok || data.ok === false) {
    const msg = data.error || data.msg || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data;
}
