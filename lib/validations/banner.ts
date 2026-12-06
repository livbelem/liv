import { z } from "zod";
import { BANNER_PLACEMENTS, PLACEMENT_INFO } from "@/lib/banner-placements";

export const bannerSchema = z
  .object({
    placement: z.enum(BANNER_PLACEMENTS),
    title: z.string().trim().min(2, "Informe um título").max(120, "Título muito longo"),
    imageUrl: z.string().optional(),
    mobileImageUrl: z.string().optional().nullable(),
    linkUrl: z.string().trim().optional(),
    categoryId: z.string().uuid().optional().nullable(),
    active: z.boolean(),
  })
  .refine((d) => !PLACEMENT_INFO[d.placement].needsImage || Boolean(d.imageUrl), {
    message: "Envie a imagem do banner",
    path: ["imageUrl"],
  })
  .refine((d) => !PLACEMENT_INFO[d.placement].needsCategory || Boolean(d.categoryId), {
    message: "Escolha a categoria",
    path: ["categoryId"],
  })
  .refine(
    (d) =>
      !d.linkUrl ||
      d.linkUrl.startsWith("/") ||
      /^https?:\/\//i.test(d.linkUrl),
    { message: "O link deve começar com / (página da loja) ou https://", path: ["linkUrl"] }
  );

export type BannerInput = z.infer<typeof bannerSchema>;
