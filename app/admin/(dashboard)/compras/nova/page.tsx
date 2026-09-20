import { PurchaseForm } from "@/components/admin/purchase-form";
import { getSuppliers } from "@/lib/data/purchases";
import { getVariantsForSelect } from "@/lib/data/stock";

export default async function NewPurchasePage() {
  const [suppliers, variants] = await Promise.all([
    getSuppliers(),
    getVariantsForSelect(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl">Nova compra</h1>
        <p className="text-sm text-muted-foreground">
          Registre uma compra de fornecedor. O estoque só é atualizado quando
          você marcar como recebida.
        </p>
      </div>
      <PurchaseForm suppliers={suppliers ?? []} variants={variants ?? []} />
    </div>
  );
}
