import type { BannerPlacement } from "@/lib/banner-placements";
// Tipos do banco Supabase. Espelham supabase/migrations/*.sql — se o schema
// mudar, regenere com `supabase gen types typescript` ou atualize à mão.
//
// `Relationships: []` em cada tabela é exigido pelo tipo GenericTable do
// postgrest-js (Row/Insert/Update/Relationships) — sem ele o client não
// consegue inferir os tipos de insert/update e tudo vira `never`. Não
// descrevemos as FKs aqui porque todo select com join usa `.returns<T>()`
// explícito (ver lib/data/*.ts), então a metadata de relação não é usada.

export type ProductStatus = "active" | "draft" | "archived";
export type OrderStatus =
  | "aguardando_pagamento"
  | "pago"
  | "em_preparacao"
  | "enviado"
  | "entregue"
  | "cancelado";
export type PaymentStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "refunded"
  | "cancelled";
export type PurchaseStatus = "pending" | "received" | "cancelled";
export type StockMovementType =
  | "entrada"
  | "saida"
  | "compra"
  | "venda"
  | "ajuste"
  | "devolucao";
export type ProfileRole = "admin" | "customer";
export type FinancialKind = "receber" | "pagar";
export type FinancialStatus = "open" | "paid" | "cancelled";
export type FinancialOrigin = "manual" | "order" | "purchase" | "mp_fee";
export type FinancialCategoryKind = "receita" | "despesa";

export interface ShippingAddress {
  cep: string;
  street: string;
  number: string;
  complement?: string;
  neighborhood: string;
  city: string;
  state: string;
  /** CPF do comprador (checkout transparente: exigido pelo MP no Pix e boleto) */
  document?: string;
}

