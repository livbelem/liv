"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { uploadImage, deleteImage, pathFromPublicUrl, type StorageBucket } from "@/lib/supabase/storage";

export function ImageUploader({
  bucket,
  pathPrefix,
  value,
  onChange,
  className,
  aspect = "aspect-video",
}: {
  bucket: StorageBucket;
  pathPrefix?: string;
  value: string | null;
  onChange: (url: string | null) => void;
  className?: string;
  aspect?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFile(file: File) {
    if (!file.type.startsWith("image/")) {
      toast.error("Selecione um arquivo de imagem.");
      return;
    }
    setUploading(true);
    try {
      const { url } = await uploadImage(file, bucket, pathPrefix);
      onChange(url);
    } catch {
      toast.error("Falha ao enviar a imagem. Tente novamente.");
    } finally {
      setUploading(false);
    }
  }

  async function handleRemove() {
    if (value) {
      const path = pathFromPublicUrl(bucket, value);
      if (path) await deleteImage(bucket, path).catch(() => {});
    }
    onChange(null);
  }

  return (
    <div
      className={cn(
        "relative flex w-full items-center justify-center overflow-hidden rounded-lg border border-dashed border-border bg-muted/40",
        aspect,
        className
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
          e.target.value = "";
        }}
      />

      {value ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="" className="h-full w-full object-cover" />
          <button
            type="button"
            onClick={handleRemove}
            className="absolute right-2 top-2 flex size-7 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm hover:bg-background"
            aria-label="Remover imagem"
          >
            <X className="size-4" />
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="flex flex-col items-center gap-1.5 p-6 text-muted-foreground hover:text-foreground"
        >
          {uploading ? (
            <Loader2 className="size-5 animate-spin" />
          ) : (
            <ImagePlus className="size-5" strokeWidth={1.5} />
          )}
          <span className="text-xs font-medium">
            {uploading ? "Enviando..." : "Enviar imagem"}
          </span>
        </button>
      )}
    </div>
  );
}
