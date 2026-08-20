import {
  useEffect,
} from "react";

import {
  register,
  unregister,
} from "@tauri-apps/plugin-global-shortcut";

interface UseInteractionHotkeyOptions {
  onPressed: () => void;
  onReleased: () => void;
}

export function useInteractionHotkey({
  onPressed,
  onReleased,
}: UseInteractionHotkeyOptions) {
  useEffect(() => {
    let mounted = true;

    const setup = async () => {
      try {
        await register(
          "Alt+Q",
          (event) => {
            if (!mounted) {
              return;
            }

            if (
              event.state === "Pressed"
            ) {
              onPressed();
            }

            if (
              event.state === "Released"
            ) {
              onReleased();
            }
          },
        );

        console.log(
          "[InteractionHotkey] Alt+F1 registered",
        );
      } catch (error) {
        console.error(
          "[InteractionHotkey] failed:",
          error,
        );
      }
    };

    void setup();

    return () => {
      mounted = false;

      void unregister(
        "Alt+Q",
      );
    };
  }, [
    onPressed,
    onReleased,
  ]);
}