import { z } from "zod";

const name = z.string().trim().min(2, "Informe o nome (mínimo 2 letras)").max(80);
const email = z.string().trim().toLowerCase().email("Informe um e-mail válido");
const password = z.string().min(8, "A senha precisa ter pelo menos 8 caracteres").max(72);

export const createUserSchema = z.object({ name, email, password });

export const updateUserSchema = z.object({
  name,
  email,
  // vazio = manter a senha atual
  password: z.union([z.literal(""), password]).optional(),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
