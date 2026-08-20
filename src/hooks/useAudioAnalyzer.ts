import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

export interface AudioData {
  level: number;
  bass: number;
  mid: number;
  treble: number;
}

const INITIAL_AUDIO: AudioData = {
  level: 0,
  bass: 0,
  mid: 0,
  treble: 0,
};

function averageRange(
  data: Uint8Array,
  start: number,
  end: number,
) {
  let sum = 0;

  const actualEnd = Math.min(
    end,
    data.length,
  );

  for (let i = start; i < actualEnd; i++) {
    sum += data[i];
  }

  if (actualEnd <= start) {
    return 0;
  }

  return (
    sum /
    (actualEnd - start) /
    255
  );
}

interface UseAudioAnalyzerOptions {
  onSilence?: () => void;
}

export function useAudioAnalyzer(
  options: UseAudioAnalyzerOptions = {},
) {
  const {
    onSilence,
  } = options;

  const [audioData, setAudioData] =
    useState<AudioData>(
      INITIAL_AUDIO,
    );

  const [isListening, setIsListening] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const streamRef =
    useRef<MediaStream | null>(null);

  const contextRef =
    useRef<AudioContext | null>(null);

  const analyserRef =
    useRef<AnalyserNode | null>(null);

  const animationRef =
    useRef<number | null>(null);

  /*
   * VAD state.
   */
  const hasDetectedSpeechRef =
    useRef(false);

  const silenceStartedRef =
    useRef<number | null>(null);

  /*
   * Tune these values later.
   */
  const speechThreshold = 0.035;

  const silenceDuration = 700;

  const start = useCallback(
    async () => {
      try {
        setError(null);

        if (
          !navigator.mediaDevices?.getUserMedia
        ) {
          throw new Error(
            "Microphone API tidak tersedia.",
          );
        }

        if (streamRef.current) {
          return;
        }

        const stream =
          await navigator.mediaDevices.getUserMedia(
            {
              audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
              },
            },
          );

        streamRef.current =
          stream;

        const AudioContextClass =
          window.AudioContext ||
          (
            window as typeof window & {
              webkitAudioContext?: typeof AudioContext;
            }
          ).webkitAudioContext;

        if (!AudioContextClass) {
          throw new Error(
            "Web Audio API tidak tersedia.",
          );
        }

        const audioContext =
          new AudioContextClass();

        const analyser =
          audioContext.createAnalyser();

        analyser.fftSize = 1024;

        analyser.smoothingTimeConstant =
          0.82;

        const source =
          audioContext.createMediaStreamSource(
            stream,
          );

        source.connect(analyser);

        contextRef.current =
          audioContext;

        analyserRef.current =
          analyser;

        /*
         * Reset VAD.
         */
        hasDetectedSpeechRef.current =
          false;

        silenceStartedRef.current =
          null;

        const frequencyData =
          new Uint8Array(
            analyser.frequencyBinCount,
          );

        const update = () => {
          if (
            !analyserRef.current
          ) {
            return;
          }

          analyser.getByteFrequencyData(
            frequencyData,
          );

          const binCount =
            frequencyData.length;

          const bass =
            averageRange(
              frequencyData,
              0,
              Math.floor(
                binCount * 0.12,
              ),
            );

          const mid =
            averageRange(
              frequencyData,
              Math.floor(
                binCount * 0.12,
              ),
              Math.floor(
                binCount * 0.45,
              ),
            );

          const treble =
            averageRange(
              frequencyData,
              Math.floor(
                binCount * 0.45,
              ),
              binCount,
            );

          let total = 0;

          for (
            let i = 0;
            i < binCount;
            i++
          ) {
            total +=
              frequencyData[i];
          }

          const level =
            binCount > 0
              ? total /
                binCount /
                255
              : 0;

          setAudioData({
            level,
            bass,
            mid,
            treble,
          });

          
            // VAD

          const now =
            performance.now();

          const speechDetected =
            level >
            speechThreshold;

          if (speechDetected) {
            /*
             * User is speaking.
             */
            hasDetectedSpeechRef.current =
              true;

            silenceStartedRef.current =
              null;
          } else if (
            hasDetectedSpeechRef.current
          ) {
            /*
             * User was speaking,
             * now there is silence.
             */
            if (
              silenceStartedRef.current ===
              null
            ) {
              silenceStartedRef.current =
                now;
            }

            const silenceTime =
              now -
              silenceStartedRef.current;

            if (
              silenceTime >=
              silenceDuration
            ) {
              /*
               * Tell App that the user
               * has finished speaking.
               */
              onSilence?.();

              /*
               * Prevent repeated callbacks.
               */
              hasDetectedSpeechRef.current =
                false;

              silenceStartedRef.current =
                null;
            }
          }

          animationRef.current =
            requestAnimationFrame(
              update,
            );
        };

        setIsListening(true);

        if (
          audioContext.state ===
          "suspended"
        ) {
          await audioContext.resume();
        }

        update();
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Gagal mengakses microphone.";

        setError(message);

        setIsListening(false);
      }
    },
    [onSilence],
  );

  const stop = useCallback(() => {
    if (
      animationRef.current !==
      null
    ) {
      cancelAnimationFrame(
        animationRef.current,
      );

      animationRef.current =
        null;
    }

    streamRef.current
      ?.getTracks()
      .forEach((track) => {
        track.stop();
      });

    streamRef.current =
      null;

    if (contextRef.current) {
      void contextRef.current.close();
    }

    contextRef.current =
      null;

    analyserRef.current =
      null;

    hasDetectedSpeechRef.current =
      false;

    silenceStartedRef.current =
      null;

    setAudioData(
      INITIAL_AUDIO,
    );

    setIsListening(false);
  }, []);

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  return {
    audioData,
    isListening,
    error,
    start,
    stop,
  };
}