import type { LaptopModel } from "../../../shared/api/types";

type ModelSpecs = Pick<
  LaptopModel,
  "processorOrChip" | "ramGb" | "unifiedMemoryGb" | "storageGb" | "storageType"
>;

/** Short line with the specs that tell apart models that share a name, e.g. "Ryzen 7 · 16 GB RAM · 512 GB SSD". */
export function formatModelSpecs(model: ModelSpecs): string {
  const memory =
    model.ramGb !== null
      ? `${model.ramGb} GB RAM`
      : model.unifiedMemoryGb !== null
        ? `${model.unifiedMemoryGb} GB unificada`
        : null;
  return [model.processorOrChip, memory, `${model.storageGb} GB ${model.storageType}`]
    .filter((part): part is string => Boolean(part))
    .join(" · ");
}
