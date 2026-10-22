export type FieldErrors = Record<string, string[]>;

export type FormActionState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: FieldErrors;
};

export const IDLE_FORM_STATE: FormActionState = { status: "idle" };

export type EnsureTagResult =
  | { status: "success"; tag: { id: string; name: string } }
  | { status: "error"; message: string };
