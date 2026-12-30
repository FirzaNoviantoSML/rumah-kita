import {useEffect,useState} from 'react'
import {Button,ErrorState,Input,Loading,Modal,Notice,Panel} from '@rk/ui'
import {useSpaces} from '../shell'
import {ApiError,type Schema} from '../session'
import {createRecipient,openRecipient,openShare,recipientFingerprint,sealShare,type Keys} from '../vault-client'
import type {Entry} from './diary-draft'
import {vaultRequest} from './vault-request'

type Audience=Schema['DiaryAudienceState']
type Candidate=Schema['DiaryRecipientDirectory']['items'][number]
type Recipient=Schema['DiaryRecipientKey']
type SharedEntry=Schema['EncryptedSharedDiary']

function shareRequest<T>(keys:Keys,action:string,path:string,spaceId:string|null=null,
  entry:string|null=null,binding:unknown=null,body?:unknown){
  return vaultRequest<T>(keys,['sharing',action,spaceId,entry,binding],path,body?'PUT':'GET',body)
}

function FamilyChoice({spaceId,onChange,busy}:{spaceId:string;onChange:(id:string)=>void;busy?:boolean}) {
  const {items,failed,reload}=useSpaces()
  return <div className="rk-field">
    <label htmlFor="rk-share-room">Ruang keluarga</label>
    <select id="rk-share-room" disabled={busy||!items} value={spaceId} onChange={event=>onChange(event.target.value)}>
      <option value="">Pilih keluarga</option>
      {items?.filter(room=>room.kind!=='personal').map(room=><option key={room.id} value={room.id}>{room.label}</option>)}
    </select>
    {failed&&<ErrorState retry={reload}>{failed}</ErrorState>}
  </div>
}

