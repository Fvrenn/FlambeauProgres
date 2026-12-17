"use client";

/* eslint-disable react/no-unknown-property -- React Three Fiber props (position, args, ...) unknown to eslint-plugin-react */

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  Vector3,
  type Points,
  type PointsMaterial,
  type Sprite,
  type SpriteMaterial,
} from "three";

import { deltaAnimation } from "./temps-animation";
import { creerHalo } from "./halo";

export const DUREE_CHARGE = 0.28;
export const DUREE_SUSPENSION = 0.1;

const NB_ETINCELLES = 12;
const RAYON_DEPART = 2.2;
const PULSATIONS_PAR_SECONDE = 2.5;
const TAILLE_ETINCELLE = 0.3;
const ECHELLE_LUEUR = 1;
const OPACITE_LUEUR = 0.8;
const TREMBLEMENT = 0.05;
const FREQUENCE_TREMBLEMENT_X = 17;
const FREQUENCE_TREMBLEMENT_Y = 13;
const RETRAIT_ECHELLE = 0.85;
const RETRAIT_OPACITE = 0.9;

const OR = "#FCC226";

type FremissementPassantProps = {
  centre: Vector3;
  normale: Vector3;
  rayon: number;
};

export default function FremissementPassant({
  centre,
  normale,
  rayon,
}: FremissementPassantProps) {
  const etincelles = useMemo(() => construireEtincelles(normale), [normale]);
  const halo = useMemo(() => creerHalo(), []);

  const refLueur = useRef<Sprite>(null);
  const refEtincelles = useRef<Points>(null);
  const temps = useRef(0);

  useEffect(() => () => halo.dispose(), [halo]);

  useFrame((_, delta) => {
    temps.current += deltaAnimation(delta);

    const t = temps.current;
    const charge = Math.min(1, t / DUREE_CHARGE);
    const retrait = douceur(
      Math.min(1, Math.max(0, (t - DUREE_CHARGE) / DUREE_SUSPENSION)),
    );
    const pulsation =
      0.55 +
      0.45 * Math.sin(Math.PI * 2 * PULSATIONS_PAR_SECONDE * t - Math.PI / 2);

    const mouvement = { rayon, charge, retrait };

    animerLueur(refLueur.current, mouvement, { t, pulsation });
    animerEtincelles(refEtincelles.current, etincelles, mouvement);
  });

  return (
    <group position={centre}>
      <sprite ref={refLueur} renderOrder={11}>
        <spriteMaterial
          blending={AdditiveBlending}
          color={OR}
          depthTest={false}
          depthWrite={false}
          map={halo}
          transparent={true}
        />
      </sprite>

      <points ref={refEtincelles} renderOrder={10}>
        <bufferGeometry>
          <bufferAttribute
            args={[etincelles.positions, 3]}
            attach="attributes-position"
          />
        </bufferGeometry>
        <pointsMaterial
          blending={AdditiveBlending}
          color={OR}
          depthTest={false}
          depthWrite={false}
          map={halo}
          size={rayon * TAILLE_ETINCELLE}
          transparent={true}
        />
      </points>
    </group>
  );
}

type EtincellesConvergentes = {
  positions: Float32Array;
  directions: Vector3[];
};

function construireEtincelles(normale: Vector3): EtincellesConvergentes {
  const positions = new Float32Array(NB_ETINCELLES * 3);
  const directions: Vector3[] = [];

  for (let i = 0; i < NB_ETINCELLES; i++) {
    directions.push(
      new Vector3(
        Math.random() * 2 - 1,
        Math.random() * 2 - 1,
        Math.random() * 2 - 1,
      )
        .normalize()
        .addScaledVector(normale, 0.7)
        .normalize(),
    );
  }

  return { positions, directions };
}

type Mouvement = { rayon: number; charge: number; retrait: number };

function animerLueur(
  lueur: Sprite | null,
  { rayon, charge, retrait }: Mouvement,
  { t, pulsation }: { t: number; pulsation: number },
): void {
  if (!lueur) {
    return;
  }

  lueur.scale.setScalar(
    rayon *
      ECHELLE_LUEUR *
      charge *
      pulsation *
      (1 - RETRAIT_ECHELLE * retrait),
  );
  lueur.position.set(
    rayon *
      TREMBLEMENT *
      charge *
      Math.sin(Math.PI * 2 * FREQUENCE_TREMBLEMENT_X * t),
    rayon *
      TREMBLEMENT *
      charge *
      Math.sin(Math.PI * 2 * FREQUENCE_TREMBLEMENT_Y * t + 1.1),
    0,
  );
  (lueur.material as SpriteMaterial).opacity =
    OPACITE_LUEUR *
    charge *
    (0.65 + 0.35 * pulsation) *
    (1 - RETRAIT_OPACITE * retrait);
}

function animerEtincelles(
  points: Points | null,
  etincelles: EtincellesConvergentes,
  { rayon, charge, retrait }: Mouvement,
): void {
  if (!points) {
    return;
  }

  const distance = rayon * RAYON_DEPART * (1 - charge * charge);

  for (let i = 0; i < NB_ETINCELLES; i++) {
    const direction = etincelles.directions[i];

    etincelles.positions[i * 3] = direction.x * distance;
    etincelles.positions[i * 3 + 1] = direction.y * distance;
    etincelles.positions[i * 3 + 2] = direction.z * distance;
  }

  points.geometry.attributes.position.needsUpdate = true;
  (points.material as PointsMaterial).opacity =
    Math.min(1, charge * 2.5) * (1 - retrait);
}

function douceur(p: number): number {
  return p * p * (3 - 2 * p);
}
