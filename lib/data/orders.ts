import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import type { Order, OrderItem, OrderStatus } from "@/lib/database.types";

export async function getOrders(status?: OrderStatus) {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  let query = supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (status) query = query.eq("status", status);

  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function getOrderById(
  id: string
): Promise<(Order & { items: OrderItem[] }) | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("*, items:order_items(*)")
    .eq("id", id)
    .single()
    .returns<Order & { items: OrderItem[] }>();

  if (error) return null;
  return data;
}

export type BoardOrderItem = OrderItem & {
  /** foto do produto (da cor comprada, quando houver) */
  image: string | null;
};
export type BoardOrder = Order & { items: BoardOrderItem[] };

type RawBoardOrder = Order & {
  items: (OrderItem & {
    variant: {
      product: { images: { url: string; position: number; color_name: string | null }[] } | null;
    } | null;
  })[];
};

/** Pedidos com itens (e a foto de cada item) para o quadro, e a hora da leitura. */
export async function getOrdersWithItems(): Promise<{ orders: BoardOrder[]; fetchedAt: number }> {
  const fetchedAt = Date.now();
  if (!isSupabaseConfigured()) return { orders: [], fetchedAt };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      "*, items:order_items(*, variant:product_variants(product:products(images:product_images(url, position, color_name))))"
    )
    .order("created_at", { ascending: false })
    .limit(500)
    .returns<RawBoardOrder[]>();
  if (error) throw error;
  const orders = (data ?? []).map(({ items, ...order }) => ({
    ...order,
    items: items.map(({ variant, ...item }) => {
      const images = [...(variant?.product?.images ?? [])].sort((a, b) => a.position - b.position);
      const image =
        images.find((img) => img.color_name === item.color_name)?.url ?? images[0]?.url ?? null;
      return { ...item, image };
    }),
  }));
  return { orders, fetchedAt };
}

export interface PosVariant {
  id: string;
  size: string;
  color: string;
  colorHex: string | null;
  price: number;
  stock: number;
}

export interface PosProduct {
  id: string;
  name: string;
  /** primeira foto do produto */
  image: string | null;
  /** foto de cada cor, quando cadastrada */
  colorImages: Record<string, string>;
  minPrice: number;
  stock: number;
  variants: PosVariant[];
}

interface PosProductRow {
  id: string;
  name: string;
  base_price: number;
  status: string;
  images: { url: string; position: number; color_name: string | null }[];
  variants: {
    id: string;
    size: string;
    color_name: string;
    color_hex: string | null;
    price_override: number | null;
    stock_quantity: number;
  }[];
}

/** Catálogo para o PDV (pedido manual): produtos com fotos, cores, tamanhos, preço e estoque. */
export async function getProductsForPos(): Promise<PosProduct[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, name, base_price, status, images:product_images(url, position, color_name), variants:product_variants(id, size, color_name, color_hex, price_override, stock_quantity)"
    )
    .neq("status", "archived")
    .order("name")
    .returns<PosProductRow[]>();
  if (error) throw error;
  return (data ?? [])
    .filter((p) => p.variants.length > 0)
    .map((p) => {
      const images = [...p.images].sort((a, b) => a.position - b.position);
      const colorImages: Record<string, string> = {};
      for (const img of images) {
        if (img.color_name && !colorImages[img.color_name]) colorImages[img.color_name] = img.url;
      }
      const variants = p.variants.map((v) => ({
        id: v.id,
        size: v.size,
        color: v.color_name,
        colorHex: v.color_hex,
        price: Number(v.price_override ?? p.base_price),
        stock: v.stock_quantity,
      }));
      return {
        id: p.id,
        name: p.name,
        image: images[0]?.url ?? null,
        colorImages,
        minPrice: Math.min(...variants.map((v) => v.price)),
        stock: variants.reduce((s, v) => s + v.stock, 0),
        variants,
      };
    });
}
