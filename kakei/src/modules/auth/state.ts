import type { FormActionState } from "@/lib/action-state";

/**
 * Auth form state. `resendEmail` is only set after a signup that needs email
 * confirmation, so the form can offer a resend button for that address.
 */
export type AuthFormState = FormActionState & {
  resendEmail?: string;
};
