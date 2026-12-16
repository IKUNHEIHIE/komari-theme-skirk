/* ---------------- REST ---------------- */
async function apiGet(path) {
  const res = await fetch(path, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
  if (!res.ok) {
    const e = new Error('HTTP ' + res.status);
    e.status = res.status;
    throw e;
  }
  const j = await res.json();
  return j && j.data !== undefined ? j.data : j;
}

export { apiGet };
