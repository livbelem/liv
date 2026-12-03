"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  createCategory,
  deleteCategory,
  getCategoryUsage,
} from "@/app/admin/(dashboard)/produtos/category-actions";
import type { Category } from "@/lib/database.types";

export function CategoryManagerDialog({
  open,
  onOpenChange,
  categories,
  onCreated,
  onDeleted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: Category[];
  onCreated: (category: Category) => void;
  onDeleted: (id: string) => void;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    // o diálogo fica dentro do formulário do produto: não deixa o submit subir
    e.preventDefault();
    e.stopPropagation();
    setError(null);

    setCreating(true);
    const result = await createCategory(name);
    setCreating(false);

    if (!result.ok || !result.category) {
      setError(result.error ?? "Não foi possível criar a categoria.");
      return;
    }

    setName("");
    onCreated(result.category);
    toast.success(`Categoria "${result.category.name}" criada.`);
    router.refresh();
  }

  async function handleDelete(category: Category) {
    setError(null);
    setDeletingId(category.id);

    const usage = await getCategoryUsage(category.id);
    const warnings: string[] = [];
    if (usage.products > 0) {
      warnings.push(
        `${usage.products} produto(s) ficarão sem categoria (não são apagados).`
      );
    }
    if (usage.banners > 0) {
      warnings.push(`${usage.banners} banner(s) desta categoria serão apagados.`);
    }

    const message = [`Remover a categoria "${category.name}"?`, ...warnings].join("\n\n");
    if (!confirm(message)) {
      setDeletingId(null);
      return;
    }

    const result = await deleteCategory(category.id);
    setDeletingId(null);

    if (!result.ok) {
      setError(result.error ?? "Não foi possível remover a categoria.");
      return;
    }

    onDeleted(category.id);
    toast.success(`Categoria "${category.name}" removida.`);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg">Categorias</DialogTitle>
          <DialogDescription>
            Crie ou remova as categorias que aparecem no menu da loja.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleCreate} className="flex gap-2">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nova categoria (ex: Shorts)"
            aria-label="Nome da nova categoria"
          />
          <Button type="submit" disabled={creating || name.trim().length < 2}>
            {creating ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
            Adicionar
          </Button>
        </form>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <ul className="max-h-72 divide-y divide-border overflow-y-auto rounded-lg border border-border">
          {categories.map((c) => (
            <li key={c.id} className="flex items-center justify-between px-3 py-2 text-sm">
              <span>{c.name}</span>
              <button
                type="button"
                onClick={() => handleDelete(c)}
                disabled={deletingId !== null}
                className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive disabled:opacity-50"
                aria-label={`Remover categoria ${c.name}`}
              >
                {deletingId === c.id ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Trash2 className="size-4" />
                )}
              </button>
            </li>
          ))}
          {categories.length === 0 && (
            <li className="px-3 py-6 text-center text-sm text-muted-foreground">
              Nenhuma categoria cadastrada.
            </li>
          )}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
