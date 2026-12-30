import {useEffect,useRef,useState} from 'react'
import {registerDraft} from '../draft'
import {ApiError,type Schema} from '../session'
import {openPrivate,sealPrivate,type Keys} from '../vault-client'
import {vaultRequest} from './vault-request'

export type Entry={id:string;revision:number;text:string;day:string}
const domain='rk-diary-draft-v1'

export function useDiaryDraft(keys:Keys,spaceId:string,close:()=>void) {
  const path='me/diary-drafts/'+spaceId
  const [ready,setReady]=useState(false)
  const [initial,setInitial]=useState<Entry|null>()
  const [status,setStatus]=useState('')
  const [error,setError]=useState('')
  const version=useRef<string|null>(null)
  const pending=useRef<Entry|undefined>(undefined)
  const editVersion=useRef(0)
  const chain=useRef(Promise.resolve())
  const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
  const live=useRef(true)
  const unregister=useRef<(()=>void)|undefined>(undefined)
  const closing=useRef(close)
  closing.current=close

  function report(failure:unknown,message:string) {
    if(!live.current)return
    if(failure instanceof ApiError&&[401,403].includes(failure.status))closing.current()
    else setError(failure instanceof ApiError&&failure.status===409
      ?'Draf berubah di tab lain. Salin tulisanmu sebelum memuat ulang.':message)
  }

  useEffect(()=>{
    let active=true
    live.current=true
    async function restore(){
      const {draft}=await vaultRequest<Schema['DiaryDraftState']>(
        keys,['diary-draft','get',spaceId,null,null,null],path,'GET')
      const entry:Entry|null=draft?JSON.parse(await openPrivate(keys,domain,[spaceId,draft.version],draft.ciphertext)):null
      if(entry&&(typeof entry.id!=='string'||typeof entry.text!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(entry.day)
        ||!Number.isSafeInteger(entry.revision)||entry.revision<0))throw Error()
      if(!active)return
      version.current=draft?.version??null
      setInitial(entry)
      setReady(true)
      if(entry)setStatus('Draf privat dipulihkan.')
    }
    void restore().catch(failure=>{if(active)report(failure,'Draf belum bisa dibuka. Kunci lalu buka kembali.')})
    return ()=>{
      active=false
      live.current=false
      clearTimeout(timer.current)
      unregister.current?.()
      pending.current=undefined
    }
  },[keys,spaceId,path])

  function flush(){
    clearTimeout(timer.current)
    const entry=pending.current
    if(!entry)return chain.current
    const attempt=editVersion.current
    pending.current=undefined
    chain.current=chain.current.catch(()=>{}).then(async()=>{
      if(!live.current)return
      const next=crypto.randomUUID()
      const ciphertext=await sealPrivate(keys,domain,[spaceId,next],JSON.stringify(entry))
      if(!live.current)return
      await vaultRequest(keys,['diary-draft','put',spaceId,version.current,next,ciphertext],path,'PUT',
        {previous:version.current,version:next,ciphertext})
      version.current=next
      if(live.current&&!pending.current){setError('');setStatus('Draf privat tersimpan selama 30 hari.')}
    }).catch(failure=>{
      if(live.current&&editVersion.current===attempt)pending.current??=entry
      report(failure,'Draf belum tersimpan. Periksa koneksi lalu coba lagi.')
      throw failure
    })
    return chain.current
  }

  function change(entry:Entry) {
    editVersion.current++
    pending.current=entry
    unregister.current?.()
    unregister.current=registerDraft(flush)
    setStatus('Menyimpan draf…')
    clearTimeout(timer.current)
    timer.current=setTimeout(()=>void flush().catch(()=>{}),900)
  }

  async function discard(){
    clearTimeout(timer.current)
    await chain.current.catch(()=>{})
    if(version.current){
      const previous=version.current
      await vaultRequest(keys,['diary-draft','delete',spaceId,previous,null,null],path,'DELETE',undefined,
        {'X-Diary-Draft-Version':previous})
    }
    version.current=null
    pending.current=undefined
    unregister.current?.()
    setStatus('')
    setError('')
    setInitial(null)
  }

  return {ready,initial,status,error,flush,change,discard}
}
