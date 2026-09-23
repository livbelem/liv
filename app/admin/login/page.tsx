import { LoginForm } from "./login-form";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const safeNext =
    next && next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin";

  return <LoginForm next={safeNext} />;
}
