"use client";
import { api } from "@/lib/api";
import type { MediaRecord } from "@/lib/types";

const TYPES = /^(image\/(jpeg|png|webp|avif)|video\/(mp4|webm))$/;
export const ACCEPT = "image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm";

export function rejectFile(file: File): string | null {
  if (!TYPES.test(file.type)) return "Use a JPG, PNG, WebP or AVIF photo, or an MP4 or WebM video.";
  const video = file.type.startsWith("video/");
  if (file.size > (video ? 200 : 25) * 1024 * 1024) return video ? "Videos can be up to 200 MB." : "Photos can be up to 25 MB.";
  return null;
}

/** Reads a video's size and grabs a still from it, so every video gets a poster. */
async function inspectVideo(file: File): Promise<{ width?: number; height?: number; poster?: File }> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "auto";
  try {
    const wait = (event: string) => new Promise<void>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("timeout")), 8000);
      video.addEventListener(event, () => { clearTimeout(t); resolve(); }, { once: true });
      video.addEventListener("error", () => { clearTimeout(t); reject(new Error("unreadable")); }, { once: true });
    });
    const ready = wait("loadeddata");
    video.src = url;
    await ready;
    const seeked = wait("seeked");
    video.currentTime = Math.min(1, video.duration / 3 || 0);
    await seeked;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")!.drawImage(video, 0, 0);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.9));
    return { width: video.videoWidth, height: video.videoHeight, poster: blob ? new File([blob], "poster.jpg", { type: "image/jpeg" }) : undefined };
  } catch {
    return {};
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function send(file: File, onProgress: (n: number) => void): Promise<string> {
  const [{ clientAuth, clientStorage }, { ref, uploadBytesResumable }] = await Promise.all([import("@/lib/firebase-staff"), import("firebase/storage")]);
  const auth = clientAuth();
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) throw new Error("Your upload session has ended. Sign out, sign in again and retry.");
  const path = `dream-stays/_incoming/${user.uid}/${crypto.randomUUID()}`;
  const task = uploadBytesResumable(ref(clientStorage(), path), file, { contentType: file.type });
  await new Promise<void>((resolve, reject) => task.on("state_changed", (s) => onProgress(s.bytesTransferred / s.totalBytes),
    (e) => reject(new Error(e.code === "storage/unauthorized" ? "Your account cannot upload here. Sign in again, or ask a Super Admin." : "The upload was interrupted. Try again.")), resolve));
  return path;
}

export async function uploadMedia(file: File, options: { folder: string; replaceId?: string }, onProgress: (n: number) => void): Promise<MediaRecord> {
  const title = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").slice(0, 160) || "Untitled";
  let extra: { width?: number; height?: number; posterId?: string } = {};
  if (file.type.startsWith("video/")) {
    const { poster, ...size } = await inspectVideo(file);
    extra = size;
    if (poster) extra.posterId = (await api<MediaRecord>("/api/admin/media", { body: { incomingPath: await send(poster, () => {}), folder: options.folder, title: `${title} poster`, alt: "" } })).id;
  }
  const incomingPath = await send(file, onProgress);
  return api<MediaRecord>("/api/admin/media", { body: { incomingPath, title, ...options, ...extra } });
}
