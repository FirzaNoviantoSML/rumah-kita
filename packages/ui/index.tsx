'use client'

import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type Ref, type InputHTMLAttributes,
  type ReactNode, type SelectHTMLAttributes } from 'react'
import { Heart as HeartIcon, House as HouseIcon, Leaf as LeafIcon, CheckCircle, CircleAlert, Eye, EyeOff, LoaderCircle, LogOut, Moon, Sun, X } from 'lucide-react'
export { ArrowRight, ArrowLeft, House, LockKeyhole, MailCheck, CalendarDays, Heart,
  ShieldCheck, UserRound, LogOut, Menu, Check, Globe, ChevronRight, SlidersHorizontal, BookOpen, Smile,
  QrCode, Users, ChevronDown, X } from 'lucide-react'

export function Brand(){
  return <span className="rk-brand"><img src="/logo.svg" width="42" height="42" alt=""/>RumahKita</span>
}
export function Card({children}:{children:ReactNode}){
  return <article className="rk-card">{children}</article>
}

export function Button({variant='primary',busy=false,children,className='',disabled,onClick,...props}:
  ButtonHTMLAttributes<HTMLButtonElement> & {variant?:'primary'|'quiet'|'soft',busy?:boolean}) {
  return <button type="button" {...props} disabled={disabled || busy} aria-busy={busy}
    onClick={event=>{
      // WebKit does not focus a clicked button. Give dialogs a reliable element to restore.
      if (document.activeElement!==event.currentTarget) event.currentTarget.focus({preventScroll:true})
      onClick?.(event)
    }}
    className={`rk-btn rk-${variant} ${className}`}>{busy ? <Loading/> : children}</button>
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & {label:string,hint?:string,error?:string,ref?:Ref<HTMLInputElement>}
export function Input({label,hint,error,id,...props}:InputProps) {
  const uid=useId()
  const field=id ?? uid
  const described=[hint ? field+'-hint':'',error ? field+'-error':''].filter(Boolean).join(' ') || undefined
  return <div className="rk-field" data-invalid={error ? 'true' : undefined}>
    <label htmlFor={field}>{label}</label>
    <input id={field} aria-describedby={described} aria-invalid={error ? true : undefined} {...props}/>
    {hint && <small id={field+'-hint'}>{hint}</small>}
    {error && <small id={field+'-error'} className="rk-field-error">{error}</small>}
  </div>
}

export function PasswordInput({label,...props}:InputProps) {
  const [visible,setVisible]=useState(false)
  const action=(visible?'Sembunyikan ':'Tampilkan ')+label.toLowerCase()
  return <div className="rk-password">
    <Input {...props} label={label} type={visible?'text':'password'}/>
    <Button variant="quiet" aria-label={action} aria-pressed={visible} title={action} onClick={()=>setVisible(!visible)}>
      {visible?<EyeOff/>:<Eye/>}
    </Button>
  </div>
}

export function DateInput(props:InputProps) {
  return <Input {...props} type="date"/>
}

export function Select({label,id,children,...props}:SelectHTMLAttributes<HTMLSelectElement> & {label:string}) {
  const uid=useId()
  return <div className="rk-field"><label htmlFor={id??uid}>{label}</label>
    <select id={id??uid} {...props}>{children}</select></div>
}

export function OtpInput({value,onChange}:{value:string,onChange:(value:string)=>void}) {
  const id=useId()
  const digits=(text:string)=>onChange(text.replace(/\D/g,'').slice(0,6))
  return <div className="rk-field">
    <label htmlFor={id}>Kode verifikasi</label>
    <div className="rk-otp">
      <input id={id} autoFocus autoComplete="one-time-code" inputMode="numeric" required pattern="[0-9]{6}" value={value}
        onChange={e=>digits(e.target.value)}
        onPaste={e=>{e.preventDefault();digits(e.clipboardData.getData('text'))}}/>
      {Array.from({length:6},(_,i)=><span key={i} aria-hidden="true"
        data-current={i===Math.min(value.length,5)}>{value[i]}</span>)}
    </div>
  </div>
}

export function Avatar({name,className=''}:{name:string,className?:string}) {
  const letter=Array.from(name.trim())[0]?.toUpperCase() ?? '?'
  return <span className={'rk-avatar '+className} aria-hidden="true">{letter}</span>
}

export function EmptyState({icon,title,children}:{icon?:ReactNode,title:string,children?:ReactNode}) {
  return <div className="rk-empty">
    {icon && <span className="rk-empty-icon" aria-hidden="true">{icon}</span>}
    <strong>{title}</strong>
    {children && <p>{children}</p>}
  </div>
}

export function Loading({children='Memuat…'}:{children?:ReactNode}){
  return <span role="status" className="rk-loading"><LoaderCircle/>{children}</span>
}
export function ErrorState({children,retry}:{children:ReactNode,retry?:()=>void}){
  return <div role="alert" className="rk-error"><CircleAlert/><div>{children}
    {retry && <Button variant="quiet" onClick={retry}>Coba lagi</Button>}</div></div>
}
export function Toast({children}:{children:ReactNode}){
  return <div role="status" className="rk-toast"><CheckCircle/>{children}</div>
}

/**
 * Native modal dialog. `returnFocus` names the control that started the flow, for cases where that control
 * was busy (disabled) when the dialog opened and the browser would otherwise return focus to the page body.
 */
export function Modal({title,onClose,children,returnFocus}:{title:string,onClose:()=>void,children:ReactNode,returnFocus?:HTMLElement|null}){
  const ref=useRef<HTMLDialogElement>(null)
  const id=useId()
  const back=useRef(returnFocus)
  useEffect(()=>{
    const dialog=ref.current!
    dialog.showModal()
    return ()=>{
      dialog.close()
      const target=back.current
      if (target) requestAnimationFrame(()=>{ if (target.isConnected) target.focus() })
    }
  },[])
  return <dialog ref={ref} aria-labelledby={id} onCancel={onClose} className="rk-dialog">
    <h2 id={id}>{title}</h2>
    <Button aria-label="Tutup" className="rk-close" variant="quiet" onClick={onClose}><X/></Button>
    {children}
  </dialog>
}

export function ThemeToggle(){
  const [dark,setDark]=useState(false)
  useEffect(()=>{
    const media=matchMedia('(prefers-color-scheme: dark)')
    const apply=()=>{
      const preference=localStorage.getItem('rk-theme')
      const next=preference ? preference==='dark' : media.matches
      document.documentElement.dataset.theme=next?'dark':'light'
      setDark(next)
    }
    apply()
    media.addEventListener('change',apply)
    window.addEventListener('storage',apply)
    // Several toggles may be on screen. They announce changes to each other in this document.
    window.addEventListener('rk-theme',apply)
    return ()=>{
      media.removeEventListener('change',apply)
      window.removeEventListener('storage',apply)
      window.removeEventListener('rk-theme',apply)
    }
  },[])
  const toggle=()=>{
    const next=dark?'light':'dark'
    document.documentElement.dataset.theme=next
    localStorage.setItem('rk-theme',next)
    setDark(!dark)
    window.dispatchEvent(new Event('rk-theme'))
  }
  return <Button variant="quiet" className="rk-theme" aria-label={dark?'Tema terang':'Tema gelap'} onClick={toggle}>
    {dark?<Sun/>:<Moon/>}<span>{dark?'Terang':'Gelap'}</span>
  </Button>
}

export function AuthLayout({title,description,children,step}:{title:string,description?:ReactNode,
  children:ReactNode,step?:1|2|3}) {
  return <div className="rk-wrap">
    <a className="rk-skip" href="#main">Lewati ke konten</a>
    <header className="rk-top"><a href="/" aria-label="RumahKita, ke halaman awal"><Brand/></a><ThemeToggle/></header>
    <main id="main" tabIndex={-1} className="rk-auth">
      <section className="rk-art">
        <span className="rk-kicker">Ruang digital keluarga</span>
        <h2>Dekat, meski<br/>berjauhan.</h2>
        <p>Mulai dari ruang pribadi. Ajak keluarga saat kamu siap.</p>
      </section>
      <Card>
        {step && <div className="rk-step">
          <span>Langkah {step} dari 3</span>
          {[1,2,3].map(n=><i key={n} data-done={n<=step}/>)}
        </div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
        {children}
      </Card>
    </main>
  </div>
}

/* ---------- Navigasi aplikasi ----------
 * Komponen presentasi saja. Router, sesi dan izin tetap di aplikasi. Tautan dirender lewat
 * `renderLink` agar paket ini tidak bergantung pada router mana pun (Next.js, Capacitor, dll.). */

export type NavItem = {
  key: string
  label: string
  icon: ReactNode
  /** Tanpa href berarti belum tersedia. Ditampilkan nonaktif dan tidak dapat difokus. */
  href?: string
  current?: boolean
}
export type LinkRenderer = (props: {href:string, className:string, current:boolean, children:ReactNode}) => ReactNode
const anchor: LinkRenderer = ({href,className,current,children}) =>
  <a href={href} className={className} aria-current={current ? 'page' : undefined}>{children}</a>

export function NavigationItem({item,compact=false,renderLink=anchor,soonLabel='Segera',unavailableLabel='belum tersedia'}:{
  item:NavItem, compact?:boolean, renderLink?:LinkRenderer, soonLabel?:string, unavailableLabel?:string}) {
  if (item.href) return <>{renderLink({href:item.href,className:'rk-menu-item',current:!!item.current,
    children:<>{item.icon}<span>{item.label}</span></>})}</>
  return <span className="rk-menu-item" aria-disabled="true">{item.icon}<span>{item.label}</span>
    {!compact && <small>{soonLabel}</small>}<span className="rk-sr"> {unavailableLabel}</span></span>
}

function NavigationList({items,compact=false,renderLink,soonLabel,unavailableLabel}:{
  items:NavItem[], compact?:boolean, renderLink?:LinkRenderer, soonLabel?:string, unavailableLabel?:string}) {
  return <ul className={compact ? 'rk-tabs-list' : 'rk-menu'}>
    {items.map(item=><li key={item.key}>
      <NavigationItem item={item} compact={compact} renderLink={renderLink} soonLabel={soonLabel} unavailableLabel={unavailableLabel}/>
    </li>)}
  </ul>
}

/**
 * Sidebar tetap di desktop dan panel yang dapat ditutup di tablet. Saat dibuka, fokus pindah ke
 * kontrol pertama, Escape menutup, dan fokus kembali ke elemen yang membukanya.
 */
export function Sidebar({id='rk-side',open,onClose,items,renderLink,space,footer,navLabel='Menu utama',menuTitle='Menu utama',
  closeLabel='Tutup menu',soonLabel,unavailableLabel}:{
  id?:string, open:boolean, onClose:()=>void, items:NavItem[], renderLink?:LinkRenderer, space?:ReactNode, footer?:ReactNode,
  navLabel?:string, menuTitle?:string, closeLabel?:string, soonLabel?:string, unavailableLabel?:string}) {
  const side=useRef<HTMLElement>(null)
  const opener=useRef<HTMLElement|null>(null)
  const wasOpen=useRef(false)
  useEffect(()=>{
    if (open) {
      opener.current=document.activeElement instanceof HTMLElement ? document.activeElement : null
      // First control after the header: the space picker, or the first link. The close button is the fallback.
      const target=side.current?.querySelector<HTMLElement>('select,a') ?? side.current?.querySelector<HTMLElement>('button')
      target?.focus()
      const escape=(e:KeyboardEvent)=>{ if (e.key==='Escape') onClose() }
      document.addEventListener('keydown',escape)
      wasOpen.current=true
      return ()=>document.removeEventListener('keydown',escape)
    }
    if (wasOpen.current) {
      wasOpen.current=false
      if (opener.current?.isConnected) opener.current.focus()
    }
  },[open,onClose])
  return <>
    <aside ref={side} id={id} className="rk-side" data-open={open}>
      <div className="rk-side-head"><Brand/>
        <Button variant="quiet" className="rk-side-close" aria-label={closeLabel} onClick={onClose}><X/></Button>
      </div>
      {space}
      <nav aria-label={navLabel}>
        <p className="rk-menu-title">{menuTitle}</p>
        <NavigationList items={items} renderLink={renderLink} soonLabel={soonLabel} unavailableLabel={unavailableLabel}/>
      </nav>
      <div className="rk-side-foot">{footer}</div>
    </aside>
    {open && <div className="rk-scrim" onClick={onClose}/>}
  </>
}

/** Tab bawah untuk layar ponsel. */
export function BottomNavigation({items,renderLink,label='Menu utama ponsel',unavailableLabel}:{
  items:NavItem[], renderLink?:LinkRenderer, label?:string, unavailableLabel?:string}) {
  return <nav className="rk-tabs" aria-label={label}>
    <NavigationList items={items} compact renderLink={renderLink} unavailableLabel={unavailableLabel}/>
  </nav>
}

/** Menu akun: avatar, ringkasan dan keluar. `children` tampil di antara ringkasan dan tombol keluar. */
export function AccountMenu({name,initial,triggerLabel,detail,items,children,signOutLabel='Keluar',onSignOut,busy=false,error}:{
  name:string, initial:string, triggerLabel:string, detail?:ReactNode, items?:ReactNode, children?:ReactNode, signOutLabel?:string,
  onSignOut:()=>void, busy?:boolean, error?:string}) {
  const panel=useId()
  const root=useRef<HTMLDivElement>(null)
  const trigger=useRef<HTMLButtonElement>(null)
  const [open,setOpen]=useState(false)
  useEffect(()=>{
    if (!open) return
    const outside=(e:PointerEvent)=>{ if (!root.current?.contains(e.target as Node)) setOpen(false) }
    const escape=(e:KeyboardEvent)=>{ if (e.key==='Escape') { setOpen(false); trigger.current?.focus() } }
    document.addEventListener('pointerdown',outside)
    document.addEventListener('keydown',escape)
    return ()=>{ document.removeEventListener('pointerdown',outside); document.removeEventListener('keydown',escape) }
  },[open])
  return <div className="rk-user" ref={root}>
    <button ref={trigger} type="button" className="rk-avatar-button" aria-expanded={open} aria-controls={panel}
      aria-label={triggerLabel} onClick={()=>setOpen(!open)}>
      <Avatar name={initial}/>
    </button>
    {open && <div id={panel} className="rk-popover">
      <strong>{name}</strong>
      {detail && <small>{detail}</small>}
      {items && <div className="rk-popover-items">{items}</div>}
      {children && <div className="rk-popover-theme">{children}</div>}
      {error && <ErrorState>{error}</ErrorState>}
      <Button variant="soft" busy={busy} onClick={onSignOut}><LogOut/>{signOutLabel}</Button>
    </div>}
  </div>
}

/* ---------- Akun, penyedia masuk dan pengaturan ---------- */

const GoogleMark = () => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
  <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.45a5.5 5.5 0 0 1-2.39 3.62v3h3.87c2.27-2.09 3.57-5.17 3.57-8.81z"/>
  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.94H1.29v3.1A12 12 0 0 0 12 24z"/>
  <path fill="#FBBC05" d="M5.29 14.3a7.2 7.2 0 0 1 0-4.6v-3.1H1.29a12 12 0 0 0 0 10.8l4-3.1z"/>
  <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.94 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.6l4 3.1C6.23 6.88 8.88 4.77 12 4.77z"/>
</svg>
const AppleMark = () => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
  <path fill="currentColor" d="M16.37 1.43c0 1.14-.46 2.22-1.2 3.01-.8.85-2.1 1.5-3.15 1.42-.13-1.1.42-2.26 1.14-3 .8-.84 2.18-1.46 3.21-1.43zM20.5 17.1c-.55 1.27-.82 1.84-1.53 2.96-.99 1.57-2.38 3.52-4.1 3.54-1.53.02-1.93-1-4.01-.99-2.08.01-2.52 1.01-4.05.99-1.72-.02-3.04-1.78-4.03-3.35C-.1 15.9-.4 10.7 1.3 8.1c1.2-1.84 3.1-2.92 4.88-2.92 1.81 0 2.95 1 4.45 1 1.45 0 2.33-1 4.43-1 1.58 0 3.26.86 4.46 2.35-3.92 2.15-3.28 7.75.98 9.57z"/>
</svg>

/** Provider button. Wording and logos follow each provider's own sign-in button conventions. */
export function SocialButton({provider,busy=false,disabled,children,...props}:
  Omit<ButtonHTMLAttributes<HTMLButtonElement>,'children'> & {provider:'google'|'apple',busy?:boolean,children:ReactNode}) {
  return <button type="button" {...props} disabled={disabled || busy} aria-busy={busy}
    className={`rk-btn rk-social ${props.className ?? ''}`}>
    {busy ? <Loading/> : <>{provider==='google' ? <GoogleMark/> : <AppleMark/>}<span>{children}</span></>}
  </button>
}

export function Divider({children}:{children:ReactNode}) {
  return <div className="rk-divider" role="separator"><span>{children}</span></div>
}

/** Neutral message. Use ErrorState for errors and Toast for success. */
export function Notice({children,tone='info'}:{children:ReactNode,tone?:'info'|'warning'}) {
  return <p role="note" className="rk-notice" data-tone={tone}>{children}</p>
}

export function Panel({title,description,action,children}:{title:string,description?:ReactNode,action?:ReactNode,children:ReactNode}) {
  const id=useId()
  return <section className="rk-panel" aria-labelledby={id}>
    <div className="rk-panel-head"><div><h2 id={id}>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>
    {children}
  </section>
}

export function Badge({children,tone='soft'}:{children:ReactNode,tone?:'soft'|'accent'}) {
  return <span className="rk-badge" data-tone={tone}>{children}</span>
}

export function DataRow({title,meta,badge,actions}:{title:ReactNode,meta?:ReactNode,badge?:ReactNode,actions?:ReactNode}) {
  return <li className="rk-row">
    <div className="rk-row-main"><strong>{title}{badge && <> {badge}</>}</strong>{meta && <small>{meta}</small>}</div>
    {actions && <div className="rk-row-actions">{actions}</div>}
  </li>
}

// The emblem is a named, local icon. No image upload or external URL is required.
export function Emblem({name}:{name:'home'|'sun'|'heart'|'leaf'}) {
  const Icon={home:HouseIcon,sun:Sun,heart:HeartIcon,leaf:LeafIcon}[name]
  return <span className="rk-emblem" data-icon={name}><Icon aria-hidden="true"/></span>
}

export function DraftStatus({children}:{children:ReactNode}) {
  return <small className="rk-draft" role="status">{children}</small>
}
