# packages/audio — Track F
Sumber verbatim MIT: `adopt/frontend-library-adopt/F01-react-media-recorder/` (hook `useReactMediaRecorder`),
`F02-react-voice-visualizer/` (waveform). Peta ke `frontend/shared/packages/audio/`:
- `useAudioRecorder.ts` — hook MediaRecorder: start/stop/status/blobUrl (adaptasi: token + Dexie queue + flag `voice_note` yang sudah ada)
- `VoiceWaveform.tsx` — visualizer waveform (adaptasi: warna → token `--primary`, bukan hardcode)
Larangan: tidak ada model/STT di client — inferensi tetap via adapter registry (P1). Flag `voice_note` tetap.
