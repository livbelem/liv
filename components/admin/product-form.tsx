"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { SIZE_OPTIONS, type ProductInput } from "@/lib/validations/product";
import { ColorPhotoList } from "@/components/admin/color-photo-list";
import {
  createProduct,
  updateProduct,
  saveColorPhotos,
} from "@/app/admin/(dashboard)/produtos/actions";
import type { Category } from "@/lib/database.types";

interface ColorState {
  name: string;
  hex: string;
  photos: string[];
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function ProductForm({
  categories,
  productId,
  defaultValues,
}: {
  categories: Category[];
  productId?: string;
  defaultValues?: ProductInput;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [name, setName] = useState(defaultValues?.name ?? "");
  const [slug, setSlug] = useState(defaultValues?.slug ?? "");
  const [description, setDescription] = useState(defaultValues?.description ?? "");
  const [categoryId, setCategoryId] = useState<string | undefined>(
    defaultValues?.categoryId ?? undefined
  );
  const [basePrice, setBasePrice] = useState<string>(
    defaultValues?.basePrice ? String(defaultValues.basePrice) : ""
  );
  const [compareAtPrice, setCompareAtPrice] = useState<string>(
    defaultValues?.compareAtPrice ? String(defaultValues.compareAtPrice) : ""
  );
  const [status, setStatus] = useState<ProductInput["status"]>(
    defaultValues?.status ?? "active"
  );
  const [lowStockThreshold, setLowStockThreshold] = useState<string>(
    String(defaultValues?.lowStockThreshold ?? 5)
  );

  const [colors, setColors] = useState<ColorState[]>(
    defaultValues?.colors.map((c) => ({ name: c.name, hex: c.hex, photos: c.photos })) ?? []
  );
  const [sizes, setSizes] = useState<string[]>(defaultValues?.sizes ?? []);
  const [stock, setStock] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    defaultValues?.stock.forEach((s) => {
      map[`${s.size}__${s.colorName}`] = s.quantity;
    });
    return map;
  });

  function handleNameChange(value: string) {
    setName(value);
    if (!productId) setSlug(slugify(value));
  }

  function addColor() {
    setColors((prev) => [...prev, { name: "", hex: "#482e22", photos: [] }]);
  }

  function updateColor(index: number, patch: Partial<ColorState>) {
    setColors((prev) => prev.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  }

  async function handlePhotosChange(index: number, photos: string[]) {
    updateColor(index, { photos });
    if (!productId) return;

    const colorName = colors[index]?.name ?? "";
    if (!colorName.trim()) {
      toast.error("Dê um nome à cor para que as fotos sejam salvas.");
      return;
    }

    const result = await saveColorPhotos(productId, colorName, photos);
    if (!result.ok) {
      toast.error(result.error ?? "Não foi possível salvar as fotos.");
      return;
    }
    toast.success("Fotos salvas.");
  }

  function removeColor(index: number) {
    setColors((prev) => prev.filter((_, i) => i !== index));
  }

  function toggleSize(size: string) {
    setSizes((prev) =>
      prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size]
    );
  }

  function getStock(size: string, colorName: string) {
    return stock[`${size}__${colorName}`] ?? 0;
  }