export function ShareEditor({keys,entry,dismiss,lock}:{keys:Keys;entry:Entry;dismiss:()=>void;lock:()=>void}) {
  const [audience,setAudience]=useState<Audience>()
  const [mode,setMode]=useState<Audience['mode']>('private')
  const [spaceId,setSpace]=useState('')
  const [candidates,setCandidates]=useState<Candidate[]>()
  const [members,setMembers]=useState<string[]>([])
  const [fingerprints,setFingerprints]=useState<Record<string,string>>({})
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  const [busy,setBusy]=useState(false)
  const path='me/diaries/'+entry.id+'/audience'
  function fail(failure:unknown,reason:string) {
    if(failure instanceof ApiError&&[401,403].includes(failure.status))lock()
    else setError(failure instanceof ApiError&&failure.status===409?'Entri, penerima, atau akses berubah. Tutup dan buka kembali pengaturan pembaca.':reason)
  }

  useEffect(()=>{
    let active=true
    void shareRequest<Audience>(keys,'get-audience',path,null,entry.id).then(current=>{
      if(!active)return
      setAudience(current);setSpace(current.spaceId??'');setMode(current.mode);setMembers(current.memberIds)
    }).catch(failure=>{if(active)fail(failure,'Pengaturan pembaca belum bisa dimuat.')})
    return ()=>{active=false}
  },[keys,path,entry.id])

  useEffect(()=>{
    if(!spaceId||mode==='private')return
    let active=true
    void shareRequest<Schema['DiaryRecipientDirectory']>(
      keys,'directory','spaces/'+spaceId+'/diary-recipients',spaceId
    ).then(result=>{if(active)setCandidates(result.items)})
      .catch(failure=>{if(active)fail(failure,'Daftar penerima belum bisa dimuat.')})
    return ()=>{active=false}
  },[keys,spaceId,mode])

  const requested=candidates?.filter(candidate=>mode==='family'||members.includes(candidate.memberId))
  function chooseSpace(id:string){
    setCandidates(undefined);setMembers([]);setFingerprints({});setSpace(id)
  }
  async function save(){
    if(!audience||busy)return
    setBusy(true);setError('');setMessage('')
    try {
      const room=mode==='private'?null:spaceId
      const next:Schema['DiaryAudienceWrite']={mode,spaceId:room,revision:entry.revision,
        accessRevision:audience.accessRevision,ciphertext:null,recipients:[]}
      if(room){
        if(!requested?.length||requested.length>100)throw Error('Pilih 1–100 anggota dengan kunci penerima aktif.')
        const readers=await Promise.all(requested.map(async member=>{
          if(!member.publicKey||!member.version)throw Error('Ada anggota yang belum menyiapkan kunci penerima.')
          const entered=fingerprints[member.memberId]?.replace(/[\s-]/g,'').toLowerCase()
          if(entered!==await recipientFingerprint(member.publicKey))
            throw Error('Fingerprint belum cocok. Konfirmasi langsung dengan setiap penerima.')
          return {memberId:member.memberId,keyVersion:member.version,publicKey:member.publicKey}
        }))
        Object.assign(next,await sealShare(room,{authorId:keys.profileId,id:entry.id,revision:entry.revision,
          accessRevision:audience.accessRevision+1},JSON.stringify({day:entry.day,text:entry.text}),readers))
      }
      const boxes=next.recipients.map(member=>[member.memberId,member.keyVersion,member.publicKey,member.ephemeralKey,member.wrappedKey])
      setAudience(await shareRequest<Audience>(keys,'put-audience',path,room,entry.id,
        [next.mode,next.revision,next.accessRevision,next.ciphertext,boxes],next))
      setMessage(room?'Pembaca diperbarui.':'Entri sekarang privat.')
    }catch(failure){fail(failure,failure instanceof Error&&!(failure instanceof ApiError)?failure.message:'Pembaca belum bisa diperbarui.')}
    finally{setBusy(false)}
  }

  return <Modal title="Atur pembaca diary" onClose={()=>{if(!busy)dismiss()}}>
    {error&&<ErrorState>{error}</ErrorState>}
    {message&&<p role="status">{message}</p>}
    {!audience&&!error&&<Loading>Memeriksa pembaca…</Loading>}
    {audience&&<form className="rk-stack" onSubmit={event=>{event.preventDefault();void save()}}>
      {audience.mode!=='private'&&<Notice>{audience.publishedRevision!==entry.revision
        ?'Isi berubah. Bagikan lagi untuk menerbitkan versi terbaru.'
        :'Pencabutan menghentikan akses berikutnya. Penerima masih bisa menyimpan salinan dan screenshot.'}</Notice>}
      <div className="rk-field"><label htmlFor="rk-share-mode">Siapa yang boleh membaca?</label>
        <select id="rk-share-mode" value={mode} disabled={busy} onChange={event=>setMode(event.target.value as Audience['mode'])}>
          <option value="private">Hanya saya</option>
          <option value="selected">Anggota yang saya pilih</option>
          <option value="family">Anggota aktif satu keluarga</option>
        </select></div>
      {mode!=='private'&&<>
        <Notice>Minta setiap penerima mengirim fingerprint melalui saluran terpisah yang telah kamu kenali. Akun kelolaan dan profil tanpa login tidak tersedia sebagai penerima.</Notice>
        <FamilyChoice spaceId={spaceId} onChange={chooseSpace} busy={busy}/>
        {spaceId&&!candidates&&!error&&<Loading>Memuat penerima…</Loading>}
        {candidates?.length===0&&<Notice>Belum ada calon penerima di keluarga ini.</Notice>}
        {candidates?.map(member=><div className="rk-stack" key={member.memberId}>
          {mode==='selected'?<label className="rk-check"><input type="checkbox" disabled={busy||!member.publicKey}
            checked={members.includes(member.memberId)} onChange={event=>setMembers(event.target.checked
              ?[...members,member.memberId]:members.filter(id=>id!==member.memberId))}/>{member.label}</label>:<strong>{member.label}</strong>}
          {!member.publicKey?<small>Kunci penerima belum siap</small>:
            (mode==='family'||members.includes(member.memberId))&&<Input label={'Fingerprint '+member.label} required
              disabled={busy} autoComplete="off" spellCheck={false} value={fingerprints[member.memberId]??''}
              onChange={event=>setFingerprints({...fingerprints,[member.memberId]:event.target.value})}/>}
        </div>)}
      </>}
      <Button busy={busy} type="submit" disabled={mode!=='private'&&(!requested?.length||requested.some(member=>!member.publicKey))}>Simpan pembaca</Button>
    </form>}
  </Modal>
}