export interface Database {
  public: {
    Tables: {
      categories: {
        Row: {
          id: string;
          name: string;
          slug: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["categories"]["Insert"]>;
        Relationships: [];
      };
      products: {
        Row: {
          id: string;
          name: string;
          slug: string;
          description: string | null;
          category_id: string | null;
          base_price: number;
          compare_at_price: number | null;
          status: ProductStatus;
          cover_image: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          description?: string | null;
          category_id?: string | null;
          base_price: number;
          compare_at_price?: number | null;
          status?: ProductStatus;
          cover_image?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["products"]["Insert"]>;
        Relationships: [];
      };
      product_images: {
        Row: {
          id: string;
          product_id: string;
          url: string;
          position: number;
          color_name: string | null;
        };
        Insert: {
          id?: string;
          product_id: string;
          url: string;
          position?: number;
          color_name?: string | null;
        };
        Update: Partial<
          Database["public"]["Tables"]["product_images"]["Insert"]
        >;
        Relationships: [];
      };
      product_variants: {
        Row: {
          id: string;
          product_id: string;
          size: string;
          color_name: string;
          color_hex: string | null;
          sku: string | null;
          price_override: number | null;
          stock_quantity: number;
          low_stock_threshold: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          size: string;
          color_name: string;
          color_hex?: string | null;
          sku?: string | null;
          price_override?: number | null;
          stock_quantity?: number;
          low_stock_threshold?: number;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["product_variants"]["Insert"]
        >;
        Relationships: [];
      };
      suppliers: {
        Row: {
          id: string;
          name: string;
          contact_name: string | null;
          phone: string | null;
          email: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          contact_name?: string | null;
          phone?: string | null;
          email?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["suppliers"]["Insert"]>;
        Relationships: [];
      };
      purchases: {
        Row: {
          id: string;
          supplier_id: string | null;
          status: PurchaseStatus;
          notes: string | null;
          total: number;
          created_by: string | null;
          created_at: string;
          received_at: string | null;
          payment_due_date: string | null;
        };
        Insert: {
          id?: string;
          supplier_id?: string | null;
          status?: PurchaseStatus;
          notes?: string | null;
          total?: number;
          created_by?: string | null;
          created_at?: string;
          received_at?: string | null;
          payment_due_date?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["purchases"]["Insert"]>;
        Relationships: [];
      };
      purchase_items: {
        Row: {
          id: string;
          purchase_id: string;
          variant_id: string;
          quantity: number;
          unit_cost: number;
        };
        Insert: {
          id?: string;
          purchase_id: string;
          variant_id: string;
          quantity: number;
          unit_cost: number;
        };
        Update: Partial<
          Database["public"]["Tables"]["purchase_items"]["Insert"]
        >;
        Relationships: [];
      };
      stock_movements: {
        Row: {
          id: string;
          variant_id: string;
          type: StockMovementType;
          quantity: number;
          reference_type: "purchase" | "order" | "manual" | null;
          reference_id: string | null;
          note: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          variant_id: string;
          type: StockMovementType;
          quantity: number;
          reference_type?: "purchase" | "order" | "manual" | null;
          reference_id?: string | null;
          note?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["stock_movements"]["Insert"]
        >;
        Relationships: [];
      };
      orders: {
        Row: {
          id: string;
          order_number: number;
          customer_name: string;
          email: string;
          phone: string | null;
          shipping_address: ShippingAddress;
          status: OrderStatus;
          payment_status: PaymentStatus;
          payment_method: string | null;
          mp_preference_id: string | null;
          mp_payment_id: string | null;
          mp_fee: number | null;
          mp_net_amount: number | null;
          mp_release_date: string | null;
          subtotal: number;
          shipping_cost: number;
          /** desconto do Pix (migração 0009; ausente em bancos antigos) */
          discount?: number;
          payment_option?: "pix" | "cartao" | null;
          total: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          customer_name: string;
          email: string;
          phone?: string | null;
          shipping_address: ShippingAddress;
          status?: OrderStatus;
          payment_status?: PaymentStatus;
          payment_method?: string | null;
          mp_preference_id?: string | null;
          mp_payment_id?: string | null;
          mp_fee?: number | null;
          mp_net_amount?: number | null;
          mp_release_date?: string | null;
          subtotal: number;
          shipping_cost?: number;
          discount?: number;
          payment_option?: "pix" | "cartao" | null;
          total: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["orders"]["Insert"]>;
        Relationships: [];
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          variant_id: string | null;
          product_name: string;
          size: string;
          color_name: string;
          quantity: number;
          unit_price: number;
        };
        Insert: {
          id?: string;
          order_id: string;
          variant_id?: string | null;
          product_name: string;
          size: string;
          color_name: string;
          quantity: number;
          unit_price: number;
        };
        Update: Partial<
          Database["public"]["Tables"]["order_items"]["Insert"]
        >;
        Relationships: [];
      };
      financial_categories: {
        Row: {
          id: string;
          name: string;
          kind: FinancialCategoryKind;
          is_system: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          kind: FinancialCategoryKind;
          is_system?: boolean;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["financial_categories"]["Insert"]
        >;
        Relationships: [];
      };
      financial_entries: {
        Row: {
          id: string;
          kind: FinancialKind;
          description: string;
          category_id: string | null;
          amount: number;
          due_date: string;
          paid_at: string | null;
          status: FinancialStatus;
          origin: FinancialOrigin;
          reference_id: string | null;
          counterparty: string | null;
          notes: string | null;
          installment_group_id: string | null;
          installment_number: number | null;
          installment_total: number | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          kind: FinancialKind;
          description: string;
          category_id?: string | null;
          amount: number;
          due_date: string;
          paid_at?: string | null;
          status?: FinancialStatus;
          origin?: FinancialOrigin;
          reference_id?: string | null;
          counterparty?: string | null;
          notes?: string | null;
          installment_group_id?: string | null;
          installment_number?: number | null;
          installment_total?: number | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["financial_entries"]["Insert"]
        >;
        Relationships: [];
      };
      banners: {
        Row: {
          id: string;
          title: string;
          image_url: string;
          link_url: string | null;
          category_id: string | null;
          position: number;
          active: boolean;
          created_at: string;
          /** migration 0008; use placementOf() para ler com segurança */
          placement: BannerPlacement;
          mobile_image_url: string | null;
        };
        Insert: {
          id?: string;
          title: string;
          image_url: string;
          link_url?: string | null;
          category_id?: string | null;
          placement?: BannerPlacement;
          mobile_image_url?: string | null;
          position?: number;
          active?: boolean;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["banners"]["Insert"]>;
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          role: ProfileRole;
          active: boolean;
          created_at: string;
        };
        Insert: {
          id: string;
          full_name?: string | null;
          role?: ProfileRole;
          active?: boolean;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
        Relationships: [];
      };
      store_settings: {
        Row: {
          id: number;
          free_shipping_min: number;
          shipping_cost: number;
          pix_discount_percent: number;
          installment_rules: { min_amount: number; installments: number }[];
          installments_interest_free: boolean;
          /** migração 0010 */
          max_installments?: number;
          updated_at: string;
        };
        Insert: {
          id?: number;
          free_shipping_min?: number;
          shipping_cost?: number;
          pix_discount_percent?: number;
          installment_rules?: { min_amount: number; installments: number }[];
          installments_interest_free?: boolean;
          max_installments?: number;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["store_settings"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      fn_register_stock_movement: {
        Args: {
          p_variant_id: string;
          p_type: StockMovementType;
          p_quantity: number;
          p_note?: string | null;
          p_reference_type?: "purchase" | "order" | "manual";
          p_reference_id?: string | null;
        };
        Returns: Database["public"]["Tables"]["stock_movements"]["Row"];
      };
      fn_receive_purchase: {
        Args: { p_purchase_id: string };
        Returns: void;
      };
      fn_confirm_order_payment: {
        Args: {
          p_order_id: string;
          p_mp_payment_id: string;
          p_payment_method?: string | null;
          p_fee?: number | null;
          p_net?: number | null;
          p_release_date?: string | null;
        };
        Returns: void;
      };
      fn_settle_due_entries: {
        Args: Record<string, never>;
        Returns: number;
      };
      fn_set_order_payment_status: {
        Args: {
          p_order_id: string;
          p_payment_status: PaymentStatus;
          p_order_status: OrderStatus;
        };
        Returns: void;
      };
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

// Atalhos convenientes
export type Category = Database["public"]["Tables"]["categories"]["Row"];
export type Product = Database["public"]["Tables"]["products"]["Row"];
export type ProductImage =
  Database["public"]["Tables"]["product_images"]["Row"];
export type ProductVariant =
  Database["public"]["Tables"]["product_variants"]["Row"];
export type Supplier = Database["public"]["Tables"]["suppliers"]["Row"];
export type Purchase = Database["public"]["Tables"]["purchases"]["Row"];
export type PurchaseItem =
  Database["public"]["Tables"]["purchase_items"]["Row"];
export type StockMovement =
  Database["public"]["Tables"]["stock_movements"]["Row"];
export type Order = Database["public"]["Tables"]["orders"]["Row"];
export type OrderItem = Database["public"]["Tables"]["order_items"]["Row"];
export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Banner = Database["public"]["Tables"]["banners"]["Row"];
export type FinancialCategory =
  Database["public"]["Tables"]["financial_categories"]["Row"];
export type FinancialEntry =
  Database["public"]["Tables"]["financial_entries"]["Row"];

export type ProductWithRelations = Product & {
  category: Category | null;
  images: ProductImage[];
  variants: ProductVariant[];
};
