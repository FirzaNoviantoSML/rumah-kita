import { RateLimited } from '../http'
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'

const prefix = 'scrypt$131072$8$1$'
const options = { N:131072, r:8, p:1, maxmem:160 * 1024 * 1024 }
let running = 0

export async function hashPassword(password:string, salt = randomBytes(16).toString('hex')) {
  if (running >= 3) throw new RateLimited(2)
  running++
  try {
    const key = await new Promise<Buffer>((resolve, reject) =>
      scrypt(password, salt, 64, options, (error, result) => error ? reject(error) : resolve(result)))
    return prefix + salt + '$' + key.toString('hex')
  } finally {
    running--
  }
}

export async function matchesPassword(password:string, stored:string | null) {
  const supported = stored?.startsWith(prefix) && /^[a-f0-9]{32}\$[a-f0-9]{128}$/.test(stored.slice(prefix.length))
  // Unknown email and unverified identity still pay the same scrypt cost.
  const digest = await hashPassword(password, supported ? stored?.split('$')[4] : undefined)
  return Boolean(supported && stored && timingSafeEqual(Buffer.from(digest), Buffer.from(stored)))
}
