import { EntriesPage } from "@/components/admin/finance/entries-page";

export default async function ReceivablePage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; de?: string; ate?: string; q?: string }>;
}) {
  return <EntriesPage kind="receber" searchParams={await searchParams} />;
}
