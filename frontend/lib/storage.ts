import { supabase } from './supabase'

export async function uploadPublicFile(
  bucket: string,
  path: string,
  file: Blob | File,
  contentType?: string
) {
  if (!supabase) throw new Error('Supabase is not configured')

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(path, file, { upsert: true, contentType })

  if (uploadError) throw uploadError

  const { data } = supabase.storage.from(bucket).getPublicUrl(path)
  return data.publicUrl
}


