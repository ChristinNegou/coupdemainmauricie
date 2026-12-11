import { z } from "zod";

import { fullName, phone } from "@/lib/validation/auth";

export const profileSchema = z.object({ fullName, phone });
export type ProfileInput = z.input<typeof profileSchema>;
