import { Canvas, useFrame } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import { useRef } from "react";
import * as THREE from "three";
import type { AssistantState } from "../types/assistant";
import type { AudioData } from "../hooks/useAudioAnalyzer";

interface AssistantOrbProps {
  state: AssistantState;
  audioData: AudioData;
}

interface OrbConfig {
  amplitude: number;
  distortion: number;
  rotationSpeed: number;
  breathing: number;
  brightness: number;
  particleSpeed: number;
  ringSpeed: number;
  color: THREE.Color;
}

const vertexShader = `
uniform float uTime;
uniform float uAmplitude;
uniform float uDistortion;

varying vec3 vNormal;
varying vec3 vPosition;

void main() {
    vNormal = normalize(normalMatrix * normal);

    vec3 pos = position;

    float wave1 = sin(
        pos.y * 4.0 +
        uTime * 1.5
    );

    float wave2 = sin(
        pos.x * 5.0 +
        uTime * 1.2
    );

    float wave3 = sin(
        pos.z * 4.0 +
        uTime * 1.7
    );

    float wave =
        (wave1 + wave2 + wave3) / 3.0;

    float distortion =
        wave *
        uDistortion *
        (1.0 + uAmplitude * 1.5);

    pos += normal * distortion;

    vPosition = pos;

    gl_Position =
        projectionMatrix *
        modelViewMatrix *
        vec4(pos, 1.0);
}
`;

const fragmentShader = `
uniform float uTime;
uniform float uAmplitude;
uniform float uBrightness;
uniform vec3 uColor;

varying vec3 vNormal;
varying vec3 vPosition;

void main() {

    vec3 viewDirection =
        normalize(cameraPosition - vPosition);

    float facing =
        max(
            dot(viewDirection, vNormal),
            0.0
        );

    /*
     * Fresnel:
     * edge lebih terlihat,
     * bagian tengah lebih transparan.
     */
    float fresnel =
        pow(
            1.0 - facing,
            2.6
        );

    /*
     * Subtle internal movement.
     */
    float waveA =
        sin(
            vPosition.x * 7.0 +
            uTime * 1.2
        );

    float waveB =
        sin(
            vPosition.y * 8.0 -
            uTime * 0.9
        );

    float waveC =
        sin(
            vPosition.z * 6.0 +
            uTime * 1.4
        );

    float energy =
        (
            waveA +
            waveB +
            waveC
        ) / 3.0;

    energy =
        energy * 0.5 + 0.5;

    /*
     * Warna dasar.
     */
    vec3 innerColor =
        uColor * 0.55;

    vec3 edgeColor =
        mix(
            uColor,
            vec3(0.92, 0.97, 1.0),
            0.82
        );

    vec3 color =
        mix(
            innerColor,
            edgeColor,
            fresnel
        );

    /*
     * Energy hanya sedikit mempengaruhi
     * brightness, bukan bikin flashing.
     */
    color *=
        uBrightness *
        (
            0.88 +
            energy * 0.12
        );

    color +=
        uColor *
        uAmplitude *
        0.12;

    /*
     * Transparansi.
     *
     * Tengah tipis.
     * Edge lebih terlihat.
     */
    float alpha =
        0.10 +
        fresnel * 0.62 +
        energy * 0.04;

    /*
     * Sedikit respons terhadap suara.
     */
    alpha +=
        uAmplitude * 0.08;

    gl_FragColor =
        vec4(
            color,
            clamp(alpha, 0.0, 0.78)
        );
}
`;

function getOrbConfig(
  state: AssistantState
): OrbConfig {
  switch (state) {
    case "wake":
      return {
        amplitude: 0.75,
        distortion: 0.055,
        rotationSpeed: 0.22,
        breathing: 0.055,
        brightness: 1.15,
        particleSpeed: 0.55,
        ringSpeed: 0.55,
        color: new THREE.Color("#82b8ff"),
      };

    case "listening":
        return {
            amplitude: 0.45,
            distortion: 0.030,
            rotationSpeed: 0.10,
            breathing: 0.035,
            brightness: 1.0,
            particleSpeed: 0.42,
            ringSpeed: 0.22,
            color: new THREE.Color("#8fc7ff"),
        };

    case "thinking":
      return {
        amplitude: 0.30,
        distortion: 0.035,
        rotationSpeed: 0.42,
        breathing: 0.025,
        brightness: 0.92,
        particleSpeed: 0.7,
        ringSpeed: 0.75,
        color: new THREE.Color("#a6bfff"),
      };

    case "speaking":
        return {
            amplitude: 0.65,
            distortion: 0.040,
            rotationSpeed: 0.14,
            breathing: 0.045,
            brightness: 1.1,
            particleSpeed: 0.65,
            ringSpeed: 0.35,
            color: new THREE.Color("#9ed8ff"),
        };

    case "idle":
    default:
      return {
        amplitude: 0.10,
        distortion: 0.018,
        rotationSpeed: 0.06,
        breathing: 0.018,
        brightness: 0.82,
        particleSpeed: 0.15,
        ringSpeed: 0.10,
        color: new THREE.Color("#82a9d8"),
      };
  }
}

