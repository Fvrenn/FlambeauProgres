import { NextRequest, NextResponse } from "next/server";

import { ouvrirSession } from "@/lib/auth-server";
import { MESSAGE_ACCES_REFUSE } from "@/lib/justification";
import { peutOuvrirJustification } from "@/services/acces.service";
import { FichierService } from "@/services/fichier.service";
import { StorageService } from "@/services/storage.service";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const user = await ouvrirSession();

    if (!user) {
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    }

    const fichier = await FichierService.getById(id);

    if (!fichier) {
      return NextResponse.json(
        { error: "Fichier introuvable" },
        { status: 404 },
      );
    }

    const allowed = await peutOuvrirJustification(
      user,
      fichier.justificationId,
    );

    if (!allowed) {
      return NextResponse.json(
        { error: MESSAGE_ACCES_REFUSE },
        { status: 403 },
      );
    }

    let data: Buffer;

    try {
      data = await StorageService.read(fichier.cheminFichier);
    } catch {
      return NextResponse.json(
        { error: "Fichier introuvable" },
        { status: 404 },
      );
    }

    const safeName = fichier.nomOriginal.replace(/["\\\r\n]/g, "");

    return new NextResponse(data, {
      status: 200,
      headers: {
        "Content-Type": fichier.mimeType || "application/octet-stream",
        "Content-Disposition": `inline; filename="${safeName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Erreur lors de la lecture du fichier:", error);

    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
