import {argon2idAsync} from '@noble/hashes/argon2.js'
import type {components} from '@rk/contracts'

type Status=components['schemas']['VaultStatus']
type Proof=components['schemas']['VaultEnvelope']
type Bundle={publicKey:string,salt:string,pass:string,recovery?:string}
export type Keys={signing:CryptoKey,dek:CryptoKey,moodIndex:CryptoKey,profileId:string,keyVersion:number}
const bytes=(text:string)=>new TextEncoder().encode(text)
const hex=(data:Uint8Array)=>Array.from(data,n=>n.toString(16).padStart(2,'0')).join('')
function unhex(text:string) {
  if(!/^(?:[a-f0-9]{2})+$/.test(text)) throw Error('Format kunci tidak sah.')
  return Uint8Array.from(text.match(/../g)!,p=>parseInt(p,16))
}
const random=(length:number)=>crypto.getRandomValues(new Uint8Array(length))
const aes=(key:Uint8Array<ArrayBuffer>)=>crypto.subtle.importKey('raw',key,'AES-GCM',false,['encrypt','decrypt'])
const signing={name:'ECDSA',namedCurve:'P-256'}
const signature={name:'ECDSA',hash:'SHA-256'}
const pack=(...values:unknown[])=>bytes(JSON.stringify(values))
function encode(data:Uint8Array){
  return btoa(String.fromCharCode(...data)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
}
async function derive(secret:string,salt:Uint8Array) {
  if([...secret].length<12||/^\d+$/.test(secret)||secret.trim()!==secret||bytes(secret).length>96)
    throw Error('Gunakan frasa Vault 12 karakter atau lebih, maksimal 96 bita, dengan huruf atau simbol.')
  const key=await argon2idAsync(secret,salt,{m:19456,t:2,p:1,dkLen:32})
  try{return await aes(new Uint8Array(key))}finally{key.fill(0)}
}
async function seal(key:CryptoKey,plain:Uint8Array<ArrayBuffer>,additionalData:Uint8Array<ArrayBuffer>){
  const iv=random(12)
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},key,plain)
  return hex(iv)+hex(new Uint8Array(data))
}
async function open(key:CryptoKey,wrapped:string,additionalData:Uint8Array<ArrayBuffer>){
  const raw=unhex(wrapped)
  return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:raw.slice(0,12),additionalData},key,raw.slice(12)))
}
function wrapContext(status:Status,kind:string,version:number,publicKey:string){
  return pack('rk-wrap-v1',status.profileId,kind,status.keyVersion,version,publicKey)
}
async function wrap(status:Status,raw:Uint8Array<ArrayBuffer>,publicKey:string,secret:string,recovery?:string):Promise<Bundle>{
  const salt=random(16)
  const version=status.wrapVersion+1
  const pass=await seal(await derive(secret,salt),raw,wrapContext(status,'pass',version,publicKey))
  const backup=recovery?await seal(await aes(unhex(recovery)),raw,wrapContext(status,'recovery',version,publicKey)):undefined
  return {salt:hex(salt),pass,recovery:backup,publicKey}
}
async function importKeys(status:Status,raw:Uint8Array<ArrayBuffer>,publicKey:string):Promise<Keys>{
  const point=unhex(publicKey)
  const key=await crypto.subtle.importKey('jwk',{kty:'EC',crv:'P-256',x:encode(point.slice(1,33)),
    y:encode(point.slice(33)),d:encode(raw.slice(32))},signing,false,['sign'])
  const material=await crypto.subtle.importKey('raw',raw.subarray(0,32),'HKDF',false,['deriveKey'])
  const moodIndex=await crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',
    salt:bytes(status.profileId),info:bytes('rk-mood-day-index-v1')},material,
    {name:'HMAC',hash:'SHA-256',length:256},false,['sign'])
  return {signing:key,dek:await aes(raw.slice(0,32)),moodIndex,profileId:status.profileId,keyVersion:status.keyVersion}
}