export function SharedDiary({keys,lock}:{keys:Keys;lock:()=>void}) {
  const [recipient,setRecipient]=useState<Recipient|null>()
  const [fingerprint,setFingerprint]=useState('')
  const [spaceId,setSpace]=useState('')
  const [items,setItems]=useState<SharedEntry[]>()
  const [entryId,setEntry]=useState('')
  const [entry,setContent]=useState<{day:string;text:string}>()
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [rotate,setRotate]=useState(false)
  const keyPath='me/diary-recipient-key'
  function fail(failure:unknown,message:string){
    if(failure instanceof ApiError&&[401,403].includes(failure.status))lock()
    else setError(message)
  }

  useEffect(()=>{
    let active=true
    void shareRequest<Schema['DiaryRecipientKeyState']>(keys,'get-key',keyPath).then(async ({key})=>{
      const hash=key?await recipientFingerprint(key.publicKey):''
      if(active){setRecipient(key);setFingerprint(hash)}
    }).catch(failure=>{if(active)fail(failure,'Kunci penerima belum bisa dibuka.')})
    return ()=>{active=false}
  },[keys])

  useEffect(()=>{
    if(!spaceId||!recipient)return
    let active=true
    let running=false
    const path='spaces/'+spaceId+'/shared/diaries'
    async function read(){
      if(running)return
      running=true
      try {
        if(entryId&&recipient){
          const item=await shareRequest<SharedEntry>(keys,'read',path+'/'+entryId,spaceId,entryId)
          const privateKey=await openRecipient(keys,recipient)
          const plain=JSON.parse(await openShare(spaceId,item,recipient,privateKey))
          if(typeof plain.text!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(plain.day))throw Error()
          if(active)setContent(plain)
        }else{
          const result=await shareRequest<Schema['EncryptedSharedDiaryPage']>(keys,'list',path,spaceId)
          if(active)setItems(result.items)
        }
        if(active)setError('')
      }catch(failure){
        if(active){setContent(undefined);setItems(undefined);fail(failure,'Entri bersama tidak bisa dibuka. Akses mungkin sudah dicabut.')}
      }finally{running=false}
    }
    void read()
    const timer=setInterval(()=>void read(),15000)
    return ()=>{active=false;clearInterval(timer)}
  },[keys,recipient,spaceId,entryId])

  async function register(){
    setBusy(true);setError('')
    try {
      const next=await createRecipient(keys)
      const previous=recipient?.version??null
      const {key}=await shareRequest<Schema['DiaryRecipientKeyState']>(keys,'put-key',keyPath,null,null,
        [next.version,previous,next.publicKey,next.wrappedKey],{...next,previous})
      setItems(undefined);setContent(undefined);setEntry('');setRecipient(key);setRotate(false)
      setFingerprint(key?await recipientFingerprint(key.publicKey):'')
    }catch(failure){fail(failure,'Kunci penerima belum bisa disimpan. Muat ulang jika kunci berubah.')}
    finally{setBusy(false)}
  }

  return <div className="rk-stack">
    <Panel title="Diary yang dibagikan">
      {error&&<ErrorState>{error}</ErrorState>}
      {recipient===undefined&&!error&&<Loading>Memeriksa kunci penerima…</Loading>}
      {recipient===null&&<Button busy={busy} onClick={()=>void register()}>Buat kunci penerima</Button>}
      {recipient&&<>
        <p>Berikan fingerprint ini langsung kepada orang yang akan membagikan diary kepadamu.</p>
        <code className="rk-diary-text" aria-label="Fingerprint kunci penerima">{fingerprint}</code>
        <Button variant="quiet" disabled={busy} onClick={()=>setRotate(true)}>Ganti kunci penerima</Button>
        <FamilyChoice spaceId={spaceId} onChange={id=>{setSpace(id);setEntry('');setItems(undefined);setContent(undefined);setError('')}}/>
        {entryId?<><Button variant="quiet" onClick={()=>{setContent(undefined);setEntry('');setError('')}}>Kembali ke daftar berbagi</Button>
          {entry?<><h3>{entry.day}</h3><p className="rk-diary-text">{entry.text}</p></>:!error&&<Loading>Membuka entri bersama…</Loading>}</>:
          spaceId&&(!items&&!error?<Loading>Memuat diary bersama…</Loading>:
            items?.length?items.map((item,index)=><Button key={item.id} variant="soft" onClick={()=>setEntry(item.id)}>
              Buka entri bersama {index+1}</Button>):!error&&<Notice>Belum ada entri yang dibagikan kepadamu.</Notice>)}
      </>}
    </Panel>
    {rotate&&<Modal title="Ganti kunci penerima?" onClose={()=>{if(!busy)setRotate(false)}}>
      <p>Pembaca dengan kunci ini kehilangan akses ke entri lama. Minta penulis memverifikasi fingerprint baru dan membagikan lagi.</p>
      <Button busy={busy} onClick={()=>void register()}>Konfirmasi ganti kunci</Button>
      <Button variant="quiet" disabled={busy} onClick={()=>setRotate(false)}>Batal</Button>
    </Modal>}
  </div>
}
