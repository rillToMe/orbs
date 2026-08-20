import { useEffect } from "react";

import {
  getCurrentWindow,
} from "@tauri-apps/api/window";

export function useWindowBehavior(
  interactive: boolean,
) {
  useEffect(() => {
    const apply =
      async () => {
        const window =
          getCurrentWindow();

        try {
          await window.setIgnoreCursorEvents(
            !interactive,
          );

          console.log(
            "[WindowBehavior]",
            interactive
              ? "INTERACTIVE"
              : "THROUGH",
          );
        } catch (error) {
          console.error(
            "[WindowBehavior] failed:",
            error,
          );
        }
      };

    void apply();
  }, [interactive]);
}