export async function moodDayId(keys:Keys,day:string){
  const id=new Uint8Array(await crypto.subtle.sign('HMAC',keys.moodIndex,bytes(day))).subarray(0,16)
  id[6]=(id[6]&15)|64
  id[8]=(id[8]&63)|128
  const value=hex(id)
  return [value.slice(0,8),value.slice(8,12),value.slice(12,16),value.slice(16,20),value.slice(20)].join('-')
}

export function recoveryKey(){return hex(random(32))}
export async function enroll(status:Status,secret:string,recovery?:string){
  if(status.exists||status.purpose!=='create')throw Error('Vault sudah ada.')
  const pair=await crypto.subtle.generateKey(signing,true,['sign','verify'])
  const publicKey=hex(new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey)))
  const jwk=await crypto.subtle.exportKey('jwk',pair.privateKey)
  const raw=random(64)
  raw.set(Uint8Array.from(atob(jwk.d!.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0)),32)
  try {
    const bundle=await wrap(status,raw,publicKey,secret,recovery)
    return sign(status,await importKeys(status,raw,publicKey),bundle)
  }finally{raw.fill(0)}
}
export async function unlock(status:Status,secret:string,method:'pass'|'recovery'='pass',next?:string,newRecovery?:string){
  if(!status.exists||!status.publicKey||!status.salt||!status[method])throw Error('Vault tidak tersedia.')
  const key=method==='pass'?await derive(secret,unhex(status.salt)):await aes(unhex(secret))
  const raw=await open(key,status[method]!,wrapContext(status,method,status.wrapVersion,status.publicKey))
  try {
    const keys=await importKeys(status,raw,status.publicKey)
    if(next){
      const bundle=await wrap(status,raw,status.publicKey,next,newRecovery)
      return {proof:await sign(status,keys,{salt:bundle.salt,pass:bundle.pass,recovery:bundle.recovery})}
    }
    return {keys,proof:await sign(status,keys)}
  }finally{raw.fill(0)}
}
export async function sign(status:Status,keys:Keys,bundle:Partial<Bundle>={},binding:unknown=null):Promise<Proof>{
  if(keys.profileId!==status.profileId||keys.keyVersion!==status.keyVersion)throw Error('Vault berbeda.')
  const {challenge,wrapVersion,sessionId,profileId,purpose,keyVersion,expiresAt}=status
  const {publicKey,salt,pass,recovery}=bundle
  const message=pack('rk-vault-v1',challenge,sessionId,profileId,purpose,keyVersion,wrapVersion,
    expiresAt,publicKey??null,salt??null,pass??null,recovery??null,binding)
  const proof=await crypto.subtle.sign(signature,keys.signing,message)
  return {challenge,wrapVersion,signature:hex(new Uint8Array(proof)),...bundle}
}
const entryContext=(keys:Keys,id:string,revision:number)=>pack('rk-diary-v1',keys.profileId,id,keys.keyVersion,revision)
export function encryptEntry(keys:Keys,id:string,revision:number,content:string){
  return seal(keys.dek,bytes(content),entryContext(keys,id,revision))
}
export async function decryptEntry(keys:Keys,id:string,revision:number,ciphertext:string){
  const data=await open(keys.dek,ciphertext,entryContext(keys,id,revision))
  return new TextDecoder('utf-8',{fatal:true}).decode(data)
}

export function sealPrivate(keys:Keys,domain:string,identity:unknown[],content:string){
  return seal(keys.dek,bytes(content),pack(domain,keys.profileId,keys.keyVersion,...identity))
}

export async function openPrivate(keys:Keys,domain:string,identity:unknown[],ciphertext:string){
  const raw=await open(keys.dek,ciphertext,pack(domain,keys.profileId,keys.keyVersion,...identity))
  return new TextDecoder('utf-8',{fatal:true}).decode(raw)
}

