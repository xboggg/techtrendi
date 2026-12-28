import { supabase } from "@/integrations/supabase/client";

// Photos and videos sent with a scam story.
//  - New files go to a PRIVATE bucket and the story row keeps only the file's name.
//  - When a story is approved, the admin page copies the file to the PUBLIC bucket and the row
//    gets the public address. Undoing the approval, or deleting the story, removes that copy.
export const PRIVATE_BUCKET = "scam-stories";
export const PUBLIC_BUCKET = "scam-stories-approved";

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
};

/** A random name. The visitor's own file name is never kept: it can hold a person's name. */
export function newStoryFileName(mimeType: string): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const random = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${Date.now()}-${random}.${EXTENSIONS[mimeType] ?? "bin"}`;
}

/** Where the files of a public bucket live, e.g. https://…/object/public/<bucket>/ */
const publicFolder = (bucket: string) =>
  supabase.storage.from(bucket).getPublicUrl("y").data.publicUrl.replace(/y$/, "");

/** Only files in our own approved store may be shown on the public page. */
export function isPublicStoryMedia(value: string | null): value is string {
  return !!value && value.startsWith(publicFolder(PUBLIC_BUCKET));
}

/**
 * The file's name inside our buckets, or null when the value isn't one of our files.
 * Visitors can write anything into this field, so an outside address is never opened.
 * Full addresses are still understood: pages opened before this change save those.
 */
export function storyFileName(value: string | null): string | null {
  if (!value) return null;
  if (/^[^/\\:?#%]+$/.test(value)) return value;
  for (const bucket of [PRIVATE_BUCKET, PUBLIC_BUCKET]) {
    const start = publicFolder(bucket);
    if (value.startsWith(start)) {
      try {
        const name = decodeURIComponent(value.slice(start.length));
        return name && !/[/\\?#]/.test(name) ? name : null;
      } catch {
        return null;
      }
    }
  }
  return null;
}

/** A link for staff that stops working after an hour. */
export async function privateStoryLink(name: string): Promise<string> {
  const { data, error } = await supabase.storage.from(PRIVATE_BUCKET).createSignedUrl(name, 3600);
  if (error) throw error;
  return data.signedUrl;
}

/** Copy an approved file to the public bucket and return its public address. */
export async function publishStoryMedia(name: string): Promise<string> {
  const { data: file, error } = await supabase.storage.from(PRIVATE_BUCKET).download(name);
  if (error) throw error;
  const store = supabase.storage.from(PUBLIC_BUCKET);
  const { error: uploadError } = await store.upload(name, file, { contentType: file.type, cacheControl: "300" });
  // Already there (a retry after a dropped connection) is fine: names are never reused.
  if (uploadError && !/exists|duplicate/i.test(uploadError.message)) throw uploadError;
  return store.getPublicUrl(name).data.publicUrl;
}

export async function unpublishStoryMedia(name: string): Promise<void> {
  const { error } = await supabase.storage.from(PUBLIC_BUCKET).remove([name]);
  if (error) throw error;
}

export async function deleteStoryMedia(name: string): Promise<void> {
  await unpublishStoryMedia(name);
  const { error } = await supabase.storage.from(PRIVATE_BUCKET).remove([name]);
  if (error) throw error;
}
