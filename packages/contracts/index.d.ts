// Kontrak lokal khusus pengujian infrastruktur. Bukan pengganti GET /guides.
export type DemoGuide = { id: string; topic: string; title: string; body: string }
export type GuideResponse = {items: DemoGuide[]}
export type HealthResponse = {status:'ok'; database:'ready'}
export type { paths, components, operations } from './api.generated'
