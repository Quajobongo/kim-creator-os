import type { VercelRequest, VercelResponse } from "@vercel/node";
import { extractYoutubeVideoId } from "../src/lib/youtube.js";
import { fetchVerifiedYoutubeTranscript } from "../src/lib/youtube-server.js";

export default async function handler(request: VercelRequest, response: VercelResponse) {
  if (request.method !== "POST") return response.status(405).json({ error: "Method not allowed" });
  const url = String(request.body?.url || "").trim();
  const videoId = extractYoutubeVideoId(url);
  if (!videoId) return response.status(400).json({ error: "Enter a valid YouTube video URL." });

  try {
    const [transcriptResult, metadataResponse] = await Promise.all([
      fetchVerifiedYoutubeTranscript(videoId),
      fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`),
    ]);
    const transcript = transcriptResult.transcript;
    const metadata = metadataResponse.ok ? await metadataResponse.json() as { title?: string; author_name?: string } : {};
    if (transcript.split(/\s+/).length < 40) {
      return response.status(422).json({ error: "The transcript is too short for a reliable recommendation. Try a longer video or paste the full transcript." });
    }
    return response.status(200).json({
      videoId,
      title: metadata.title || `YouTube video ${videoId}`,
      channel: metadata.author_name || "Unknown channel",
      transcript,
      transcriptWords: transcript.split(/\s+/).length,
      transcriptMethod: transcriptResult.method,
      verificationStatus: "Video ID and transcript verified",
    });
  } catch (error) {
    console.error("YouTube transcript retrieval failed", { videoId, error });
    return response.status(422).json({
      error: "YouTube did not expose a usable transcript for this video. Paste the transcript directly so KIM can analyze what was actually taught.",
      videoId,
    });
  }
}
