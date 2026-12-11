function validRequest(raw) {
  return raw && typeof raw.url === 'string'
    && raw.url.startsWith('/plates/')
    && Number.isFinite(raw.elapsedMs)
    && ['sent', 'abandoned'].includes(raw.status);
}

function comparison(server) {
  if (server?.status === 'abandoned') {
    return { headline: '服务端连接中止', level: 'attention' };
  }
  if (!server) {
    return { headline: '未取得同次服务端记录', level: 'muted' };
  }
  return { headline: '同次请求可对照', level: 'success' };
}

export function matchServiceLedger(requests, resources) {
  const resourceByUrl = new Map();
  for (const entry of resources) {
    if (entry.asset !== 'plate') continue;
    resourceByUrl.set(entry.path + entry.search, entry);
  }
  const requestByUrl = new Map();
  for (const entry of requests) {
    if (validRequest(entry)) requestByUrl.set(entry.url, entry);
  }
  const rows = [];
  for (const [url, resource] of resourceByUrl) {
    const service = requestByUrl.get(url);
    rows.push({
      url,
      browserMs: resource.ms,
      serverMs: service?.elapsedMs,
      bytes: resource.transfer,
      ...comparison(service),
    });
  }
  return rows.reverse();
}

export async function fetchServiceLedger(signal) {
  const result = await fetch('/local/requests', {
    signal,
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  if (!result.ok) throw new Error('本机资料请求失败');
  const data = await result.json();
  if (!Array.isArray(data.requests)) throw new Error('本机资料格式有误');
  return data.requests;
}
