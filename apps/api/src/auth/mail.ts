import { Injectable, Logger } from '@nestjs/common'
import { createTransport } from 'nodemailer'
import { setTimeout as wait } from 'node:timers/promises'
import { port, required } from '../database'

function smtp() {
  if (process.env.NODE_ENV !== 'production') {
    return { host:'127.0.0.1', port:port('MAILPIT_SMTP_PORT',1025), secure:false, ignoreTLS:true }
  }
  return {
    host:required('SMTP_HOST'), port:port('SMTP_PORT',465), secure:true,
    auth:{ user:required('SMTP_USER'), pass:required('SMTP_PASSWORD') }
  }
}

export function verificationEmail(code:string) {
  const title = 'Verifikasi emailmu'
  const note = 'Kode berlaku selama 10 menit. Jangan bagikan kepada siapa pun.'
  const footer = 'Jika kamu tidak mendaftar di RumahKita, abaikan email ini.'
  return {
    subject:'Kode verifikasi RumahKita',
    text:[title,code,note,footer].join('\n\n'),
    html:`<!doctype html><html lang="id"><body style="margin:0;background:#faf8f3;color:#243e35;padding:32px 16px;font:16px/1.6 Arial,sans-serif">
      <div style="max-width:440px;margin:auto;background:#fff;border-radius:24px;border:1px solid #e2e4db;padding:32px">
        <strong style="font:bold 22px Georgia,serif;color:#28614d">⌂ RumahKita</strong>
        <h1 style="font:bold 30px Georgia,serif">${title}</h1>
        <p>Selangkah lagi menuju ruang pribadimu. Masukkan kode ini di tab pendaftaran.</p>
        <p style="text-align:center;padding:20px;background:#e3eedd;border-radius:16px;font:bold 30px monospace;letter-spacing:5px">${code}</p>
        <p>${note}</p><p style="font-size:14px;color:#596a61">${footer}</p>
      </div></body></html>`
  }
}

export function resetEmail(link:string) {
  const title = 'Atur ulang kata sandi'
  const note = 'Tautan berlaku selama 30 menit dan hanya dapat dipakai sekali. Setelah kata sandi diganti, semua perangkat harus masuk lagi.'
  const footer = 'Jika kamu tidak meminta ini, abaikan email ini. Kata sandimu tidak berubah.'
  return {
    subject:'Atur ulang kata sandi RumahKita',
    text:[title,'Buka tautan ini untuk memilih kata sandi baru:',link,note,footer].join('\n\n'),
    html:`<!doctype html><html lang="id"><body style="margin:0;background:#faf8f3;color:#243e35;padding:32px 16px;font:16px/1.6 Arial,sans-serif">
      <div style="max-width:440px;margin:auto;background:#fff;border-radius:24px;border:1px solid #e2e4db;padding:32px">
        <strong style="font:bold 22px Georgia,serif;color:#28614d">⌂ RumahKita</strong>
        <h1 style="font:bold 30px Georgia,serif">${title}</h1>
        <p>Seseorang meminta pengaturan ulang kata sandi untuk akun ini. Jika itu kamu, pilih kata sandi baru.</p>
        <p style="text-align:center"><a href="${link}" style="display:inline-block;background:#28614d;color:#fff;padding:14px 22px;border-radius:14px;text-decoration:none;font-weight:bold">Pilih kata sandi baru</a></p>
        <p style="font-size:14px;color:#596a61">Jika tombol tidak berfungsi, salin tautan ini ke peramban:<br>${link}</p>
        <p>${note}</p><p style="font-size:14px;color:#596a61">${footer}</p>
      </div></body></html>`
  }
}

@Injectable()
export class VerificationMail {
  private readonly client = createTransport({
    ...smtp(), connectionTimeout:3000, greetingTimeout:3000, socketTimeout:5000,
    disableFileAccess:true, disableUrlAccess:true, logger:false, debug:false
  })
  private readonly from = process.env.NODE_ENV === 'production' ? required('SMTP_FROM') : 'RumahKita <halo@rumahkita.test>'

  /** The reset link carries the token in the URL fragment, so it never reaches server logs or referrers. */
  async deliverReset(to:string, link:string): Promise<void> {
    for (const delay of [0,1000,3000]) {
      if (delay) await wait(delay)
      try {
        await this.client.sendMail({ from:this.from, to, ...resetEmail(link) })
        return
      } catch { /* retry with the same link */ }
    }
    Logger.warn('Pengiriman pemulihan tertunda. Pengguna dapat meminta tautan baru.')
  }

  async deliver(to:string, code:string): Promise<void> {
    // Called only after COMMIT. Neither SMTP details nor message bodies go to logs.
    for (const delay of [0,1000,3000]) {
      if (delay) await wait(delay)
      try {
        await this.client.sendMail({ from:this.from, to, ...verificationEmail(code) })
        return
      } catch {
        // Retry transient delivery failures without generating a different code.
      }
    }
    Logger.warn('Pengiriman verifikasi tertunda. Pengguna dapat meminta kode baru.')
  }
}
