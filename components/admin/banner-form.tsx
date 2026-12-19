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
import {
  BANNER_PLACEMENTS,
  PLACEMENT_INFO,
  type BannerPlacement,
} from "@/lib/banner-placements";
import type { BannerInput } from "@/lib/validations/banner";
import type { Category } from "@/lib/database.types";

type LinkMode = "none" | "category" | "offers" | "all" | "custom";

/** Lê um link salvo e descobre para onde ele aponta (aceita relativo ou com o domínio da loja). */
function parseLink(link: string | undefined, categories: Category[]): { mode: LinkMode; slug?: string } {
  const value = (link ?? "").trim();
  if (!value) return { mode: "none" };
  let path = value;
  try {
    const url = new URL(value, "https://loja.local");
    const sameSite =
      value.startsWith("/") || /(^|\.)livmodacasual\.com$/i.test(url.hostname) || url.hostname.endsWith(".vercel.app");
    if (!sameSite) return { mode: "custom" };
    path = url.pathname + url.search;
    if (url.pathname === "/produtos") {
      const slug = url.searchParams.get("categoria");
      if (slug && categories.some((c) => c.slug === slug) && Array.from(url.searchParams.keys()).length === 1) {
        return { mode: "category", slug };
      }
      if (url.searchParams.get("ofertas") === "1" && Array.from(url.searchParams.keys()).length === 1) return { mode: "offers" };
      if (Array.from(url.searchParams.keys()).length === 0) return { mode: "all" };
    }
  } catch {
    // link fora do padrão: fica como personalizado
  }
  return { mode: path ? "custom" : "none" };
}

const LINK_MODES: { value: LinkMode; label: string }[] = [
  { value: "category", label: "Uma categoria" },
  { value: "offers", label: "Ofertas" },
  { value: "all", label: "Todos os produtos" },
  { value: "custom", label: "Link personalizado" },
  { value: "none", label: "Sem link" },
];

