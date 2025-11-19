import { supabase } from './supabase'

/**
 * Upload a file directly to Supabase Storage.
 * 
 * @param bucket - Storage bucket name
 * @param path - File path within bucket
 * @param file - MUST be a real File instance (not Blob, ArrayBuffer, or BytesIO)
 * @param contentType - Optional MIME type
 * @returns Public URL of uploaded file
 * @throws Error if file is not a File instance or upload fails
 */
export async function uploadPublicFile(
  bucket: string,
  path: string,
  file: File,
  contentType?: string
) {
  if (!supabase) throw new Error('Supabase is not configured')

  // Runtime type check: MUST be a File instance
  if (!(file instanceof File)) {
    throw new Error(`Upload Error: Expected File instance, got ${typeof file}. Do not convert to ArrayBuffer, Blob, or BytesIO.`)
  }

  // Debug logging to confirm correct type
  console.debug('File object:', {
    type: file.constructor.name,
    name: file.name,
    size: file.size,
    lastModified: file.lastModified,
    isFile: file instanceof File
  })

  // Upload directly using the File object - Supabase accepts File instances
  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(path, file, { 
      upsert: true, 
      contentType: contentType || file.type 
    })

  if (uploadError) throw uploadError

  const { data } = supabase.storage.from(bucket).getPublicUrl(path)
  return data.publicUrl
}


