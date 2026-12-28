const bytes = new TextEncoder()
const key = (data: BufferSource) =>
  crypto.subtle.importKey('raw', data, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])
export async function telegramUser(raw: string, token: string, now: number) {
  if (!token || !raw || raw.length > 8192) return null
  const q = new URLSearchParams(raw),
    hash = q.get('hash') || ''
  if (!/^[0-9a-f]{64}$/.test(hash) || Array.from(q.keys()).length !== new Set(q.keys()).size) return null
  q.delete('hash')
  q.sort()
  const secret = await crypto.subtle.sign(
    'HMAC',
    await key(bytes.encode('WebAppData')),
    bytes.encode(token),
  )
  const msg = Array.from(q, ([k, v]) => k + '=' + v).join('\n')
  if (
    !(await crypto.subtle.verify(
      'HMAC',
      await key(secret),
      Uint8Array.from(hash.match(/../g)!, (s) => parseInt(s, 16)),
      bytes.encode(msg),
    ))
  )
    return null
  const t = Number(q.get('auth_date')) * 1000
  if (!Number.isSafeInteger(t) || now - t > 3600000 || t > now + 30000) return null
  try {
    const id = JSON.parse(q.get('user') || '').id
    return Number.isSafeInteger(id) && id > 0 ? 'tg:' + id : null
  } catch {
    return null
  }
}
