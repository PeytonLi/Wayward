export async function transcribe(key: string, audio: ArrayBuffer) {
  const headers = { authorization: key };
  const signal = AbortSignal.timeout(55000);
  const base = "https://api.assemblyai.com/v2/";
  async function request(path: string, body?: BodyInit) {
    const res = await fetch(base + path, {
      method: body ? "POST" : "GET",
      headers: {
        ...headers,
        "content-type":
          typeof body === "string"
            ? "application/json"
            : "application/octet-stream",
      },
      body,
      signal,
    });
    if (!res.ok) throw Error("Transcription provider returned " + res.status);
    return res.json();
  }
  const upload = await request("upload", audio);
  const { id } = await request(
    "transcript",
    JSON.stringify({
      audio_url: upload.upload_url,
      speech_models: ["universal-3-pro", "universal-2"],
    }),
  );
  try {
    for (let i = 0; i < 42; i++) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      const data = await request("transcript/" + id);
      if (data.status === "completed")
        return {
          text: String(data.text || ""),
          words: (data.words ?? []).map(
            ({ text, start }: { text: string; start: number }) => ({
              text,
              start,
            }),
          ) as { text: string; start: number }[],
        };
      if (data.status === "error") throw Error("No transcript available");
    }
    throw Error("Transcription timeout");
  } finally {
    await fetch(base + "transcript/" + id, {
      method: "DELETE",
      headers,
      signal: AbortSignal.timeout(4000),
    }).catch(() => {});
  }
}
