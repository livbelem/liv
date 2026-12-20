"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2, Plus, Settings2, X } from "lucide-react";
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
import { type ProductInput } from "@/lib/validations/product";
import { SIZE_GROUPS, normalizeSize, sizeKey, sortSizes } from "@/lib/sizes";
import { ColorPhotoList } from "@/components/admin/color-photo-list";
import { CategoryManagerDialog } from "@/components/admin/category-manager-dialog";
import {
  createProduct,
  updateProduct,
  saveColorPhotos,
} from "@/app/admin/(dashboard)/produtos/actions";
import type { Category } from "@/lib/database.types";

interface ColorState {
  /** id local e estável: a grade de estoque não se perde ao renomear a cor */
  key: string;
  /** nome já salvo no banco (só na edição) */
  originalName?: string;
  name: string;
  hex: string;
  photos: string[];
}

let colorKeySeq = 0;
function newColorKey() {
  colorKeySeq += 1;
  return `c${colorKeySeq}-${Date.now()}`;
}

const NO_CATEGORY = "none";

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function ProductForm({
  categories: initialCategories,
  productId,
  defaultValues,
}: {
  categories: Category[];
  productId?: string;
  defaultValues?: ProductInput;
}) {
  const router = useRouter();
  const [categories, setCategories] = useState(initialCategories);
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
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
    () =>
      defaultValues?.colors.map((c) => ({
        key: newColorKey(),
        originalName: c.name,
        name: c.name,
        hex: c.hex,
        photos: c.photos,
      })) ?? []
  );
  const [sizes, setSizes] = useState<string[]>(() => sortSizes(defaultValues?.sizes ?? []));
  const [customSize, setCustomSize] = useState("");
  const presetKeys = new Set(SIZE_GROUPS.flatMap((g) => g.sizes.map(sizeKey)));
  const customSizes = sizes.filter((s) => !presetKeys.has(sizeKey(s)));
  // estoque por "tamanho__chaveDaCor"; string para permitir apagar o campo e digitar
  const [stock, setStock] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    const keyByName = new Map(colors.map((c) => [c.name, c.key]));
    defaultValues?.stock.forEach((s) => {
      const colorKey = keyByName.get(s.colorName);
      if (colorKey) map[`${s.size}__${colorKey}`] = String(s.quantity);
    });
    return map;
  });

  function handleNameChange(value: string) {
    setName(value);
    if (!productId) setSlug(slugify(value));
  }

  function addColor() {
    setColors((prev) => [...prev, { key: newColorKey(), name: "", hex: "#482e22", photos: [] }]);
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

  function hasSize(size: string) {
    const key = sizeKey(size);
    return sizes.some((s) => sizeKey(s) === key);
  }

  function toggleSize(size: string) {
    const key = sizeKey(size);
    setSizes((prev) =>
      prev.some((s) => sizeKey(s) === key)
        ? prev.filter((s) => sizeKey(s) !== key)
        : sortSizes([...prev, size])
    );
  }

  function addCustomSize() {
    const size = normalizeSize(customSize);
    if (!size) return;
    if (hasSize(size)) {
      toast.error(`O tamanho ${size} já está na lista.`);
      return;
    }
    setSizes((prev) => sortSizes([...prev, size]));
    setCustomSize("");
  }

  function getStockText(size: string, colorKey: string) {
    return stock[`${size}__${colorKey}`] ?? "0";
  }

  function getStock(size: string, colorKey: string) {
    const n = Math.floor(Number(stock[`${size}__${colorKey}`]));
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  function setStockCell(size: string, colorKey: string, value: string) {
    // só dígitos: sem negativos nem decimais
    setStock((prev) => ({ ...prev, [`${size}__${colorKey}`]: value.replace(/\D/g, "") }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!name.trim() || !slug.trim()) {
      setFormError("Preencha o nome e o slug do produto.");
      return;
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug.trim())) {
      setFormError("O slug só pode ter letras minúsculas, números e hífens (ex: camiseta-preta).");
      return;
    }
    if (!basePrice || Number(basePrice) <= 0) {
      setFormError("Informe um preço válido.");
      return;
    }
    if (compareAtPrice && Number(compareAtPrice) <= Number(basePrice)) {
      setFormError("O preço antigo precisa ser maior que o preço atual (é ele que aparece riscado).");
      return;
    }
    if (colors.length === 0 || colors.some((c) => !c.name.trim())) {
      setFormError("Adicione ao menos uma cor (e dê um nome a cada uma).");
      return;
    }
    const colorNames = colors.map((c) => c.name.trim().toLowerCase());
    if (new Set(colorNames).size !== colorNames.length) {
      setFormError("Há cores com o mesmo nome: cada cor precisa de um nome diferente.");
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
      lowStockThreshold:
        lowStockThreshold.trim() === "" ? 5 : Math.max(0, Math.floor(Number(lowStockThreshold)) || 0),
      colors: colors.map((c) => ({
        name: c.name.trim(),
        originalName: c.originalName,
        hex: c.hex,
        photos: c.photos,
      })),
      sizes: sortSizes(sizes),
      stock: colors.flatMap((c) =>
        sizes.map((size) => ({
          size,
          colorName: c.name.trim(),
          quantity: getStock(size, c.key),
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

    if (result.error) toast.warning(result.error);
    else toast.success("Produto salvo com sucesso.");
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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Label>Categoria</Label>
            <button
              type="button"
              onClick={() => setCategoryDialogOpen(true)}
              className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <Settings2 className="size-3.5" /> Gerenciar categorias
            </button>
          </div>
          <Select
            value={categoryId ?? NO_CATEGORY}
            onValueChange={(v) => setCategoryId(v === NO_CATEGORY ? undefined : v)}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Selecione" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_CATEGORY}>Sem categoria</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <CategoryManagerDialog
            open={categoryDialogOpen}
            onOpenChange={setCategoryDialogOpen}
            categories={categories}
            onCreated={(category) => {
              setCategories((prev) =>
                [...prev, category].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
              );
              setCategoryId(category.id);
            }}
            onDeleted={(id) => {
              setCategories((prev) => prev.filter((c) => c.id !== id));
              setCategoryId((current) => (current === id ? undefined : current));
            }}
          />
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
        <div className="flex flex-wrap items-center justify-between gap-3">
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
              key={color.key}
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
                aria-label={`Remover cor ${color.name || ""}`.trim()}
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-lg border border-border bg-background p-6">
        <h2 className="font-heading text-lg">Tamanhos disponíveis</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Marque os tamanhos da peça ou digite outro (ex.: 52, P/M, 2 anos).
        </p>

        <div className="mt-4 space-y-3">
          {SIZE_GROUPS.map((group) => (
            <div key={group.label} className="flex flex-wrap items-center gap-2">
              <span className="w-24 shrink-0 text-xs text-muted-foreground">{group.label}</span>
              {group.sizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => toggleSize(size)}
                  aria-pressed={hasSize(size)}
                  className={cn(
                    "flex h-10 min-w-10 items-center justify-center rounded-md border px-3 text-sm font-medium",
                    hasSize(size)
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border hover:bg-muted"
                  )}
                >
                  {size}
                </button>
              ))}
            </div>
          ))}

          <div className="flex flex-wrap items-center gap-2">
            <span className="w-24 shrink-0 text-xs text-muted-foreground">Outro</span>
            {customSizes.map((size) => (
              <span
                key={size}
                className="flex h-10 items-center gap-1 rounded-md border border-primary bg-primary pl-3 pr-1.5 text-sm font-medium text-primary-foreground"
              >
                {size}
                <button
                  type="button"
                  onClick={() => toggleSize(size)}
                  className="flex size-6 items-center justify-center rounded hover:bg-white/15"
                  aria-label={`Remover tamanho ${size}`}
                >
                  <X className="size-3.5" />
                </button>
              </span>
            ))}
            <Input
              value={customSize}
              onChange={(e) => setCustomSize(e.target.value)}
              onKeyDown={(e) => {
                // Enter adiciona o tamanho em vez de enviar o formulário do produto
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustomSize();
                }
              }}
              placeholder="Outro tamanho"
              maxLength={12}
              className="h-10 w-36"
              aria-label="Outro tamanho"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={addCustomSize}
              disabled={!customSize.trim()}
            >
              <Plus className="size-4" /> Adicionar
            </Button>
          </div>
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
                {colors.map((color) => (
                  <tr key={color.key} className="border-b border-border/60 last:border-0">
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
                          inputMode="numeric"
                          className="mx-auto w-16 text-center"
                          value={getStockText(size, color.key)}
                          onChange={(e) => setStockCell(size, color.key, e.target.value)}
                          onFocus={(e) => e.target.select()}
                          aria-label={`Estoque ${color.name || "cor"} ${size}`}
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
