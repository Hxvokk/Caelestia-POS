export type SpecValues = {
  cpuCores: string;
  cpuThreads: string;
  unifiedMemoryGb: string;
  ramGb: string;
  gpu: string;
  gpuType: string;
  gpuVramGb: string;
};

// Fields the schema allows to be empty but the form requires: CPU cores, memory and the GPU. CPU threads stay optional
// because some makers (Apple) do not publish them; the database and the API already accept an empty value.
export function missingSpecErrors(values: SpecValues, isApple: boolean): Record<string, string> {
  const result: Record<string, string> = {};
  if (!values.cpuCores.trim()) result.cpuCores = "Indica los núcleos de CPU.";
  if (isApple) {
    if (!values.unifiedMemoryGb.trim()) result.unifiedMemoryGb = "Indica la memoria unificada.";
  } else if (!values.ramGb.trim()) {
    result.ramGb = "Indica la RAM.";
  }
  if (!values.gpu.trim()) result.gpu = "Indica la GPU.";
  if (requiresVram(values) && !values.gpuVramGb.trim()) result.gpuVramGb = "Indica la VRAM de la GPU.";
  return result;
}

// An integrated GPU shares system memory, so only dedicated and hybrid GPUs need their own VRAM.
export function requiresVram(values: Pick<SpecValues, "gpuType">): boolean {
  return values.gpuType === "dedicada" || values.gpuType === "híbrida";
}