export function BannerForm({
  categories,
  bannerId,
  defaultValues,
  initialPlacement = "hero",
}: {
  categories: Category[];
  bannerId?: string;
  defaultValues?: BannerInput;
  initialPlacement?: BannerPlacement;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [placement, setPlacement] = useState<BannerPlacement>(
    defaultValues?.placement ?? initialPlacement
  );
  const [title, setTitle] = useState(defaultValues?.title ?? "");
  const [imageUrl, setImageUrl] = useState<string | null>(defaultValues?.imageUrl || null);
  const [mobileImageUrl, setMobileImageUrl] = useState<string | null>(
    defaultValues?.mobileImageUrl || null
  );
  const initialLink = parseLink(defaultValues?.linkUrl, categories);
  const [linkMode, setLinkMode] = useState<LinkMode>(initialLink.mode);
  const [linkCategorySlug, setLinkCategorySlug] = useState<string | undefined>(initialLink.slug);
  const [linkUrl, setLinkUrl] = useState(defaultValues?.linkUrl ?? "");
  const [categoryId, setCategoryId] = useState<string | undefined>(
    defaultValues?.categoryId ?? undefined
  );
  const [active, setActive] = useState(defaultValues?.active ?? true);

  const info = PLACEMENT_INFO[placement];
  const isAnnouncement = placement === "announcement";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (title.trim().length < 2) {
      setFormError(isAnnouncement ? "Escreva o texto do aviso." : "Informe um título.");
      return;
    }
    if (info.needsImage && !imageUrl) {
      setFormError("Envie a imagem do banner.");
      return;
    }
    if (info.needsCategory && !categoryId) {
      setFormError("Escolha a categoria.");
      return;
    }
    if (linkMode === "category" && !linkCategorySlug) {
      setFormError("Escolha a categoria para onde o banner leva.");
      return;
    }
    // categoria, ofertas e todos os produtos viram caminhos da própria loja:
    // funcionam em qualquer domínio e acompanham a categoria pelo endereço dela
    const link =
      linkMode === "category"
        ? `/produtos?categoria=${linkCategorySlug}`
        : linkMode === "offers"
          ? "/produtos?ofertas=1"
          : linkMode === "all"
            ? "/produtos"
            : linkMode === "custom"
              ? linkUrl.trim()
              : "";
    if (linkMode === "custom" && !link) {
      setFormError("Informe o link personalizado ou escolha outra opção.");
      return;
    }
    if (link && !link.startsWith("/") && !/^https?:\/\//i.test(link)) {
      setFormError("O link deve começar com / (página da loja) ou https://");
      return;
    }

    const payload: BannerInput = {
      placement,
      title: title.trim(),
      imageUrl: imageUrl ?? undefined,
      mobileImageUrl: info.mobileSize ? mobileImageUrl : null,
      linkUrl: link || undefined,
      categoryId: info.needsCategory ? categoryId ?? null : null,
      active,
    };

    setSubmitting(true);
    const result = bannerId ? await updateBanner(bannerId, payload) : await createBanner(payload);

    if (!result.ok) {
      setFormError(result.error ?? "Não foi possível salvar o banner.");
      setSubmitting(false);
      return;
    }

    toast.success("Banner salvo com sucesso.");
    router.push("/admin/banners");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-3xl space-y-6">
      <div className="space-y-1.5">
        <Label>Onde aparece</Label>
        <Select value={placement} onValueChange={(v) => setPlacement(v as BannerPlacement)}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {BANNER_PLACEMENTS.map((p) => (
              <SelectItem key={p} value={p}>
                {PLACEMENT_INFO[p].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">{info.description}</p>
      </div>

      {info.needsCategory && (
        <div className="space-y-1.5">
          <Label>Categoria</Label>
          <Select value={categoryId} onValueChange={setCategoryId}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Escolha a categoria" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {info.needsImage && (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-[2fr_1fr]">
          <div className="space-y-1.5">
            <Label>{info.mobileSize ? "Imagem para computador" : "Imagem"}</Label>
            <ImageUploader
              bucket="banners"
              value={imageUrl}
              onChange={setImageUrl}
              aspect={info.desktopAspect}
            />
            <p className="text-xs text-muted-foreground">Tamanho recomendado: {info.desktopSize}.</p>
          </div>

          {info.mobileSize && (
            <div className="space-y-1.5">
              <Label>Imagem para celular (opcional)</Label>
              <ImageUploader
                bucket="banners"
                value={mobileImageUrl}
                onChange={setMobileImageUrl}
                aspect={info.mobileAspect}
              />
              <p className="text-xs text-muted-foreground">
                {info.mobileSize}. Sem ela, o celular mostra a imagem de computador recortada.
              </p>
            </div>
          )}
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="title">{isAnnouncement ? "Texto do aviso" : "Título (descrição da imagem)"}</Label>
        <Input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          placeholder={
            isAnnouncement ? "Frete grátis a partir de R$ 150 · 10% off no Pix" : "Nova coleção de verão"
          }
        />
        {!isAnnouncement && (
          <p className="text-xs text-muted-foreground">
            Não aparece escrito no site: é lido por leitores de tela e pelo Google.
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label>Ao clicar, levar o cliente para</Label>
        <div className="flex flex-wrap gap-2">
          {LINK_MODES.map((m) => (
            <button
              key={m.value}
              type="button"
              onClick={() => setLinkMode(m.value)}
              className={
                linkMode === m.value
                  ? "rounded-md border border-[color:var(--liv-brown)] bg-[color:var(--liv-brown)] px-3 py-1.5 text-sm text-[color:var(--liv-cream)]"
                  : "rounded-md border border-border bg-background px-3 py-1.5 text-sm hover:border-foreground/30"
              }
            >
              {m.label}
            </button>
          ))}
        </div>

        {linkMode === "category" && (
          <Select value={linkCategorySlug} onValueChange={setLinkCategorySlug}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Escolha a categoria" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.slug}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {linkMode === "custom" && (
          <Input
            id="linkUrl"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="/produtos?categoria=vestidos  ou  https://..."
          />
        )}

        <p className="text-xs text-muted-foreground">
          {linkMode === "category"
            ? linkCategorySlug
              ? `Abre a página da categoria no site (/produtos?categoria=${linkCategorySlug}).`
              : "Abre a página da categoria escolhida no site."
            : linkMode === "offers"
              ? "Abre a página de ofertas."
              : linkMode === "all"
                ? "Abre a lista com todos os produtos."
                : linkMode === "none"
                  ? "O banner aparece sem ser clicável."
                  : "Use / para páginas da loja ou https:// para outro site."}
        </p>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={active}
          onChange={(e) => setActive(e.target.checked)}
          className="size-4 rounded border-input"
        />
        Ativo (aparece no site)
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