function Core({
  state,
  audioData,
}: {
  state: AssistantState;
  audioData: AudioData;
}) {
  const materialRef =
    useRef<THREE.ShaderMaterial>(null);

  const meshRef =
    useRef<THREE.Mesh>(null);

  const currentAmplitude =
    useRef(0);

  const currentDistortion =
    useRef(0);

  const currentBrightness =
    useRef(0);

  useFrame((frame) => {
    const material =
      materialRef.current;

    const mesh =
      meshRef.current;

    if (!material || !mesh) {
      return;
    }

    const time =
      frame.clock.elapsedTime;

    const config =
      getOrbConfig(state);

    /*
     * Smooth interpolation.
     */
    currentAmplitude.current =
      THREE.MathUtils.lerp(
        currentAmplitude.current,
        config.amplitude,
        0.045
      );

    currentDistortion.current =
      THREE.MathUtils.lerp(
        currentDistortion.current,
        config.distortion,
        0.045
      );

    currentBrightness.current =
      THREE.MathUtils.lerp(
        currentBrightness.current,
        config.brightness,
        0.045
      );

    /*
     * Simulasi suara.
     */
    const audioLevel =
        state === "listening" ||
        state === "speaking"
            ? audioData.level
            : 0;

        const bass =
        state === "listening" ||
        state === "speaking"
            ? audioData.bass
            : 0;

        const mid =
        state === "listening" ||
        state === "speaking"
            ? audioData.mid
            : 0;

        const treble =
        state === "listening" ||
        state === "speaking"
            ? audioData.treble
            : 0;

    const amplitude =
      THREE.MathUtils.lerp(
        currentAmplitude.current,
        audioLevel,
        state === "speaking" ||
        state === "listening"
          ? 0.65
          : 0.0
      );

    material.uniforms.uTime.value =
        time;

        material.uniforms.uAmplitude.value =
        amplitude;

        const distortion =
        currentDistortion.current +
        bass * 0.025;

        material.uniforms.uDistortion.value =
        distortion;

        material.uniforms.uBrightness.value =
        currentBrightness.current;

        material.uniforms.uColor.value.lerp(
        config.color,
        0.05
        );

        /*
        * Breathing
        */
        const breath =
        Math.sin(
            time *
            (state === "thinking"
                ? 1.8
                : 1.25)
        ) *
        config.breathing;

        const wakePulse =
            state === "wake"
                ? Math.max(
                    0,
                    Math.sin(
                    time * 8
                    )
                ) * 0.08
                : 0;

        /*
        * Audio-driven scale.
        */
        const audioScale =
        audioLevel * 0.12 +
        bass * 0.05 +
        mid * 0.03;

        mesh.scale.setScalar(
            1 +
            breath +
            audioScale +
            wakePulse
        );

        /*
        * Rotation
        */
        mesh.rotation.y +=
        (
            config.rotationSpeed +
            treble * 0.08
        ) * 0.01;

        mesh.rotation.x =
        Math.sin(
            time * 0.3
        ) * 0.06;
  });

  return (
    <mesh ref={meshRef}>
      <sphereGeometry
        args={[1.05, 128, 128]}
      />

      <shaderMaterial
        ref={materialRef}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        uniforms={{
          uTime: {
            value: 0,
          },

          uAmplitude: {
            value: 0,
          },

          uDistortion: {
            value: 0.02,
          },

          uBrightness: {
            value: 0.8,
          },

          uColor: {
            value:
              new THREE.Color("#82a9d8"),
          },
        }}
      />
    </mesh>
  );
}

