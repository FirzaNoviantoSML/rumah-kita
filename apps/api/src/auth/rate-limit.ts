import { Injectable } from '@nestjs/common'
import type { IncomingMessage } from 'node:http'
import { RateLimited } from '../http'
import { fingerprint } from './sessions'

/** In-memory limiter per client address and per subject (email, session). Durable limits live in PostgreSQL. */
@Injectable()
export class RateLimiter {
  private readonly slots = new Map<string,{until:number,count:number}>()

  /** Never trusts forwarded address headers. Throws RateLimited with the seconds left in the window. */
  check(req:IncomingMessage, subject:string, action:string, perSubject = 15, perAddress = 120) {
    const now = Date.now()
    for (const [key,slot] of this.slots) if (slot.until<=now) this.slots.delete(key)
    for (const [key,max] of [[req.socket.remoteAddress ?? 'local',perAddress],[fingerprint(subject),perSubject]] as const) {
      const id = action + ':' + key
      const slot = this.slots.get(id) ?? {until:now+60000,count:0}
      this.slots.set(id,slot)
      if (++slot.count>max) throw new RateLimited((slot.until-now)/1000)
    }
  }
}
