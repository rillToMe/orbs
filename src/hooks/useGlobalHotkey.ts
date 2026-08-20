import {
  useEffect,
} from "react";

import {
  register,
  unregister,
} from "@tauri-apps/plugin-global-shortcut";

interface UseGlobalHotkeyOptions {
  onPressed: () => void;
}

export function useGlobalHotkey({
  onPressed,
}: UseGlobalHotkeyOptions) {
  useEffect(() => {
    let mounted = true;

    const setup = async () => {
      try {
        await register(
          "CommandOrControl+Space",
          (event) => {
            if (
              !mounted ||
              event.state !== "Pressed"
            ) {
              return;
            }

            onPressed();
          },
        );

        console.log(
          "[Hotkey] Ctrl+Space registered",
        );
      } catch (error) {
        console.error(
          "[Hotkey] Failed to register:",
          error,
        );
      }
    };

    void setup();

    return () => {
      mounted = false;

      void unregister(
        "CommandOrControl+Space",
      );
    };
  }, [onPressed]);
}