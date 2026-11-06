/** Shared shapes for online tournament registration (entry fee + payment details). */
export const PAY_METHODS = ["JazzCash", "Easypaisa", "Bank account", "SadaPay", "NayaPay", "Raast", "Cash", "Other"] as const;
export type PayMethod = (typeof PAY_METHODS)[number];

export interface PaymentMethod {
  method: PayMethod;
  /** Account title (name on the account) */
  title: string;
  /** Mobile number, account number or IBAN */
  account: string;
  /** Bank name, for bank accounts */
  bank?: string;
}

export interface RegistrationSettings {
  open: boolean;
  entryFee: number | null;
  deadline: string; // yyyy-mm-dd or ""
  methods: PaymentMethod[];
  paymentLink: string;
  prizeInfo: string;
  note: string;
  contactPhone: string;
}

export const PAYMENT_LABEL: Record<string, string> = { NONE: "Not paid yet", CLAIMED: "Paid (check it)", PAID: "Payment confirmed", WAIVED: "Fee waived" };

export const rupees = (n: number) => `Rs ${n.toLocaleString("en-PK")}`;

/** Is registration accepting teams right now? */
export function registrationState(t: { registrationOpen: boolean; registrationDeadline: Date | null; targetTeams: number | null }, taken: number): { open: boolean; reason: string | null } {
  if (!t.registrationOpen) return { open: false, reason: "Registration is closed." };
  if (t.registrationDeadline && Date.now() > t.registrationDeadline.getTime() + 864e5 - 1) return { open: false, reason: "The registration deadline has passed." };
  if (t.targetTeams && taken >= t.targetTeams) return { open: false, reason: "All team spots are taken." };
  return { open: true, reason: null };
}
