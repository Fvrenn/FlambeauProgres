import { EcranMessage } from "@/components/ui";
import { ROUTE_DECONNEXION } from "@/config/navigation";

export const metadata = {
  title: "Accès réservé aux membres",
};

export default function NonMembrePage() {
  return (
    <EcranMessage
      action={
        <a
          className="mt-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-black transition-opacity hover:opacity-90"
          href={ROUTE_DECONNEXION}
        >
          Se déconnecter
        </a>
      }
      description="Vous êtes bien connecté, mais votre compte n'est pas encore membre de la plateforme Flambeaux. Demandez à un responsable de vous y ajouter, puis reconnectez-vous."
      gabarit="ecran"
      titre="Accès réservé aux membres de la plateforme"
    />
  );
}
