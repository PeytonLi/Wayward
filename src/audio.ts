// Convex static hosting ignores Range requests, so streamed audio cannot seek.
// A blob URL is seekable on any host.
export async function loadAudio(path: string) {
  const response = await fetch(path);
  if (!response.ok) throw Error("Audio unavailable");
  return URL.createObjectURL(await response.blob());
}
