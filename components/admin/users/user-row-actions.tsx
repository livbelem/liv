"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Pencil, UserCheck, UserX } from "lucide-react";
import { setUserActive } from "@/app/admin/(dashboard)/usuarios/actions";
import type { PanelUser } from "@/lib/data/users";
import { UserFormDialog } from "./user-form-dialog";

export function UserRowActions({ user, isSelf }: { user: PanelUser; isSelf: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleToggle() {
    const label = user.name ?? user.email;
    const question = user.active
      ? `Desativar ${label}? A pessoa perde o acesso ao painel na hora.`
      : `Reativar ${label}? A pessoa volta a poder entrar no painel.`;
    if (!confirm(question)) return;

    setLoading(true);
    const result = await setUserActive(user.id, !user.active);
    setLoading(false);

    if (!result.ok) {
      toast.error(result.error ?? "Não foi possível alterar o usuário.");
      return;
    }
    toast.success(user.active ? "Usuário desativado." : "Usuário reativado.");
    router.refresh();
  }

  return (
    <div className="flex items-center justify-end gap-1">
      <button
        onClick={() => setEditing(true)}
        className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        aria-label="Editar usuário"
        title="Editar"
      >
        <Pencil className="size-4" />
      </button>
      {!isSelf && (
        <button
          onClick={handleToggle}
          disabled={loading}
          className={
            user.active
              ? "flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive"
              : "flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          }
          aria-label={user.active ? "Desativar usuário" : "Reativar usuário"}
          title={user.active ? "Desativar" : "Reativar"}
        >
          {user.active ? <UserX className="size-4" /> : <UserCheck className="size-4" />}
        </button>
      )}
      {editing && <UserFormDialog open={editing} onOpenChange={setEditing} user={user} />}
    </div>
  );
}
