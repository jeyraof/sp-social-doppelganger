import { z } from "zod";

const ProviderTypeSchema = z.enum(["public_proxy", "official_api"]);

const SourceAccountSchema = z.object({
  platform: z.enum(["x", "truthsocial", "bluesky"]),
  handle: z.string().min(1),
  enabled: z.boolean().default(true),
  providers: z.array(ProviderTypeSchema).min(1),
});

const TargetAccountSchema = z.object({
  spAccountId: z.string().min(1),
  credentialRef: z.string().min(1),
});

const AccountMappingSchema = z.object({
  source: SourceAccountSchema,
  target: TargetAccountSchema,
});

export const AccountsConfigSchema = z
  .object({
    mappings: z.array(AccountMappingSchema).min(1),
  })
  .superRefine((cfg, ctx) => {
    const sourceSet = new Set<string>();
    const targetSet = new Set<string>();

    cfg.mappings.forEach((mapping, idx) => {
      const sourceKey = `${mapping.source.platform}:${mapping.source.handle}`;
      if (sourceSet.has(sourceKey)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["mappings", idx, "source"],
          message: `Duplicate source account: ${sourceKey}`,
        });
      }
      sourceSet.add(sourceKey);

      const targetKey = mapping.target.spAccountId;
      if (targetSet.has(targetKey)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["mappings", idx, "target", "spAccountId"],
          message: `Duplicate target account: ${targetKey}`,
        });
      }
      targetSet.add(targetKey);
    });
  });

export type AccountsConfigInput = z.input<typeof AccountsConfigSchema>;
