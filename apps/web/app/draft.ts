'use client'

import { useEffect, useRef, useState } from 'react'
import { protectedRequest, sessionVersion, type Schema } from './session'

// One active editor in the shell. Capture the original URL and revision before changing routes.
let pending:(()=>Promise<void>)|undefined
export function flushDraft(){return pending}
export function registerDraft(save:()=>Promise<void>) {
  pending=save
  return ()=>{ if(pending===save)pending=undefined }
}

export function useDraft(spaceId:string,key:string,enabled=true) {
  const path='spaces/'+spaceId+'/drafts/'+key
  const [initial,setInitial]=useState<string>()
  const [status,setStatus]=useState('')
  const [failed,setFailed]=useState(false)
  const version=useRef(sessionVersion())
  const revision=useRef<string|undefined>(undefined)
  const chain=useRef(Promise.resolve())
  const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
  const attempt=useRef(0)
  const dirty=useRef<string|undefined>(undefined)
  useEffect(()=>{
    if(!enabled)return
    let active=true
    void protectedRequest<Schema['Draft']>(path).then(d=>{
      if(!active) return
      revision.current=d.revision
      setInitial(d.content??'')
      if(d.content) setStatus('Draf privat dipulihkan.')
    }).catch(()=>{if(active) setFailed(true)})
    return ()=>{
      active=false
      pending=undefined
      if(dirty.current!==undefined) void save().catch(()=>{})
    }
  },[path,enabled])

  function save() {
    clearTimeout(timer.current)
    const content=dirty.current
    if(content===undefined) return chain.current
    dirty.current=undefined
    const current=++attempt.current
    chain.current=chain.current.catch(()=>{}).then(async()=>{
      if(version.current!==sessionVersion()) throw new Error('Sesi berubah')
      const d=await protectedRequest<Schema['Draft']>(path,{content,revision:revision.current})
      revision.current=d.revision
      if(current===attempt.current && dirty.current===undefined) setStatus(content?'Draf privat tersimpan selama 30 hari.':'')
    }).catch(error=>{
      if(current===attempt.current && dirty.current===undefined) dirty.current=content
      setStatus('Draf belum tersimpan. Periksa koneksi atau muat ulang jika draf berubah di tab lain.')
      throw error
    })
    return chain.current
  }
  function change(content:string) {
    dirty.current=content
    pending=save
    setStatus('Menyimpan draf…')
    clearTimeout(timer.current)
    timer.current=setTimeout(()=>void save().catch(()=>{}),450)
  }
  async function clear(){
    dirty.current=''
    await save()
    pending=undefined
  }
  return {initial,failed,status,change,save,clear}
}
