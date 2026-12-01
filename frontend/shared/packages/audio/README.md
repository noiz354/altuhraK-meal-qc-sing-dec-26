# packages/audio — Track F
Sumber verbatim MIT: `adopt/frontend-library-adopt/F01-react-media-recorder/` (hook `useReactMediaRecorder`),
`F02-react-voice-visualizer/` (waveform). Pola AMBER (pola saja, bukan disalin mentah):
`F03 wmik/use-media-recorder`, `F04 zer0dt/react-audio-recorder`, `F05 luan11/voice-recorder` (tanpa LICENSE di root; sumber pola di `adopt/shared-frontend-repos/REPOS-FN.md`).
Peta ke `frontend/shared/packages/audio/`:
- `useAudioRecorder.ts` — hook MediaRecorder: start/stop/status/blobUrl (adaptasi: token + Dexie queue + flag `voice_note` yang sudah ada)
- `AudioRecorder.tsx` — komponen UI rekam/play/download pola F04/F05 (AMBER, ditulis ulang Meal QC)
- `VoiceWaveform.tsx` — visualizer waveform (adaptasi: warna → token `--primary`, bukan hardcode)
- `lazyVoice.ts` — dynamic import voice_note (OFF = 0 byte, lazy di consumer dapur/sekolah/sopir)
Larangan: tidak ada model/STT di client — inferensi tetap via adapter registry (P1). Flag `voice_note` tetap.
