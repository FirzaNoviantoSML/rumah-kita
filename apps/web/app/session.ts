import type { components } from '@rk/contracts'

export type Schema = components['schemas']
export type Profile = Schema['MyProfile']
export type Provider = Schema['PostAuthOauthStartDto']['provider']

import { ApiError, parseRetryAfter } from './errors'
export { ApiError, errorText } from './errors'

let access:string|undefined
let account:string|undefined
export function sessionVersion(){return generation}
let flight:Promise<string>|undefined
let generation = 0
let requests = new AbortController()

async function send<T>(path:string, method:string, body?:unknown, headers:Record<string,string>={}):Promise<T> {
  const version = generation
  const res = await fetch('/api/v1/'+path,{
    method,cache:'no-store',credentials:'same-origin',
    headers:body ? {...headers,'Content-Type':'application/json'} : headers,
    body:body ? JSON.stringify(body) : undefined,
    signal:AbortSignal.any([requests.signal,AbortSignal.timeout(20000)])
  })
  if (!res.ok) {
    let code:string|undefined
    try {
      const failure:unknown = await res.json()
      const value = (failure as {code?:unknown})?.code
      if (typeof value==='string') code=value
    } catch { /* non-JSON error body */ }
    throw new ApiError(res.status,parseRetryAfter(res.headers.get('Retry-After')),code)
  }
  const data = res.status===204 ? undefined : await res.json()
  if (version!==generation) throw new ApiError(401)
  return data
}

function reset() {
  generation++
  requests.abort()
  requests=new AbortController()
  access=undefined
  account=undefined
  flight=undefined
}

// Tabs only exchange sign-in and sign-out signals. Tokens never travel over the channel.
// The CSRF value lives in a cookie that scripts may read (rk_csrf), so a session survives closing every tab.
// The server compares the X-CSRF-Token header with a hash bound to the session, not with the cookie.
type SessionSignal='signed-in'|'signed-out'
let channel:BroadcastChannel|undefined
function signals() {
  if (typeof BroadcastChannel==='undefined') return undefined
  return channel ??= new BroadcastChannel('rk-session')
}
function announce(signal:SessionSignal) {
  const bus=signals()
  if (bus) bus.postMessage({type:signal})
  else try { localStorage.setItem('rk-session-signal',signal+' '+Date.now()) } catch { /* server still revokes */ }
}

export function watchSession(onSignal:(signal:SessionSignal)=>void) {
  const bus=signals()
  if (!bus) {
    const receive=(e:StorageEvent)=>{
      if(e.key!=='rk-session-signal') return
      const signal=e.newValue?.split(' ')[0]
      if(signal==='signed-in'||signal==='signed-out') { reset(); onSignal(signal) }
    }
    window.addEventListener('storage',receive)
    return ()=>window.removeEventListener('storage',receive)
  }
  const listen=(e:MessageEvent<{type?:string}>)=>{
    if (e.data?.type!=='signed-in' && e.data?.type!=='signed-out') return
    reset()
    onSignal(e.data.type)
  }
  bus.addEventListener('message',listen)
  return ()=>bus.removeEventListener('message',listen)
}

function csrfCookie():string|undefined {
  for (const part of document.cookie.split(';')) {
    const at=part.indexOf('=')
    const name=part.slice(0,at).trim()
    if (name==='rk_csrf' || name==='__Host-rk_csrf') {
      const value=part.slice(at+1).trim()
      return /^[a-f0-9]{64}$/.test(value) ? value : undefined
    }
  }
}

function remember(session:Schema['Session']) {
  if(account && account!==session.profileId) {
    reset()
    throw new ApiError(401)
  }
  account=session.profileId
  access=session.accessToken
  return access
}

function cookieHeaders() {
  const csrf=csrfCookie()
  if (!csrf) throw new ApiError(401)
  return {'X-CSRF-Token':csrf}
}

// Firefox reports a rejection from inside a lock callback as an uncaught page error even when the caller
// handles it, so the callback never rejects: the outcome is carried out and rethrown after the lock is released.
async function exclusive<T>(work:()=>Promise<T>):Promise<T> {
  if (!navigator.locks) return work()
  const outcome=await navigator.locks.request('rk-device-session',async ()=>{
    try { return {ok:true as const,value:await work()} }
    catch(error) { return {ok:false as const,error} }
  })
  if (!outcome.ok) throw outcome.error
  return outcome.value
}

function refresh(previous?:string):Promise<string> {
  if (access && access!==previous) return Promise.resolve(access)
  if (!csrfCookie()) return Promise.reject(new ApiError(401))
  const version=generation
  flight ??= exclusive(async ()=>{
    if (version!==generation) throw new ApiError(401)
    const csrf=csrfCookie()
    // Without Web Locks another tab may have just rotated the shared HttpOnly cookie.
    // Retry only for this same browser session. Never reuse a saved refresh value.
    for(let n=0;;n++) {
      if(version!==generation || csrf!==csrfCookie()) throw new ApiError(401)
      try { return remember(await send<Schema['Session']>('auth/refresh','POST',undefined,cookieHeaders())) }
      catch(error) {
        if(navigator.locks || n>=4 || !(error instanceof ApiError) || error.status!==401) throw error
        await new Promise(resolve=>setTimeout(resolve,80*(n+1)+Math.random()*180))
      }
    }
  }).finally(()=>{ if(version===generation) flight=undefined })
  return flight
}

