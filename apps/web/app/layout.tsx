import type { ReactNode } from 'react'
import '@fontsource/dm-sans/400.css'
import '@fontsource/dm-sans/700.css'
import '@fontsource/lora/700.css'
import '@rk/ui/tokens.css'
import './globals.css'

export const metadata={title:'RumahKita · Ruang digital keluarga',description:'Mulai dari ruang pribadi di RumahKita.',icons:{icon:'/logo.svg'}}

export default function Layout({children}:{children:ReactNode}){
  return <html lang="id"><body>{children}</body></html>
}