function EnergyRing({
  state,
}: {
  state: AssistantState;
}) {
  const ringRef =
    useRef<THREE.Mesh>(null);

  const opacityRef =
    useRef(0.35);

  useFrame((frame) => {
    if (!ringRef.current) {
      return;
    }

    const time =
      frame.clock.elapsedTime;

    const config =
      getOrbConfig(state);

    const targetOpacity =
      state === "idle"
        ? 0.18
        : state === "wake"
          ? 0.65
          : state === "thinking"
            ? 0.48
            : 0.38;

    opacityRef.current =
      THREE.MathUtils.lerp(
        opacityRef.current,
        targetOpacity,
        0.06
      );

    const material =
      ringRef.current
        .material as THREE.MeshBasicMaterial;

    material.opacity =
      opacityRef.current;

    /*
     * Continuous rotation.
     */
    ringRef.current.rotation.z +=
      config.ringSpeed * 0.01;

    /*
     * Gentle tilt.
     */
    ringRef.current.rotation.x =
      Math.PI / 2 +
      Math.sin(time * 0.4) *
        0.12;

    /*
     * State-specific pulse.
     */
    if (state === "wake") {
      /*
       * WAKE:
       * stronger and faster pulse.
       */
      const pulse =
        1 +
        Math.sin(time * 8) *
          0.08;

      ringRef.current.scale.setScalar(
        pulse
      );
    } else if (
      state === "listening" ||
      state === "speaking"
    ) {
      /*
       * LISTENING / SPEAKING:
       * subtle pulse.
       */
      const pulse =
        1 +
        Math.sin(time * 4) *
          0.025;

      ringRef.current.scale.setScalar(
        pulse
      );
    } else {
      /*
       * IDLE / THINKING:
       * no scale pulse.
       */
      ringRef.current.scale.setScalar(
        1
      );
    }
  });

  return (
    <mesh
      ref={ringRef}
      rotation={[
        Math.PI / 2,
        0,
        0,
      ]}
    >
      <torusGeometry
        args={[
          1.48,
          0.006,
          16,
          128,
        ]}
      />

      <meshBasicMaterial
        color="#a8ceff"
        transparent
        opacity={0.35}
        blending={
          THREE.AdditiveBlending
        }
      />
    </mesh>
  );
}

function InnerNucleus({
  state,
}: {
  state: AssistantState;
}) {
  const meshRef =
    useRef<THREE.Mesh>(null);

  useFrame((frame) => {
    if (!meshRef.current) {
      return;
    }

    const time =
      frame.clock.elapsedTime;

    const pulse =
      1 +
      Math.sin(time * 2.0) * 0.025;

    meshRef.current.scale.setScalar(
      pulse
    );

    meshRef.current.rotation.y =
      time * 0.25;
  });

  return (
    <mesh ref={meshRef}>
      <sphereGeometry
        args={[0.30, 64, 64]}
      />

      <meshBasicMaterial
        color={
          state === "idle"
            ? "#b9d8ff"
            : "#d8ecff"
        }
        transparent
        opacity={
          state === "idle"
            ? 0.38
            : 0.55
        }
      />
    </mesh>
  );
}

function OrbScene({
  state,
  audioData,
}: {
  state: AssistantState;
  audioData: AudioData;
}) {
  const config =
    getOrbConfig(state);

  return (
    <>
      <ambientLight
        intensity={0.2}
      />

      <pointLight
        position={[2, 2, 3]}
        intensity={4}
      />

      <Core
        state={state}
        audioData={audioData}
      />

      <InnerNucleus state={state} />
      <EnergyRing state={state} />

      <Sparkles
        count={
            state === "wake"
            ? 300
            : 150
        }
        scale={
            state === "wake"
            ? 4.8
            : 4.2
        }
        size={
            state === "thinking"
            ? 0.9
            : state === "wake"
                ? 1.15
                : 1.0
        }
        speed={
            state === "wake"
            ? 1.2
            : config.particleSpeed
        }
        opacity={
            state === "idle"
            ? 0.22
            : state === "wake"
                ? 0.55
                : 0.32
        }
        />
    </>
  );
}

export default function AssistantOrb({
  state,
  audioData,
}: AssistantOrbProps) {
  return (
    <div className="assistant-orb">
      <Canvas
        camera={{
          position: [0, 0, 4],
          fov: 45,
        }}
        dpr={[1, 2]}
        gl={{
          antialias: true,
          alpha: true,
        }}
      >
        <OrbScene
            state={state}
            audioData={audioData}
        />
      </Canvas>
    </div>
  );
}