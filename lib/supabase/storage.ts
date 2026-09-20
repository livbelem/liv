"use client";

import { createClient } from "@/lib/supabase/client";

export type StorageBucket = "product-images" | "banners";

export interface UploadResult {
  url: string;
  path: string;
}

function extensionOf(file: File): string {
  const fromName = file.name.split(".").pop();
  if (fromName && fromName.length <= 5) return fromName.toLowerCase();
  return file.type.split("/").pop() ?? "jpg";
}

export async function uploadImage(
  file: File,
  bucket: StorageBucket,
  pathPrefix = ""
): Promise<UploadResult> {
  const supabase = createClient();
  const path = `${pathPrefix ? `${pathPrefix}/` : ""}${crypto.randomUUID()}.${extensionOf(file)}`;

  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    cacheControl: "3600",
    upsert: false,
  });

  if (error) throw error;

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return { url: data.publicUrl, path };
}

export async function deleteImage(bucket: StorageBucket, path: string) {
  const supabase = createClient();
  await supabase.storage.from(bucket).remove([path]);
}

export function pathFromPublicUrl(bucket: StorageBucket, url: string): string | null {
  const marker = `/object/public/${bucket}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return url.slice(idx + marker.length);
}
