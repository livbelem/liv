"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ImageUploader } from "@/components/admin/image-uploader";
import { createBanner, updateBanner } from "@/app/admin/(dashboard)/banners/actions";
import type { BannerInput } from "@/lib/validations/banner";
import type { Category } from "@/lib/database.types";

export function BannerForm({
  categories,
  bannerId,
  defaultValues,
}: {
  categories: Category[];
  bannerId?: string;
  defaultValues?: BannerInput;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [title, setTitle] = useState(defaultValues?.title ?? "");
  const [imageUrl, setImageUrl] = useState<string | null>(defaultValues?.imageUrl ?? null);
  const [linkUrl, setLinkUrl] = useState(defaultValues?.linkUrl ?? "");
  const [categoryId, setCategoryId] = useState<string | undefined>(
    defaultValues?.categoryId ?? undefined
  );
  const [active, setActive] = useState(defaultValues?.active ?? true);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!title.trim()) {
      setFormError("Informe um título.");
      return;
    }
    if (!imageUrl) {
      setFormError("Envie uma imagem para o banner.");
      return;
    }

    const payload: BannerInput = {
      title: title.trim(),
      imageUrl,
      linkUrl: linkUrl || undefined,
      categoryId: categoryId ?? null,
      active,
    };

    setSubmitting(true);
    const result = bannerId
      ? await updateBanner(bannerId, payload)
      : await createBanner(payload);

    if (!result.ok) {
      toast.error(result.error ?? "Não foi possível salvar o banner.");
      setSubmitting(false);
      return;
    }

    toast.success("Banner salvo com sucesso.");
    router.push("/admin/banners");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-6">
      <div className="space-y-1.5">
        <Label>Imagem do banner</Label>
        <ImageUploader
          bucket="banners"
          value={imageUrl}
          onChange={setImageUrl}
          aspect="aspect-[21/9]"
        />
        <p className="text-xs text-muted-foreground">
          Recomendado: imagem larga (proporção ~21:9), boa pra topo de página.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="title">Título</Label>
        <Input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Nova coleção de verão"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="linkUrl">Link (opcional)</Label>
        <Input
          id="linkUrl"
          value={linkUrl}
          onChange={(e) => setLinkUrl(e.target.value)}
          placeholder="/produtos?categoria=vestidos"
        />
      </div>

      <div className="space-y-1.5">
        <Label>Onde aparece</Label>
        <Select
          value={categoryId ?? "home"}
          onValueChange={(v) => setCategoryId(v === "home" ? undefined : v)}
        >
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="home">Carrossel da home</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                Topo da categoria — {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={active}
          onChange={(e) => setActive(e.target.checked)}
          className="size-4 rounded border-input"
        />
        Ativo
      </label>

      {formError && <p className="text-sm text-destructive">{formError}</p>}

      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancelar
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? "Salvando..." : "Salvar banner"}
        </Button>
      </div>
    </form>
  );
}
