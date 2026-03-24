import { z } from "zod";

export const userHeadersSchema = z
  .object({
    "x-user-id": z.string().trim().min(1)
  })
  .passthrough();

