"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef, useState } from "react";
import { PerspectiveCamera, Quaternion, Vector3, type Object3D } from "three";

import {
  preparerPassant,
  restaurerPassant,
  mesurerPassant,
  animerPassant,
  type ReglagePassant,
} from "./passant";
import { deltaAnimation } from "./temps-animation";
import EclatPassant from "./EclatPassant";
import FremissementPassant, {
  DUREE_CHARGE,
  DUREE_SUSPENSION,
} from "./FremissementPassant";

const INSTANT_IMPACT = 0.8;
const INSTANT_FREMISSEMENT = INSTANT_IMPACT - DUREE_CHARGE - DUREE_SUSPENSION;
const INSTANT_SUSPENSION = INSTANT_IMPACT - DUREE_SUSPENSION;
const DUREE_APPROCHE = INSTANT_IMPACT * 0.92;
const DUREE_SECOUSSE = 0.18;
const INSTANT_RETOUR = 1.85;
const DUREE_RETOUR = 0.8;
const DUREE_TOTALE = INSTANT_RETOUR + DUREE_RETOUR;

const AMPLITUDE_FREMISSEMENT = 0.09;
const FREQUENCE_FREMISSEMENT = 22;
const FRACTION_CADRAGE = 0.32;
const DIRECTION_CAMERA = new Vector3(0.18, 0.55, 1).normalize();
const AMPLITUDE_SECOUSSE = 0.2;
const ORIGINE = new Vector3();

const positionVisee = new Vector3();
const cibleVisee = new Vector3();
const axeDroite = new Vector3();
const axeHaut = new Vector3();

type AncrePassant = {
  centre: Vector3;
  normale: Vector3;
  rayon: number;
};

type PhaseCelebration = "attente" | "fremissement" | "eclat";

type DepartCamera = {
  position: Vector3;
  orientation: Quaternion;
};

type CelebrationPassantProps = {
  scene: Object3D;
  nomNoeud: string;
  onTermine: () => void;
};

export default function CelebrationPassant({
  scene,
  nomNoeud,
  onTermine,
}: CelebrationPassantProps) {
  const { camera } = useThree();
  const reglage = useRef<ReglagePassant | null>(null);
  const depart = useRef<DepartCamera | null>(null);
  const temps = useRef(0);
  const phaseLancee = useRef<PhaseCelebration>("attente");
  const termine = useRef(false);
  const [ancre, setAncre] = useState<AncrePassant | null>(null);
  const [phase, setPhase] = useState<PhaseCelebration>("attente");

  useLayoutEffect(() => {
    reglage.current = preparerPassant(scene, nomNoeud);
    depart.current = {
      position: camera.position.clone(),
      orientation: camera.quaternion.clone(),
    };

    return () => {
      if (reglage.current) {
        restaurerPassant(reglage.current);
        reglage.current = null;
      }

      if (depart.current) {
        camera.position.copy(depart.current.position);
        camera.quaternion.copy(depart.current.orientation);
      }
    };
  }, [scene, nomNoeud, camera]);

  useFrame((_, delta) => {
    const reglageCourant = reglage.current;
    const departCourant = depart.current;

    if (termine.current || !departCourant) {
      return;
    }
    if (!reglageCourant) {
      termine.current = true;
      onTermine();

      return;
    }

    temps.current += deltaAnimation(delta);
    const t = temps.current;
    const mesure = mesurerPassant(reglageCourant);

    if (camera instanceof PerspectiveCamera) {
      cadrerCamera(camera, departCourant, { t, ...mesure });
    }

    animerPassant(reglageCourant, t - INSTANT_IMPACT);

    if (t >= INSTANT_FREMISSEMENT && phaseLancee.current === "attente") {
      phaseLancee.current = "fremissement";
      setAncre({
        centre: mesure.centre.clone(),
        normale: mesure.normale.clone(),
        rayon: mesure.rayon,
      });
      setPhase("fremissement");
    }

    if (t >= INSTANT_IMPACT && phaseLancee.current === "fremissement") {
      phaseLancee.current = "eclat";
      setPhase("eclat");
    }

    if (t >= DUREE_TOTALE) {
      termine.current = true;
      onTermine();
    }
  });

  if (!ancre || phase === "attente") {
    return null;
  }

  return phase === "fremissement" ? (
    <FremissementPassant {...ancre} />
  ) : (
    <EclatPassant {...ancre} />
  );
}

function cadrerCamera(
  camera: PerspectiveCamera,
  depart: DepartCamera,
  {
    t,
    rayon,
    centre: centreMesure,
    normale: normaleMesure,
  }: AncrePassant & { t: number },
): void {
  const approche = douceur(avancement(t, 0, DUREE_APPROCHE));
  const retour = douceur(avancement(t, INSTANT_RETOUR, DUREE_RETOUR));
  const melange = approche * (1 - retour);
  const distance =
    rayon / (FRACTION_CADRAGE * Math.tan(((camera.fov / 2) * Math.PI) / 180));

  positionVisee.copy(centreMesure).addScaledVector(DIRECTION_CAMERA, distance);
  camera.position.lerpVectors(depart.position, positionVisee, melange);
  camera.position.addScaledVector(normaleMesure, secousse(t, rayon));
  cibleVisee.lerpVectors(ORIGINE, centreMesure, melange);
  camera.lookAt(cibleVisee);
  tremblerCamera(camera, t, rayon);
}

function tremblerCamera(
  camera: PerspectiveCamera,
  t: number,
  rayon: number,
): void {
  const charge = avancement(
    t,
    INSTANT_FREMISSEMENT,
    INSTANT_SUSPENSION - INSTANT_FREMISSEMENT,
  );

  if (charge <= 0 || t >= INSTANT_SUSPENSION) {
    return;
  }

  const amplitude = rayon * AMPLITUDE_FREMISSEMENT * charge;

  axeDroite.set(1, 0, 0).applyQuaternion(camera.quaternion);
  axeHaut.set(0, 1, 0).applyQuaternion(camera.quaternion);
  camera.position.addScaledVector(
    axeDroite,
    amplitude * Math.sin(Math.PI * 2 * FREQUENCE_FREMISSEMENT * t),
  );
  camera.position.addScaledVector(
    axeHaut,
    amplitude *
      0.6 *
      Math.sin(Math.PI * 2 * FREQUENCE_FREMISSEMENT * 0.73 * t + 1.7),
  );
}

function secousse(t: number, rayon: number): number {
  const vie = avancement(t, INSTANT_IMPACT, DUREE_SECOUSSE);

  if (vie <= 0 || vie >= 1) {
    return 0;
  }

  return (
    rayon *
    AMPLITUDE_SECOUSSE *
    Math.pow(1 - vie, 2) *
    Math.sin(Math.PI * 4 * vie)
  );
}

function avancement(t: number, debut: number, duree: number): number {
  return Math.min(1, Math.max(0, (t - debut) / duree));
}

function douceur(p: number): number {
  return p * p * (3 - 2 * p);
}
