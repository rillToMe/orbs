import { useCallback, useEffect } from "react";

import AssistantOrb from "./components/AssistantOrb";
import { useAssistantState } from "./hooks/useAssistantState";
import { useAudioAnalyzer } from "./hooks/useAudioAnalyzer";
import { useSpeechRecognition } from "./hooks/useSpeechRecognition";
import { useGlobalHotkey } from "./hooks/useGlobalHotkey";

import "./App.css";

function App() {
  const {
    state,
    setState,
  } = useAssistantState();

  const {
    transcript,
    interimTranscript,
    isRecognizing,
    error: speechError,
    start: startSpeech,
    stop: stopSpeech,
  } = useSpeechRecognition();

  const handleSpeechFinished =
    useCallback(() => {
      stopSpeech();

      setState("thinking");
    }, [
      stopSpeech,
      setState,
    ]);

  const {
    audioData,
    isListening,
    error,
    start,
    stop,
  } = useAudioAnalyzer({
    onSilence:
      handleSpeechFinished,
  });

  const handleListen = useCallback (async () => {
    if (
      isListening ||
      isRecognizing
    ) {
      stop();
      stopSpeech();

      setState("idle");

      return;
    }

    await start();

    const started =
      startSpeech();

    if (!started) {
      stop();
      return;
    }

    setState("listening");
  }, [
    isListening,
    isRecognizing,
    start,
    stop,
    startSpeech,
    stopSpeech,
    setState,
  ]);

  useGlobalHotkey({
    onPressed: handleListen,
  });

  /*
   * When speech recognition finishes,
   * move the assistant into thinking state.
   */
  useEffect(() => {
    if (
      transcript &&
      !isRecognizing
    ) {
      stop();

      setState("thinking");
    }
  }, [
    transcript,
    isRecognizing,
    stop,
    setState,
  ]);

  /*
   * Display speech recognition errors.
   */
  const displayError =
    error ?? speechError;

  return (
    <main className="app">
      <AssistantOrb
        state={state}
        audioData={audioData}
      />

      <div className="assistant-status">
        <span>CHANGLI</span>

        <small>
          {isListening || isRecognizing
            ? "LISTENING"
            : state.toUpperCase()}
        </small>

        {displayError && (
          <small className="audio-error">
            {displayError}
          </small>
        )}
      </div>

      {/*
       * Temporary development controls.
       * Nanti akan diganti global hotkey /
       * wake word.
       */}
      <div className="state-controls">
        <button
          onClick={() =>
            setState("idle")
          }
        >
          Idle
        </button>

        <button
          onClick={() =>
            setState("wake")
          }
        >
          Wake
        </button>

        <button
          onClick={handleListen}
        >
          {isListening || isRecognizing
            ? "Stop Mic"
            : "🎙 Listen"}
        </button>

        <button
          onClick={() =>
            setState("thinking")
          }
        >
          Think
        </button>

        <button
          onClick={() =>
            setState("speaking")
          }
        >
          Speak
        </button>
      </div>

      {/*
       * Temporary transcript display.
       */}
      <div className="voice-transcript">
        {interimTranscript && (
          <span className="interim">
            {interimTranscript}
          </span>
        )}

        {!interimTranscript &&
          transcript && (
            <span>
              {transcript}
            </span>
          )}
      </div>
    </main>
  );
}

export default App;