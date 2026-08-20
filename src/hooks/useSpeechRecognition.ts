import { useCallback, useEffect, useRef, useState } from "react";

interface SpeechRecognitionResultEvent {
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent {
  error: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;

  onresult:
    | ((event: SpeechRecognitionResultEvent) => void)
    | null;

  onerror:
    | ((event: SpeechRecognitionErrorEvent) => void)
    | null;

  onend:
    | (() => void)
    | null;

  start(): void;
  stop(): void;
  abort(): void;
}

interface SpeechRecognitionConstructor {
  new (): SpeechRecognitionInstance;
}

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

export function useSpeechRecognition() {
  const recognitionRef =
    useRef<SpeechRecognitionInstance | null>(null);

  const [transcript, setTranscript] =
    useState("");

  const [interimTranscript, setInterimTranscript] =
    useState("");

  const [isRecognizing, setIsRecognizing] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const start = useCallback(() => {
    setError(null);

    const Recognition =
      window.SpeechRecognition ??
      window.webkitSpeechRecognition;

    if (!Recognition) {
      setError(
        "Speech Recognition tidak tersedia di WebView ini."
      );

      return false;
    }

    /*
     * Stop instance lama.
     */
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore
      }
    }

    const recognition =
      new Recognition();

    recognition.continuous = false;

    recognition.interimResults = true;

    recognition.lang = "id-ID";

    recognition.onresult = (event) => {
      let finalText = "";
      let interimText = "";

      for (
        let i = 0;
        i < event.results.length;
        i++
      ) {
        const result =
          event.results[i];

        const text =
          result[0]?.transcript ?? "";

        if (result.isFinal) {
          finalText += text;
        } else {
          interimText += text;
        }
      }

      if (finalText) {
        setTranscript(
          finalText.trim()
        );
      }

      setInterimTranscript(
        interimText.trim()
      );
    };

    recognition.onerror = (event) => {
      setError(
        `Speech recognition error: ${event.error}`
      );

      setIsRecognizing(false);
    };

    recognition.onend = () => {
      setIsRecognizing(false);
    };

    recognitionRef.current =
      recognition;

    try {
      recognition.start();

      setIsRecognizing(true);

      return true;
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Gagal memulai speech recognition."
      );

      setIsRecognizing(false);

      return false;
    }
  }, []);

  const stop = useCallback(() => {
    if (!recognitionRef.current) {
      return;
    }

    try {
      recognitionRef.current.stop();
    } catch {
      // Ignore
    }

    setIsRecognizing(false);
  }, []);

  const clear = useCallback(() => {
    setTranscript("");
    setInterimTranscript("");
    setError(null);
  }, []);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore
      }
    };
  }, []);

  return {
    transcript,
    interimTranscript,
    isRecognizing,
    error,
    start,
    stop,
    clear,
  };
}