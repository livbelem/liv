import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import { AdminSidebar } from "@/components/admin/sidebar";

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = isSupabaseConfigured()
    ? (await (await createClient()).auth.getUser()).data.user
    : null;

  return (
    <div className="flex min-h-screen bg-muted/30">
      <AdminSidebar email={user?.email} />
      <main className="flex-1 overflow-x-hidden px-6 py-8 sm:px-10">
        {children}
      </main>
    </div>
  );
}