  function setStockCell(size: string, colorName: string, qty: number) {
    setStock((prev) => ({ ...prev, [`${size}__${colorName}`]: Math.max(0, qty) }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!name.trim() || !slug.trim()) {
      setFormError("Preencha o nome e o slug do produto.");
      return;
    }
    if (!basePrice || Number(basePrice) <= 0) {
      setFormError("Informe um preço válido.");
      return;
    }
    if (colors.length === 0 || colors.some((c) => !c.name.trim())) {
      setFormError("Adicione ao menos uma cor (e dê um nome a cada uma).");
      return;
    }
    if (sizes.length === 0) {
      setFormError("Selecione ao menos um tamanho.");
      return;
    }

    const payload: ProductInput = {
      name: name.trim(),
      slug: slug.trim(),
      description: description || undefined,
      categoryId: categoryId ?? null,
      basePrice: Number(basePrice),
      compareAtPrice: compareAtPrice ? Number(compareAtPrice) : null,
      status,
      lowStockThreshold: Number(lowStockThreshold) || 5,
      colors: colors.map((c) => ({ name: c.name.trim(), hex: c.hex, photos: c.photos })),
      sizes,
      stock: colors.flatMap((c) =>
        sizes.map((size) => ({
          size,
          colorName: c.name.trim(),
          quantity: getStock(size, c.name),
        }))
      ),
    };

    setSubmitting(true);
    const result = productId
      ? await updateProduct(productId, payload)
      : await createProduct(payload);

    if (!result.ok) {
      toast.error(result.error ?? "Não foi possível salvar o produto.");
      setSubmitting(false);
      return;
    }

    toast.success("Produto salvo com sucesso.");
    router.push("/admin/produtos");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-10">
      <section className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-background p-6 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="name">Nome do produto</Label>
          <Input
            id="name"
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder="Camiseta Básica Algodão"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="slug">Slug (URL)</Label>
          <Input
            id="slug"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="camiseta-basica-algodao"
          />
        </div>

        <div className="space-y-1.5">
          <Label>Categoria</Label>
          <Select value={categoryId} onValueChange={setCategoryId}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Selecione" />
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

        <div className="space-y-1.5">
          <Label htmlFor="basePrice">Preço (R$)</Label>
          <Input
            id="basePrice"
            type="number"
            step="0.01"
            min="0"
            value={basePrice}
            onChange={(e) => setBasePrice(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="compareAtPrice">Preço antigo (opcional, para promoção)</Label>
          <Input
            id="compareAtPrice"
            type="number"
            step="0.01"
            min="0"
            value={compareAtPrice}
            onChange={(e) => setCompareAtPrice(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label>Status</Label>
          <Select value={status} onValueChange={(v) => setStatus(v as ProductInput["status"])}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Ativo</SelectItem>
              <SelectItem value="draft">Rascunho</SelectItem>
              <SelectItem value="archived">Arquivado</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="lowStock">Alerta de estoque mínimo</Label>
          <Input
            id="lowStock"
            type="number"
            min="0"
            value={lowStockThreshold}
            onChange={(e) => setLowStockThreshold(e.target.value)}
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="description">Descrição</Label>
          <Textarea
            id="description"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
      </section>

      <section className="rounded-lg border border-border bg-background p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-heading text-lg">Cores do produto</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Cada cor pode ter suas próprias fotos — são elas que aparecem quando o
              cliente escolhe a cor na loja.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {productId
                ? "As fotos são salvas automaticamente ao enviar ou remover."
                : "As fotos só ficam salvas depois de clicar em Salvar produto."}
            </p>
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={addColor}>
            <Plus className="size-4" /> Cor
          </Button>
        </div>

        {colors.length === 0 && (
          <p className="mt-4 text-sm text-muted-foreground">
            Nenhuma cor adicionada ainda.
          </p>
        )}

        <div className="mt-4 space-y-4">
          {colors.map((color, index) => (
            <div
              key={index}
              className="flex flex-col gap-3 rounded-lg border border-border p-4 sm:flex-row sm:items-start"
            >
              <div className="flex shrink-0 items-center gap-2">
                <input
                  type="color"
                  value={color.hex}
                  onChange={(e) => updateColor(index, { hex: e.target.value })}
                  className="h-9 w-10 rounded-md border border-input"
                />
                <Input
                  value={color.name}
                  onChange={(e) => updateColor(index, { name: e.target.value })}
                  placeholder="Nome da cor (ex: Caramelo)"
                  className="w-44"
                />
              </div>

              <div className="flex-1">
                <ColorPhotoList
                  photos={color.photos}
                  onChange={(photos) => handlePhotosChange(index, photos)}
                  pathPrefix={slug || "produto-temp"}
                />
              </div>

              <button
                type="button"
                onClick={() => removeColor(index)}
                className="shrink-0 self-start text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-lg border border-border bg-background p-6">
        <h2 className="font-heading text-lg">Tamanhos disponíveis</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {SIZE_OPTIONS.map((size) => (
            <button
              key={size}
              type="button"
              onClick={() => toggleSize(size)}
              className={cn(
                "flex h-10 min-w-10 items-center justify-center rounded-md border px-3 text-sm font-medium",
                sizes.includes(size)
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border hover:bg-muted"
              )}
            >
              {size}
            </button>
          ))}
        </div>
      </section>

      {colors.length > 0 && sizes.length > 0 && (
        <section className="rounded-lg border border-border bg-background p-6">
          <h2 className="font-heading text-lg">Grade de estoque</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Quantidade em estoque por tamanho e cor.
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-4">Cor</th>
                  {sizes.map((size) => (
                    <th key={size} className="px-2 py-2 text-center">
                      {size}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {colors.map((color, colorIndex) => (
                  <tr key={colorIndex} className="border-b border-border/60 last:border-0">
                    <td className="py-2 pr-4">
                      <div className="flex items-center gap-2">
                        {color.photos[0] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={color.photos[0]}
                            alt=""
                            className="size-8 rounded object-cover"
                          />
                        ) : (
                          <span
                            className="size-8 rounded"
                            style={{ backgroundColor: color.hex }}
                          />
                        )}
                        <span className="font-medium">{color.name || "(sem nome)"}</span>
                      </div>
                    </td>
                    {sizes.map((size) => (
                      <td key={size} className="px-2 py-2">
                        <Input
                          type="number"
                          min="0"
                          className="mx-auto w-16 text-center"
                          value={getStock(size, color.name)}
                          onChange={(e) =>
                            setStockCell(size, color.name, Number(e.target.value) || 0)
                          }
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {formError && <p className="text-sm text-destructive">{formError}</p>}

      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancelar
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? "Salvando..." : "Salvar produto"}
        </Button>
      </div>
    </form>
  );
}
