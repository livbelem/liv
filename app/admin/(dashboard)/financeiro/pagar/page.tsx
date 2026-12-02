import { EntriesPage } from "@/components/admin/finance/entries-page";

export default async function PayablePage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; de?: string; ate?: string; q?: string }>;
}) {
  return <EntriesPage kind="pagar" searchParams={await searchParams} />;
}
