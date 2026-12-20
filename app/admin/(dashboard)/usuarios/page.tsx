import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { requireActiveAdmin } from "@/lib/auth/require-admin";
import { getPanelUsers, UsersMigrationPendingError, type PanelUser } from "@/lib/data/users";
import { formatDate, formatDateTime } from "@/lib/format";
import { NewUserButton } from "@/components/admin/users/user-form-dialog";
import { UserRowActions } from "@/components/admin/users/user-row-actions";

export default async function AdminUsersPage() {
  const currentUserId = await requireActiveAdmin();
  if (!currentUserId) redirect("/admin/login");

  let users: PanelUser[];
  try {
    users = await getPanelUsers();
  } catch (err) {
    if (!(err instanceof UsersMigrationPendingError)) throw err;
    return (
      <div className="space-y-4">
        <h1 className="font-heading text-2xl">Usuários</h1>
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Falta preparar o banco de dados para a gestão de usuários: rode o arquivo
          supabase/migrations/0007_admin_users.sql no SQL Editor do Supabase e recarregue
          esta página.
        </div>
      </div>
    );
  }
  const activeCount = users.filter((u) => u.active).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl">Usuários</h1>
          <p className="text-sm text-muted-foreground">
            Quem pode entrar no painel administrativo · {activeCount}{" "}
            {activeCount === 1 ? "ativo" : "ativos"}
          </p>
        </div>
        <NewUserButton />
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-background">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="p-4">Nome</th>
              <th className="p-4">E-mail</th>
              <th className="p-4">Último acesso</th>
              <th className="p-4">Cadastrado em</th>
              <th className="p-4">Status</th>
              <th className="p-4"></th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const isSelf = u.id === currentUserId;
              return (
                <tr
                  key={u.id}
                  className={
                    u.active
                      ? "border-b border-border/60 last:border-0"
                      : "border-b border-border/60 text-muted-foreground last:border-0"
                  }
                >
                  <td className="p-4 font-medium">
                    {u.name ?? "—"}
                    {isSelf && (
                      <span className="ml-2 text-xs font-normal text-muted-foreground">
                        (você)
                      </span>
                    )}
                  </td>
                  <td className="p-4">{u.email}</td>
                  <td className="p-4 text-muted-foreground">
                    {u.lastSignInAt ? formatDateTime(u.lastSignInAt) : "Nunca entrou"}
                  </td>
                  <td className="p-4 text-muted-foreground">{formatDate(u.createdAt)}</td>
                  <td className="p-4">
                    <Badge variant={u.active ? "default" : "secondary"}>
                      {u.active ? "Ativo" : "Desativado"}
                    </Badge>
                  </td>
                  <td className="p-4">
                    <UserRowActions user={u} isSelf={isSelf} />
                  </td>
                </tr>
              );
            })}
            {users.length === 0 && (
              <tr>
                <td colSpan={6} className="p-8 text-center text-sm text-muted-foreground">
                  Nenhum usuário cadastrado ainda.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
