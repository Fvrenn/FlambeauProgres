"use client";

/* eslint-disable react/no-unknown-property -- React Three Fiber props (position, intensity, ...) unknown to eslint-plugin-react */

import { Canvas, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useLayoutEffect, useMemo } from "react";

import ChemiseGLB, { type ChemiseGLBProps } from "./ChemiseGLB";

const CAMERA_CONFIG = {
  fov: 20,
  distance: { mobile: 3.5, desktop: 5 },
};

const LIGHTING_CONFIG = {
  ambient: { intensity: 0.8, color: "#ffffff" },
  directional: {
    position: [10, 10, 7] as [number, number, number],
    intensity: 2.0,
  },
  spot: {
    position: [-2, 6, 2] as [number, number, number],
    intensity: 80,
    angle: 0.6,
  },
  point: {
    position: [4, -1.5, 1] as [number, number, number],
    intensity: 10,
    distance: 10,
  },
};

function CameraRig({ distance }: { distance: number }) {
  const { camera } = useThree();

  useLayoutEffect(() => {
    camera.position.set(0, 0, distance);
    camera.updateProjectionMatrix();
  }, [camera, distance]);

  return null;
}

function SignalerChargement({ onCharge }: { onCharge: () => void }) {
  useEffect(onCharge, [onCharge]);

  return null;
}

function detectLowEndDevice() {
  if (typeof navigator === "undefined") return false;
  const isMobile = /Mobi|Android/i.test(navigator.userAgent);
  const cores = navigator.hardwareConcurrency ?? 8;

  return isMobile && cores <= 4;
}

export const ChemiseModel = ({
  onCharge,
  ...props
}: ChemiseGLBProps & { onCharge: () => void }) => {
  const { ambient, directional, spot, point } = LIGHTING_CONFIG;
  const isLowEnd = useMemo(() => detectLowEndDevice(), []);
  const distance = props.isMobile
    ? CAMERA_CONFIG.distance.mobile
    : CAMERA_CONFIG.distance.desktop;

  return (
    <div className="w-full h-full">
      <Canvas
        camera={{ position: [0, 0, distance], fov: CAMERA_CONFIG.fov }}
        dpr={isLowEnd ? [1, 1.5] : [1, 2]}
        gl={{ antialias: !isLowEnd, powerPreference: "high-performance" }}
        shadows={false}
      >
        {props.niveauACelebrer === null && <CameraRig distance={distance} />}
        <ambientLight color={ambient.color} intensity={ambient.intensity} />
        <directionalLight
          color="#ffffff"
          intensity={directional.intensity}
          position={directional.position}
        />
        <spotLight
          angle={spot.angle}
          color="#ffffff"
          intensity={spot.intensity}
          penumbra={0}
          position={spot.position}
        />
        <pointLight
          color="#ffffff"
          decay={2}
          distance={point.distance}
          intensity={point.intensity}
          position={point.position}
        />

        <Suspense fallback={null}>
          <SignalerChargement onCharge={onCharge} />
          <ChemiseGLB {...props} />
        </Suspense>
      </Canvas>
    </div>
  );
};
