import {
  Box3,
  Color,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Vector3,
  type Object3D,
} from "three";

const DUREE_POP = 0.38;
const DUREE_EMISSION = 0.22;
const ECHELLE_IMPACT = 1.5;
const EXPOSANT_POP = 2.6;
const COULEUR_EMISSION = new Color("#FFF0C0");
const INTENSITE_EMISSION = 1.5;
const boiteMesure = new Box3();
const tailleMesure = new Vector3();
const centreMesure = new Vector3();
const normaleMesure = new Vector3();
const translationPivot = new Matrix4();
const echellePop = new Matrix4();

type PieceEpaule = {
  objet: Mesh;
  centrePivot: Vector3;
  matriceRepos: Matrix4;
};

export type ReglagePassant = {
  passant: PieceEpaule;
  materiau: MeshStandardMaterial;
  materiauRepos: MeshStandardMaterial;
  normaleLocale: Vector3;
};

export function preparerPassant(
  scene: Object3D,
  nomNoeud: string,
): ReglagePassant | null {
  const passant = scene.getObjectByName(nomNoeud);

  if (
    !(passant instanceof Mesh) ||
    !(passant.material instanceof MeshStandardMaterial)
  ) {
    return null;
  }

  const piece = preparerPiece(passant);

  if (!piece) {
    return null;
  }

  const materiauRepos = passant.material;
  const materiau = materiauRepos.clone();

  materiau.emissive.copy(COULEUR_EMISSION);
  passant.material = materiau;
  passant.visible = false;

  return {
    passant: piece,
    materiau,
    materiauRepos,
    normaleLocale: normaleMoyenne(passant),
  };
}

function preparerPiece(objet: Mesh): PieceEpaule | null {
  objet.geometry.computeBoundingBox();

  const boite = objet.geometry.boundingBox;

  if (!boite) {
    return null;
  }

  const matriceRepos = objet.matrix.clone();

  objet.matrixAutoUpdate = false;

  return {
    objet,
    centrePivot: boite.getCenter(new Vector3()).applyMatrix4(matriceRepos),
    matriceRepos,
  };
}

export function restaurerPassant(reglage: ReglagePassant): void {
  const { passant, materiau, materiauRepos } = reglage;

  restaurerPiece(passant);
  passant.objet.material = materiauRepos;
  passant.objet.visible = true;
  materiau.dispose();
}

function restaurerPiece(piece: PieceEpaule): void {
  piece.objet.matrix.copy(piece.matriceRepos);
  piece.objet.matrixAutoUpdate = true;
  piece.objet.updateMatrixWorld(true);
}

function normaleMoyenne(passant: Mesh): Vector3 {
  const normales = passant.geometry.attributes.normal;
  const reference = new Vector3(
    normales.getX(0),
    normales.getY(0),
    normales.getZ(0),
  );
  const somme = new Vector3();
  const courante = new Vector3();

  for (let i = 0; i < normales.count; i++) {
    courante.set(normales.getX(i), normales.getY(i), normales.getZ(i));
    somme.addScaledVector(courante, courante.dot(reference) < 0 ? -1 : 1);
  }

  return somme.normalize();
}

export function mesurerPassant(reglage: ReglagePassant) {
  reglage.passant.objet.updateWorldMatrix(true, false);
  appliquerEchelle(reglage.passant, 1);
  boiteMesure.setFromObject(reglage.passant.objet);
  boiteMesure.getCenter(centreMesure);
  normaleMesure
    .copy(reglage.normaleLocale)
    .transformDirection(reglage.passant.objet.matrixWorld)
    .normalize();

  if (normaleMesure.dot(centreMesure) < 0) {
    normaleMesure.negate();
  }

  return {
    centre: centreMesure,
    normale: normaleMesure,
    rayon: boiteMesure.getSize(tailleMesure).length() / 2,
  };
}

function appliquerEchelle(piece: PieceEpaule, facteur: number): void {
  const { x, y, z } = piece.centrePivot;

  piece.objet.matrix
    .makeTranslation(x, y, z)
    .multiply(echellePop.makeScale(facteur, facteur, facteur))
    .multiply(translationPivot.makeTranslation(-x, -y, -z))
    .multiply(piece.matriceRepos);
  piece.objet.updateMatrixWorld(true);
}

export function animerPassant(
  reglage: ReglagePassant,
  depuisImpact: number,
): void {
  reglage.passant.objet.visible = depuisImpact >= 0;

  const pop = avancement(depuisImpact, 0, DUREE_POP);

  appliquerEchelle(
    reglage.passant,
    1 + (ECHELLE_IMPACT - 1) * Math.pow(1 - pop, EXPOSANT_POP),
  );

  const chaleur = 1 - avancement(depuisImpact, 0, DUREE_EMISSION);

  reglage.materiau.emissiveIntensity = INTENSITE_EMISSION * chaleur * chaleur;
}

function avancement(t: number, debut: number, duree: number): number {
  return Math.min(1, Math.max(0, (t - debut) / duree));
}