const exchange={name:'ECDH',namedCurve:'P-256'}
type Recipient=components['schemas']['DiaryRecipientKey']
type Reader=components['schemas']['DiaryReaderEnvelope']
type SharedEntry=components['schemas']['EncryptedSharedDiary']

export async function recipientFingerprint(publicKey:string){
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',unhex(publicKey))))
}

export async function createRecipient(keys:Keys):Promise<Recipient> {
  const pair=await crypto.subtle.generateKey(exchange,true,['deriveBits'])
  const publicKey=hex(new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey)))
  const jwk=await crypto.subtle.exportKey('jwk',pair.privateKey)
  const raw=Uint8Array.from(atob(jwk.d!.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
  const version=crypto.randomUUID()
  try {
    const wrappedKey=await seal(keys.dek,raw,pack('rk-recipient-v1',keys.profileId,keys.keyVersion,version,publicKey))
    return {version,publicKey,wrappedKey}
  }finally{raw.fill(0)}
}

export async function openRecipient(keys:Keys,recipient:Recipient){
  const {version,publicKey,wrappedKey}=recipient
  const point=unhex(publicKey)
  const raw=await open(keys.dek,wrappedKey,pack('rk-recipient-v1',keys.profileId,keys.keyVersion,version,publicKey))
  try {
    return await crypto.subtle.importKey('jwk',{kty:'EC',crv:'P-256',x:encode(point.slice(1,33)),
      y:encode(point.slice(33)),d:encode(raw)},exchange,false,['deriveBits'])
  }finally{raw.fill(0)}
}

async function readerKey(privateKey:CryptoKey,publicKey:string,context:Uint8Array<ArrayBuffer>){
  const publicPoint=await crypto.subtle.importKey('raw',unhex(publicKey),exchange,false,[])
  const secret=new Uint8Array(await crypto.subtle.deriveBits({name:'ECDH',public:publicPoint},privateKey,256))
  try {
    const hkdf=await crypto.subtle.importKey('raw',secret,'HKDF',false,['deriveKey'])
    return await crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:context,info:bytes('rk-diary-reader-key-v1')},
      hkdf,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
  }finally{secret.fill(0)}
}

type ShareContext={authorId:string,id:string,revision:number,accessRevision:number}
const shareContext=(room:string,entry:ShareContext)=>
  ['rk-diary-share-v1',room,entry.authorId,entry.id,entry.revision,entry.accessRevision]

export async function sealShare(room:string,entry:ShareContext,content:string,
  readers:Pick<Reader,'memberId'|'keyVersion'|'publicKey'>[]) {
  const context=shareContext(room,entry)
  const raw=random(32)
  try {
    const ciphertext=await seal(await aes(raw),bytes(content),pack(...context))
    const recipients=await Promise.all(readers.map(async reader=>{
      const pair=await crypto.subtle.generateKey(exchange,false,['deriveBits'])
      const ephemeralKey=hex(new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey)))
      const aad=pack(...context,reader.memberId,reader.keyVersion,reader.publicKey,ephemeralKey)
      const wrappedKey=await seal(await readerKey(pair.privateKey,reader.publicKey,aad),raw,aad)
      return {...reader,ephemeralKey,wrappedKey}
    }))
    return {ciphertext,recipients}
  }finally{raw.fill(0)}
}

export async function openShare(room:string,entry:SharedEntry,recipient:Recipient,privateKey:CryptoKey){
  if(entry.keyVersion!==recipient.version)throw Error('Kunci penerima berubah.')
  const context=shareContext(room,entry)
  const aad=pack(...context,entry.memberId,entry.keyVersion,recipient.publicKey,entry.ephemeralKey)
  const raw=await open(await readerKey(privateKey,entry.ephemeralKey,aad),entry.wrappedKey,aad)
  try {
    const plain=await open(await aes(raw),entry.ciphertext,pack(...context))
    return new TextDecoder('utf-8',{fatal:true}).decode(plain)
  }finally{raw.fill(0)}
}
