import { supabase } from "./supabase";

/* ---------------------------------------------
   🧹 clean filenames → avoid weird storage paths
---------------------------------------------- */
function sanitizeFilename(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9.\-_]/g, "_")
    .replace(/_+/g, "_")
    .trim();
}

/* ---------------------------------------------
   📁 VALID FILE TYPES
---------------------------------------------- */
const ALLOWED_TYPES = [
  "text/csv",
  "application/json",
  "text/plain",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "image/png",
  "image/jpeg",
];

const MAX_SIZE_MB = 50;

/* ---------------------------------------------
   🚀 Upload File → Supabase Storage
---------------------------------------------- */
export async function uploadPublicFile(
  bucket: string,
  path: string,
  file: File,
  contentType?: string
) {
  if (!supabase) throw new Error("Supabase not initialized.");

  if (!(file instanceof File)) {
    throw new Error("Upload failed: file must be a File instance.");
  }

  // file too large
  if (file.size > MAX_SIZE_MB * 1024 * 1024) {
    throw new Error(`File too large. Max allowed: ${MAX_SIZE_MB}MB`);
  }

  // file type check
  if (!ALLOWED_TYPES.includes(file.type)) {
    console.warn("⚠️ Unsupported MIME type:", file.type);
    // allow anyway, SDV parsing will validate
  }

  const safeName = sanitizeFilename(path);

  console.log("📤 Uploading to Supabase:", { bucket, safeName });

  const { error } = await supabase.storage
    .from(bucket)
    .upload(safeName, file, {
      upsert: true,
      contentType: contentType || file.type || "application/octet-stream",
    });

  if (error) {
    console.error("Supabase upload error:", error);
    throw new Error("Upload to Supabase Storage failed.");
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(safeName);

  return data.publicUrl;
}
