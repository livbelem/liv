"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Eye, EyeOff, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { createUser, updateUser } from "@/app/admin/(dashboard)/usuarios/actions";
import type { PanelUser } from "@/lib/data/users";

export function UserFormDialog({
  open,
  onOpenChange,
  user,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user?: PanelUser;
}) {
  const router = useRouter();
  const isEdit = Boolean(user);

  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) return setError("Informe o nome.");
    if (!email.trim()) return setError("Informe o e-mail.");
    if (!isEdit && password.length < 8) {
      return setError("A senha precisa ter pelo menos 8 caracteres.");
    }
    if (isEdit && password && password.length < 8) {
      return setError("A nova senha precisa ter pelo menos 8 caracteres.");
    }

    setSubmitting(true);
    const result = user
      ? await updateUser(user.id, { name, email, password })
      : await createUser({ name, email, password });
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? "Não foi possível salvar.");
      return;
    }

    toast.success(isEdit ? "Usuário atualizado." : "Usuário cadastrado.");
    onOpenChange(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg">
            {isEdit ? "Editar usuário" : "Novo usuário"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Altere os dados de acesso. Deixe a senha em branco para mantê-la."
              : "A pessoa entra no painel com este e-mail e senha."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="uf-name">Nome</Label>
            <Input
              id="uf-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Maria Silva"
              autoComplete="off"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="uf-email">E-mail</Label>
            <Input
              id="uf-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="maria@livmoda.com.br"
              autoComplete="off"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="uf-password">{isEdit ? "Nova senha" : "Senha"}</Label>
            <div className="relative">
              <Input
                id="uf-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isEdit ? "Manter a senha atual" : "Mínimo de 8 caracteres"}
                autoComplete="new-password"
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
                aria-label={showPassword ? "Esconder senha" : "Mostrar senha"}
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Salvando..." : isEdit ? "Salvar" : "Cadastrar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function NewUserButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus className="size-4" /> Novo usuário
      </Button>
      {open && <UserFormDialog open={open} onOpenChange={setOpen} />}
    </>
  );
}
