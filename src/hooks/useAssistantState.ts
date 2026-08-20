import { useState } from "react";
import type { AssistantState } from "../types/assistant";

export function useAssistantState() {
  const [state, setState] =
    useState<AssistantState>("idle");

  return {
    state,
    setState,
  };
}