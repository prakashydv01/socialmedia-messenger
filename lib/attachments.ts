export const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

export type AttType = "image" | "video" | "audio" | "file";

// Which kinds of files we allow staff to send. Returns null when not supported.
export function classify(mime: string, name: string): AttType | null {
  if (["image/jpeg", "image/png", "image/gif"].includes(mime)) return "image";
  if (mime === "video/mp4") return "video";
  if (["audio/mpeg", "audio/mp4", "audio/aac", "audio/wav", "audio/x-wav", "audio/x-m4a"].includes(mime)) return "audio";
  if (/\.(pdf|docx?|xlsx?|pptx?|txt|csv)$/i.test(name)) return "file";
  return null;
}
