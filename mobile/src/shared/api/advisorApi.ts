import { apiClient } from "./client";

export type LaptopRecommendationRequest = {
  budget: number;
  needs: string;
  software: string | null;
  resolution?: string | null;
  minimumRamGb: number | null;
  minimumStorageGb: number | null;
  requiredGpu: string | null;
};

export type RecommendedLaptop = {
  modelId: number;
  brandName: string;
  modelName: string;
  price: number;
  processorOrChip: string;
  ramGb: number | null;
  unifiedMemoryGb: number | null;
  storageGb: number;
  gpu: string | null;
  matchSummary: string;
  limitations: string[];
};

export type LaptopRecommendationResponse = {
  status: "recomendado" | "sin_candidatos";
  message: string;
  usedAi: boolean;
  recommendations: RecommendedLaptop[];
};

export async function getLaptopRecommendations(
  request: LaptopRecommendationRequest,
): Promise<LaptopRecommendationResponse> {
  const response = await apiClient.post<LaptopRecommendationResponse>(
    "/api/advisor/recommendations",
    request,
  );
  return response.data;
}

export type LaptopComparisonRequest = {
  modelIds: number[];
  question: string;
  needs: string | null;
};

export type LaptopComparisonResponse = {
  answer: string;
  usedAi: boolean;
  models: { modelId: number; brandName: string; modelName: string }[];
};

export async function compareLaptops(
  request: LaptopComparisonRequest,
): Promise<LaptopComparisonResponse> {
  const response = await apiClient.post<LaptopComparisonResponse>(
    "/api/advisor/compare",
    request,
  );
  return response.data;
}

export async function getAdvisorTurn(message: string, needs: string | null, hasBudget: boolean) {
  const response = await apiClient.post<{ answer: string; needs: string | null } | null>(
    "/api/advisor/turn", { message, needs, hasBudget },
  );
  return response.status === 204 ? null : response.data;
}
