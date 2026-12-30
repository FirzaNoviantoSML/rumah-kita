// Tetapkan preferensi sebelum Next dimuat, termasuk pada Windows.
process.env.NEXT_TELEMETRY_DISABLED = '1'
await import('next/dist/bin/next')
