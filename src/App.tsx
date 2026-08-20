import { useCallback, useEffect, useState } from "react";

import AssistantOrb from "./components/AssistantOrb";
import { useAssistantState } from "./hooks/useAssistantState";
import { useAudioAnalyzer } from "./hooks/useAudioAnalyzer";
import { useSpeechRecognition } from "./hooks/useSpeechRecognition";
import { useGlobalHotkey } from "./hooks/useGlobalHotkey";
import { useWindowBehavior } from "./hooks/useWindowBehavior";
import { useInteractionHotkey } from "./hooks/useInteractionHotkey";

import "./App.css";

function App() {
  const {
    state,
    setState,
  } = useAssistantState();

  const [
    isInteractive,
    setIsInteractive,
  ] = useState(false);

  useWindowBehavior(
    isInteractive,
  );

  /*
   * SPEECH RECOGNITION
   */

  const {
    transcript,
    interimTranscript,
    isRecognizing,
    error: speechError,
    start: startSpeech,
    stop: stopSpeech,
  } = useSpeechRecognition();

  /*
   * AUDIO ANALYZER + VAD
   */

  const {
    audioData,
    isListening,
    error,
    speechEnded,
    start,
    stop,
  } = useAudioAnalyzer();

  const handleSpeechFinished =
    useCallback(() => {
      stopSpeech();
      stop();

      setState("thinking");
    }, [
      stopSpeech,
      stop,
      setState,
    ]);

  useEffect(() => {
    if (!speechEnded) {
      return;
    }

    handleSpeechFinished();
  }, [
    speechEnded,
    handleSpeechFinished,
  ]);

  /*
   * START / STOP VOICE
   */

  const handleListen =
    useCallback(async () => {
      /*
       * Kalau sedang aktif,
       * Ctrl + Space = stop.
       */
      if (
        isListening ||
        isRecognizing
      ) {
        stop();
        stopSpeech();

        setState("idle");

        return;
      }

      setState("wake");

      await new Promise<void>(
        (resolve) => {
          window.setTimeout(
            resolve,
            350,
          );
        },
      );

      /*
       * Mulai microphone.
       */
      await start();

      /*
       * Mulai speech recognition.
       */
      const started =
        startSpeech();

      if (!started) {
        stop();
        setState("idle");

        return;
      }

      /*
       * Masuk ke LISTENING.
       */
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


    const handleInteractionPressed =
        useCallback(() => {
          setIsInteractive(true);
        }, []);

      const handleInteractionReleased =
        useCallback(() => {
          setIsInteractive(false);
        }, []);

      useInteractionHotkey({
        onPressed:
          handleInteractionPressed,

        onReleased:
          handleInteractionReleased,
     });

  /*
   * GLOBAL HOTKEY
   */

  useGlobalHotkey({
    onPressed: handleListen,
  });

  /*
   * FINAL TRANSCRIPT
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
   * ERROR
   */

  const displayError =
    error ?? speechError;

  /*
   * UI
   */

  return (
    <main className="app">
      <AssistantOrb
        state={state}
        audioData={audioData}
      />

      <div className="assistant-status">
        <span>CHANGLI</span>

        <small>
          {isListening ||
          isRecognizing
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
       * Nanti akan diganti global hotkey
       * dan wake word.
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
          {isListening ||
          isRecognizing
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