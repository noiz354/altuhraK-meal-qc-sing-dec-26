// Lazy loader untuk paket voice_note — OFF = 0 byte sampai dibuka.
// Pola: dynamic import() di consumer; flag `voice_note` dicek consumer sebelum memanggil.
// STT tetap ke server (POST /v1/kitchen-logs/voice), tidak ada model lokal di client (P1).
export const VOICE_FLAG = "voice_note";

export async function lazyImportVoice() {
  const [AudioRecorderModule, VoiceWaveformModule, AudioRecorderHookModule] = await Promise.all([
    import("./AudioRecorder"),
    import("./VoiceWaveform"),
    import("./useAudioRecorder"),
  ]);
  return {
    AudioRecorder: AudioRecorderModule.AudioRecorder,
    VoiceWaveform: VoiceWaveformModule.VoiceWaveform,
    useVoiceVisualizer: VoiceWaveformModule.useVoiceVisualizer,
    useAudioRecorder: AudioRecorderHookModule.useAudioRecorder,
    useReactMediaRecorder: AudioRecorderHookModule.useReactMediaRecorder,
  };
}
