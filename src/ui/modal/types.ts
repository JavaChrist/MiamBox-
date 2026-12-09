export type ModalVariant = "info" | "success" | "error" | "confirm" | "destructive" | "prompt" | "choose";

export interface ModalChoice {
  value: string;
  label: string;
  hint?: string;
}

export interface ModalContent {
  title: string;
  body: string;
  confirmLabel?: string;
  cancelLabel?: string;
  label?: string;
  defaultValue?: string;
  placeholder?: string;
  options?: ModalChoice[];
}

export type ModalResult = { kind: "ok" } | { kind: "cancel" } | { kind: "text"; value: string } | { kind: "choice"; value: string };

export interface ModalRequest {
  id: number;
  variant: ModalVariant;
  content: ModalContent;
  needsChoice: boolean;
  resolve: (result: ModalResult) => void;
}

export interface ModalApi {
  info: (content: ModalContent) => Promise<void>;
  success: (content: ModalContent) => Promise<void>;
  error: (error: unknown) => Promise<void>;
  confirm: (content: ModalContent) => Promise<boolean>;
  destructive: (content: ModalContent) => Promise<boolean>;
  prompt: (content: ModalContent) => Promise<string | null>;
  choose: (content: ModalContent) => Promise<string | null>;
}
