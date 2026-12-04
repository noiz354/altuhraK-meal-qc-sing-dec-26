// Publish WHIP: HP kirim WebRTC langsung ke MediaMTX (tanpa lewat backend).
// Pola lawan dari whep.ts (play): sendonly, bukan recvonly.
export async function publishWhip(
  stream: MediaStream,
  url: string,
  signal: AbortSignal,
): Promise<{ close: () => void }> {
  const pc = new RTCPeerConnection();
  let resourceUrl: string | null = null;
  for (const track of stream.getTracks()) pc.addTrack(track, stream);

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  if (pc.iceGatheringState !== "complete") {
    await new Promise<void>((resolve) => {
      const done = () => {
        if (pc.iceGatheringState === "complete") {
          pc.removeEventListener("icegatheringstatechange", done);
          resolve();
        }
      };
      pc.addEventListener("icegatheringstatechange", done);
      setTimeout(resolve, 2000);
    });
  }
  if (signal.aborted) { pc.close(); throw new Error("dibatalkan"); }

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/sdp" },
    body: pc.localDescription?.sdp,
    signal,
  });
  if (!response.ok) throw new Error(`Publish gagal (${response.status})`);
  const location = response.headers.get("Location");
  resourceUrl = location ? new URL(location, url).toString() : null;
  const answer = await response.text();
  await pc.setRemoteDescription({ type: "answer", sdp: answer });

  const close = () => {
    pc.close();
    if (resourceUrl) void fetch(resourceUrl, { method: "DELETE" }).catch(() => undefined);
  };
  signal.addEventListener("abort", close, { once: true });
  return { close };
}
