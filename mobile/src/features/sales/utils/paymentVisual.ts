import type { SalePaymentMethod } from "../../../shared/api/salesApi";
import type { ColorTokens } from "../../../shared/config/ThemeProvider";

export type PaymentTone = "success" | "primary" | "indigo";

/** Cash is green, debit blue and credit indigo, so a sale's method is recognizable at a glance. */
export function paymentTone(method: SalePaymentMethod): PaymentTone {
  if (method === "efectivo") return "success";
  return method === "debito" ? "primary" : "indigo";
}

export function paymentIcon(method: SalePaymentMethod): "cash-outline" | "card-outline" {
  return method === "efectivo" ? "cash-outline" : "card-outline";
}

export function paymentColors(
  method: SalePaymentMethod,
  colors: Pick<ColorTokens, "success" | "successBackground" | "primary" | "blueBackground" | "indigo" | "indigoBackground">,
): { color: string; background: string } {
  switch (paymentTone(method)) {
    case "success":
      return { color: colors.success, background: colors.successBackground };
    case "primary":
      return { color: colors.primary, background: colors.blueBackground };
    default:
      return { color: colors.indigo, background: colors.indigoBackground };
  }
}
