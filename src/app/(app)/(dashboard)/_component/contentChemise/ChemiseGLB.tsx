"use client";

/* eslint-disable react/no-unknown-property -- React Three Fiber gère les propriétés de la scène */

import type { Branche } from "@/lib/wordpress-profile";

import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef, useMemo, useLayoutEffect } from "react";
import {
  Group,
  MathUtils,
  Box3,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Vector3,
} from "three";

import CelebrationPassant from "./CelebrationPassant";

import {
  MODELE_CHEMISE,
  estNoeudEcusson,
  ecussonsAllumes,
  visibiliteChemise,
  nomPassant,
  type NiveauChemise,
  type NiveauPassant,
  type EtapeAvancement,
} from "@/lib/chemise-parts";

const DRACO_DECODER_PATH = "/draco/";
const ECHELLE_MODELE = 2;

useGLTF.setDecoderPath(DRACO_DECODER_PATH);
useGLTF.preload(MODELE_CHEMISE, DRACO_DECODER_PATH);

const ANIMATION_CONFIG = {
  desktop: {
    default: {
      rotation: [0, -0.3, 0] as [number, number, number],
      scale: 1.0,
      position: [0, 0, 0] as [number, number, number],
    },
    selected: {
      rotation: [0.1, -1.4, 0] as [number, number, number],
      scale: 2,
      position: [-0.2, -3, 0] as [number, number, number],
    },
  },
  mobile: {
    default: {
      rotation: [0, -0.3, 0] as [number, number, number],
      scale: 1.0,
      position: [0, -0.17, 0] as [number, number, number],
    },
    selected: {
      rotation: [0.1, -1.4, 0] as [number, number, number],
      scale: 1.45,
      position: [-0.14, -1.25, 0] as [number, number, number],
    },
  },
  lerpSpeed: 5,
};

const MATERIAL_CONFIG = {
  base: { roughness: 0.8, metalness: 0.1, envMapIntensity: 0.3 },
  ecussonActif: {
    color: "#ffffff",
    roughness: 0.3,
    metalness: 0.2,
    opacity: 1,
  },
  ecussonInactif: {
    color: "#9c9c9c",
    roughness: 0.3,
    metalness: 0,
    opacity: 0.4,
  },
};

export interface ChemiseGLBProps {
  ecussonSelectionne?: string;
  branche: Branche | null;
  etapes: EtapeAvancement[];
  isMobile: boolean;
  niveau: NiveauChemise;
  niveauACelebrer: NiveauPassant | null;
  onCelebrationTerminee: () => void;
}

export default function ChemiseGLB({
  ecussonSelectionne,
  branche,
  etapes,
  isMobile,
  niveau,
  niveauACelebrer,
  onCelebrationTerminee,
}: ChemiseGLBProps) {
  const { scene: modele } = useGLTF(MODELE_CHEMISE, DRACO_DECODER_PATH);
  const scene = useMemo(() => modele.clone(), [modele]);
  const passant = niveauACelebrer === null ? null : nomPassant(niveauACelebrer);

  const meshRef = useRef<Group>(null);
  const estEnPlace = useRef(false);
  const centrage = useMemo(() => decalageDeCentrage(scene), [scene]);

  useFrame((_, delta) => {
    const group = meshRef.current;

    if (!group) return;

    const config = isMobile
      ? ANIMATION_CONFIG.mobile
      : ANIMATION_CONFIG.desktop;
    const target =
      ecussonSelectionne && !passant ? config.selected : config.default;
    const lerpFactor = estEnPlace.current
      ? Math.min(1, delta * ANIMATION_CONFIG.lerpSpeed)
      : 1;

    estEnPlace.current = true;

    group.rotation.x = MathUtils.lerp(
      group.rotation.x,
      target.rotation[0],
      lerpFactor,
    );
    group.rotation.y = MathUtils.lerp(
      group.rotation.y,
      target.rotation[1],
      lerpFactor,
    );
    group.rotation.z = MathUtils.lerp(
      group.rotation.z,
      target.rotation[2],
      lerpFactor,
    );

    const newScale = MathUtils.lerp(group.scale.x, target.scale, lerpFactor);

    group.scale.set(newScale, newScale, newScale);

    group.position.x = MathUtils.lerp(
      group.position.x,
      target.position[0],
      lerpFactor,
    );
    group.position.y = MathUtils.lerp(
      group.position.y,
      target.position[1],
      lerpFactor,
    );
    group.position.z = MathUtils.lerp(
      group.position.z,
      target.position[2],
      lerpFactor,
    );
  });

  useLayoutEffect(() => preparerMateriaux(scene), [scene]);

  useLayoutEffect(() => {
    const visibles = visibiliteChemise(branche, niveau, niveauACelebrer);

    for (const [nom, visible] of visibles) {
      const piece = scene.getObjectByName(nom);

      if (piece) piece.visible = visible;
    }
  }, [scene, branche, niveau, niveauACelebrer]);

  useLayoutEffect(() => {
    const allumes = ecussonsAllumes(etapes, ecussonSelectionne);

    scene.traverse((objet) => {
      if (!estNoeudEcusson(objet.name) || !(objet instanceof Mesh)) return;
      const actif = allumes.has(objet.name.toLowerCase());
      const config = actif
        ? MATERIAL_CONFIG.ecussonActif
        : MATERIAL_CONFIG.ecussonInactif;

      objet.material.setValues({ ...config, transparent: !actif });
    });
  }, [scene, etapes, ecussonSelectionne]);

  return (
    <>
      <group position={centrage}>
        <group ref={meshRef}>
          <primitive
            object={scene}
            position={[0, 0, 0]}
            scale={ECHELLE_MODELE}
          />
        </group>
      </group>
      {passant ? (
        <CelebrationPassant
          key={passant}
          nomNoeud={passant}
          scene={scene}
          onTermine={onCelebrationTerminee}
        />
      ) : null}
    </>
  );
}

function decalageDeCentrage(modele: Object3D): Vector3 {
  const copie = modele.clone();

  copie.position.set(0, 0, 0);
  copie.scale.setScalar(ECHELLE_MODELE);
  copie.updateMatrixWorld(true);

  return new Box3()
    .setFromObject(copie, true)
    .getCenter(new Vector3())
    .negate();
}

function preparerMateriaux(scene: Object3D) {
  const originaux = new Map<Mesh, MeshStandardMaterial>();

  scene.traverse((objet) => {
    if (
      !(objet instanceof Mesh) ||
      !(objet.material instanceof MeshStandardMaterial)
    )
      return;
    if (estNoeudEcusson(objet.name)) {
      originaux.set(objet, objet.material);
      objet.material = objet.material.clone();
    }
    Object.assign(objet.material, MATERIAL_CONFIG.base);
  });

  return () => {
    for (const [objet, original] of originaux) {
      if (objet.material instanceof MeshStandardMaterial)
        objet.material.dispose();
      objet.material = original;
    }
  };
}
