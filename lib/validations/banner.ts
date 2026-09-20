import { z } from "zod";

export const bannerSchema = z.object({
  title: z.string().min(2, "Informe um título"),
  imageUrl: z.string().min(1, "Envie uma imagem"),
  linkUrl: z.string().optional(),
  categoryId: z.string().uuid().optional().nullable(),
  active: z.boolean(),
});

export type BannerInput = z.infer<typeof bannerSchema>;
