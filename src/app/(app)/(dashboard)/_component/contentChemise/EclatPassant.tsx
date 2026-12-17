"use client";

/* eslint-disable react/no-unknown-property -- React Three Fiber props (position, args, ...) unknown to eslint-plugin-react */

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  Quaternion,
  Vector3,
  type Mesh,
  type MeshBasicMaterial,
  type Points,
  type PointsMaterial,
  type Sprite,
  type SpriteMaterial,
} from "three";

import { deltaAnimation } from "./temps-animation";
import { creerHalo } from "./halo";

const NB_ETINCELLES = 26;
const DUREE_ETINCELLES = 0.55;
const DUREE_ONDE = 0.38;
const DUREE_ECLAIR = 0.11;

const FREINAGE = 0.22;
const PESANTEUR = 0.5;
const VITESSE_MIN = 3.5;
const VITESSE_ETENDUE = 5.5;
const PART_ETINCELLES_CLAIRES = 0.4;

const TAILLE_ETINCELLE = 0.42;
const ECHELLE_ONDE_DEPART = 0.5;
const ECHELLE_ONDE_ETENDUE = 1.9;
const OPACITE_ONDE = 0.7;
const ECHELLE_ECLAIR_DEPART = 1.4;
const ECHELLE_ECLAIR_ETENDUE = 1.4;
const OPACITE_ECLAIR = 0.65;

const OR = "#FCC226";
const OR_CLAIR = new Color("#FFF0C0");
const BLANC_CHAUD = "#FFF2CC";

const AXE_ONDE = new Vector3(0, 0, 1);

type EclatPassantProps = {
  centre: Vector3;
  normale: Vector3;
  rayon: number;
};

export default function EclatPassant({
  centre,
  normale,
  rayon,
}: EclatPassantProps) {
  const etincelles = useMemo(
    () => construireEtincelles(normale, rayon),
    [normale, rayon],
  );
  const halo = useMemo(() => creerHalo(), []);
  const orientationOnde = useMemo(
    () => new Quaternion().setFromUnitVectors(AXE_ONDE, normale),
    [normale],
  );

  const refEtincelles = useRef<Points>(null);
  const refOnde = useRef<Mesh>(null);
  const refEclair = useRef<Sprite>(null);
  const temps = useRef(0);

  useEffect(() => () => halo.dispose(), [halo]);

  useFrame((_, delta) => {
    temps.current += deltaAnimation(delta);
    const t = temps.current;

    animerEtincelles(refEtincelles.current, etincelles, { rayon, t });
    animerOnde(refOnde.current, rayon, t);
    animerEclair(refEclair.current, rayon, t);
  });

  return (
    <group position={centre}>
      <points ref={refEtincelles} renderOrder={10}>
        <bufferGeometry>
          <bufferAttribute
            args={[etincelles.positions, 3]}
            attach="attributes-position"
          />
          <bufferAttribute
            args={[etincelles.couleurs, 3]}
            attach="attributes-color"
          />
        </bufferGeometry>
        <pointsMaterial
          vertexColors
          blending={AdditiveBlending}
          depthTest={false}
          depthWrite={false}
          map={halo}
          size={rayon * TAILLE_ETINCELLE}
          transparent={true}
        />
      </points>

      <mesh ref={refOnde} quaternion={orientationOnde} renderOrder={9}>
        <ringGeometry args={[0.86, 1, 64]} />
        <meshBasicMaterial
          color={OR}
          depthTest={false}
          depthWrite={false}
          side={DoubleSide}
          transparent={true}
        />
      </mesh>

      <sprite ref={refEclair} renderOrder={11}>
        <spriteMaterial
          blending={AdditiveBlending}
          color={BLANC_CHAUD}
          depthTest={false}
          depthWrite={false}
          map={halo}
          transparent={true}
        />
      </sprite>
    </group>
  );
}

type Etincelles = {
  positions: Float32Array;
  couleurs: Float32Array;
  directions: Vector3[];
  vitesses: number[];
};

function construireEtincelles(normale: Vector3, rayon: number): Etincelles {
  const positions = new Float32Array(NB_ETINCELLES * 3);
  const couleurs = new Float32Array(NB_ETINCELLES * 3);
  const directions: Vector3[] = [];
  const vitesses: number[] = [];

  for (let i = 0; i < NB_ETINCELLES; i++) {
    const direction = new Vector3(
      Math.random() * 2 - 1,
      Math.random() * 2 - 1,
      Math.random() * 2 - 1,
    )
      .normalize()
      .addScaledVector(normale, 0.9)
      .normalize();

    directions.push(direction);
    vitesses.push(rayon * (VITESSE_MIN + Math.random() * VITESSE_ETENDUE));

    const couleur =
      Math.random() < PART_ETINCELLES_CLAIRES ? OR_CLAIR : new Color(OR);

    couleurs.set([couleur.r, couleur.g, couleur.b], i * 3);
  }

  return { positions, couleurs, directions, vitesses };
}

function animerEtincelles(
  points: Points | null,
  etincelles: Etincelles,
  { rayon, t }: { rayon: number; t: number },
): void {
  if (!points) {
    return;
  }

  const vie = avancement(t, DUREE_ETINCELLES);

  points.visible = vie < 1;

  if (!points.visible) {
    return;
  }

  const parcouru = FREINAGE * (1 - Math.exp(-t / FREINAGE));
  const chute = PESANTEUR * rayon * t * t;

  for (let i = 0; i < NB_ETINCELLES; i++) {
    const direction = etincelles.directions[i];
    const distance = etincelles.vitesses[i] * parcouru;

    etincelles.positions[i * 3] = direction.x * distance;
    etincelles.positions[i * 3 + 1] = direction.y * distance - chute;
    etincelles.positions[i * 3 + 2] = direction.z * distance;
  }

  points.geometry.attributes.position.needsUpdate = true;
  (points.material as PointsMaterial).opacity = Math.pow(1 - vie, 1.6);
}

function animerOnde(onde: Mesh | null, rayon: number, t: number): void {
  if (!onde) {
    return;
  }

  const vie = avancement(t, DUREE_ONDE);

  onde.visible = vie < 1;
  onde.scale.setScalar(
    rayon * (ECHELLE_ONDE_DEPART + ECHELLE_ONDE_ETENDUE * sortieCubique(vie)),
  );
  (onde.material as MeshBasicMaterial).opacity =
    Math.pow(1 - vie, 2.2) * OPACITE_ONDE;
}

function animerEclair(eclair: Sprite | null, rayon: number, t: number): void {
  if (!eclair) {
    return;
  }

  const vie = avancement(t, DUREE_ECLAIR);

  eclair.visible = vie < 1;
  eclair.scale.setScalar(
    rayon * (ECHELLE_ECLAIR_DEPART + ECHELLE_ECLAIR_ETENDUE * vie),
  );
  (eclair.material as SpriteMaterial).opacity =
    Math.pow(1 - vie, 1.4) * OPACITE_ECLAIR;
}

function avancement(t: number, duree: number): number {
  return Math.min(1, Math.max(0, t / duree));
}

function sortieCubique(p: number): number {
  return 1 - Math.pow(1 - p, 3);
}
