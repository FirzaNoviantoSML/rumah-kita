import { Brand, Card, Heart, House, ShieldCheck } from '@rk/ui'
import { HeroActions, HomeNav } from './home-actions'

const benefits = [
  {Icon:House,title:'Ruang pribadi',text:'Punya tempat sendiri sejak hari pertama, tanpa harus bergabung dengan keluarga.'},
  {Icon:Heart,title:'Nyaman untukmu',text:'Pilih tampilan dan zona waktu sesuai keseharianmu.'},
  {Icon:ShieldCheck,title:'Privasi dalam kendalimu',text:'Gunakan perangkat bersama? Kamu bisa menyembunyikan nama di beranda.'}
]

export default function Home(){
  return <main className="rk-wrap landing">
    <header className="rk-top"><Brand/>
      <HomeNav/>
    </header>
    <section className="rk-art welcome">
      <span className="rk-kicker">Ruang digital keluarga</span>
      <h1>Cerita kita,<br/>satu rumah.</h1>
      <p>Mulai dengan ruang kecil milikmu sendiri. Ada tempat untuk keluarga saat kamu siap.</p>
      <HeroActions/>
    </section>
    <section className="benefits" aria-label="Tentang RumahKita">
      {benefits.map(({Icon,title,text})=><Card key={title}>
        <span className="badge"><Icon/></span><h2>{title}</h2><p>{text}</p>
      </Card>)}
    </section>
    <p className="landing-note">Tahap awal · fitur dirilis bertahap, dimulai dari akun dan ruang pribadi.</p>
  </main>
}
