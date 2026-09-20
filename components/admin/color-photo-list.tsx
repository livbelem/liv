"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { uploadImage, deleteImage, pathFromPublicUrl } from "@/lib/supabase/storage";

export function ColorPhotoList({
  photos,
  onChange,
  pathPrefix,
}: {
  photos: string[];
  onChange: (photos: string[]) => void;
  pathPrefix?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFiles(files: FileList) {
    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) continue;
        const { url } = await uploadImage(file, "product-images", pathPrefix);
        uploaded.push(url);
      }
      if (uploaded.length > 0) onChange([...photos, ...uploaded]);
    } catch {
      toast.error("Falha ao enviar uma das fotos.");
    } finally {
      setUploading(false);
    }
  }

  async function handleRemove(url: string) {
    const path = pathFromPublicUrl("product-images", url);
    if (path) await deleteImage("product-images", path).catch(() => {});
    onChange(photos.filter((p) => p !== url));
  }

  return (
    <div className="flex flex-wrap gap-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) handleFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {photos.map((url) => (
        <div
          key={url}
          className="group relative size-16 shrink-0 overflow-hidden rounded-md border border-border"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" className="h-full w-full object-cover" />
          <button
            type="button"
            onClick={() => handleRemove(url)}
            className="absolute inset-0 flex items-center justify-center bg-black/50 text-white opacity-0 transition-opacity group-hover:opacity-100"
            aria-label="Remover foto"
          >
            <X className="size-4" />
          </button>
        </div>
      ))}

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        className="flex size-16 shrink-0 flex-col items-center justify-center gap-1 rounded-md border border-dashed border-border text-muted-foreground hover:text-foreground"
      >
        {uploading ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <ImagePlus className="size-4" strokeWidth={1.5} />
        )}
      </button>
    </div>
  );
}