export async function protectedRequest<T>(path:string,body?:unknown,method=body?'PUT':'GET',headers:Record<string,string>={}):Promise<T> {
  const started=generation
  const run=(token:string)=>send<T>(path,method,body,{...headers,Authorization:'Bearer '+token})
  const token=access ?? await refresh()
  try {return await run(token)}
  catch(error) {
    if (started!==generation || !(error instanceof ApiError) || error.status!==401) throw error
    return run(await refresh(token))
  }
}

export const loadProfile=()=>protectedRequest<Profile>('me')
export const saveProfile=(data:Schema['PutMeDto'])=>protectedRequest<Profile>('me',data)
export const chooseSpace=(spaceId:string)=>protectedRequest<Schema['Space']>('me/active-space',{spaceId})
export const spaces=(cursor?:string)=>protectedRequest<Schema['SpacePage']>('me/spaces'+(cursor?'?cursor='+encodeURIComponent(cursor):''))
export const register=(data:Schema['PostAuthRegisterDto'])=>send<Schema['PendingVerification']>('auth/register','POST',data)
export const resend=(data:Schema['PostAuthResendDto'])=>send<Schema['Accepted']>('auth/resend','POST',data)

// Password recovery and sign-in with a provider (public).
export const recover=(email:string)=>send<Schema['Accepted']>('auth/recovery','POST',{email})
export const resetPassword=(data:Schema['PostAuthResetDto'])=>send<void>('auth/reset','POST',data)
export const startSocial=(provider:Provider)=>send<Schema['Authorization']>('auth/oauth/start','POST',{provider})

// Account security (signed in).
export const reauthenticate=(password:string)=>protectedRequest<Schema['Reauth']>('me/reauth',{password},'POST')
export const startLink=(provider:Provider,purpose:'link'|'reauth')=>
  protectedRequest<Schema['Authorization']>('me/oauth/start',{provider,purpose},'POST')
export const finishLink=(data:Schema['PostMeOauthDto'])=>protectedRequest<Schema['OauthResult']>('me/oauth',data,'POST')
export const identities=()=>protectedRequest<Schema['IdentityList']>('me/identities')
export const unlinkIdentity=(id:string)=>protectedRequest<void>('me/identities/'+id,undefined,'DELETE')
export const deviceSessions=()=>protectedRequest<Schema['DeviceSessionList']>('me/sessions')
export const revokeDevice=(id:string)=>protectedRequest<void>('me/sessions/'+id,undefined,'DELETE')
export const logoutOthers=()=>protectedRequest<void>('me/sessions/logout-others',undefined,'POST')

export function destination(profile:Profile) {
  if (!profile.onboardingCompleted) return '/mulai'
  // Anak yang PIN-nya baru diatur wali wajib menggantinya lebih dulu.
  if (profile.accountKind==='managed' && profile.pinChangeRequired) return '/akun/pin'
  const room=profile.activeSpace
  return room && room.kind!=='personal' ? '/keluarga/'+room.id : '/saya'
}

function begin(session:Schema['Session']) {
  reset()
  remember(session)
  sessionStorage.removeItem('rk-registration')
  announce('signed-in')
}

export function loginChild(data:Schema['PostAuthChildDto']) {
  return exclusive(async ()=>{ begin(await send<Schema['Session']>('auth/child','POST',data)) })
}

export function authenticate(data:Schema['PostAuthLoginDto']|Schema['PostAuthVerifyDto']) {
  return exclusive(async ()=>{
    begin(await send<Schema['Session']>('code' in data?'auth/verify':'auth/login','POST',data))
  })
}

export function finishSocial(data:Schema['PostAuthOauthDto']) {
  return exclusive(async ()=>{ begin(await send<Schema['Session']>('auth/oauth','POST',data)) })
}

export function logout() {
  return exclusive(async ()=>{
    try {await send<void>('auth/logout','POST',undefined,cookieHeaders())}
    catch(error) { if (!(error instanceof ApiError) || error.status!==401) throw error }
    reset()
    announce('signed-out')
  })
}

/** After the server revoked this device's own session (logout everywhere or revoking the current device). */
export function dropLocalSession() {
  reset()
  announce('signed-out')
}

export async function logoutEverywhere() {
  await protectedRequest<void>('me/sessions/logout-all',undefined,'POST')
  dropLocalSession()
}

// Used by public pages. Returns nothing when this browser has no usable session, without extra requests.
export async function resumeSession():Promise<Profile|undefined> {
  try { return await loadProfile() } catch { return undefined }
}

// One-time message carried across a redirect in this tab (for example "password changed").
const noticeKey='rk-notice'
export const setNotice=(text:string)=>sessionStorage.setItem(noticeKey,text)
export function takeNotice():string|undefined {
  const text=sessionStorage.getItem(noticeKey)
  if (text) sessionStorage.removeItem(noticeKey)
  return text ?? undefined
}

export function signedInPath(fallback:string) {
  const path=sessionStorage.getItem('rk-family-link')
  sessionStorage.removeItem('rk-family-link')
  return path && /^\/keluarga\/[0-9a-f-]{36}(?:\/(?:anggota(?:\/[0-9a-f-]{36})?|anak(?:\/[0-9a-f-]{36})?|pengaturan|peran|undangan))?$/.test(path)?path:fallback
}
