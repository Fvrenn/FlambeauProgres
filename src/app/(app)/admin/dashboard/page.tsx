import Link from "next/link";

import { AlerteEmailsEnConflit } from "./_components/AlerteEmailsEnConflit";
import { AlerteEtapesSansDestinataire } from "./_components/AlerteEtapesSansDestinataire";
import { AlerteRattachementsEnAttente } from "./_components/AlerteRattachementsEnAttente";

import { exigerRole } from "@/lib/auth-guards";
import { Icon } from "@/lib/icons";
import { AdminDashboardService } from "@/services/admin-dashboard.service";
import {
  peutGererAdministration,
  ROLES_ADMIN,
  roleColorMap,
} from "@/lib/roles";
import {
  Badge,
  Card,
  CardBody,
  PageEntete,
  PageEnveloppe,
  StatCard,
} from "@/components/ui";

const quickLinks = [
  {
    href: "/admin/users",
    icon: "solar:user-linear",
    title: "Utilisateurs",
    description: "Gérer les comptes et les rôles",
  },
  {
    href: "/admin/etapes",
    icon: "solar:flag-linear",
    title: "Étapes",
    description: "Configurer les étapes et leurs objectifs",
  },
  {
    href: "/admin/assignations",
    icon: "solar:link-linear",
    title: "Assignations",
    description: "Associer des référents aux étapes",
  },
  {
    href: "/admin/formations",
    icon: "solar:book-bookmark-linear",
    title: "Formation",
    description: "Gérer les ressources pédagogiques",
  },
];

export default async function AdminDashboardPage() {
  const user = await exigerRole(...ROLES_ADMIN);
  const peutGerer = peutGererAdministration(user.role);

  const [
    stats,
    etapesSansDestinataire,
    emailsEnConflit,
    rattachementsEnAttente,
  ] = await Promise.all([
    AdminDashboardService.getStats(),
    AdminDashboardService.getEtapesSansDestinataire(),
    AdminDashboardService.getEmailsEnConflit(),
    AdminDashboardService.getRattachementsEnAttente(),
  ]);

  const totalUsers = stats.chefs + stats.referents + stats.autresEncadrants;

  return (
    <PageEnveloppe>
      <PageEntete
        description="Vue d'ensemble de la plateforme Flambeaux Progrès."
        titre="Tableau de bord admin"
      />

      <AlerteEtapesSansDestinataire
        etapes={etapesSansDestinataire}
        peutGererAssignations={peutGerer}
      />

      <AlerteEmailsEnConflit
        personnes={emailsEnConflit}
        peutGererUtilisateurs={peutGerer}
      />

      <AlerteRattachementsEnAttente
        personnes={rattachementsEnAttente}
        peutGererUtilisateurs={peutGerer}
      />

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <Card className="bg-dashboard-panel">
          <CardBody className="gap-3">
            <div className="flex items-center justify-center w-11 h-11 rounded-full bg-dashboard-card text-nav-active">
              <Icon icon="solar:users-group-rounded-linear" width={22} />
            </div>
            <div className="flex flex-col">
              <span className="text-3xl font-extrabold leading-none">
                {totalUsers}
              </span>
              <span className="text-small text-default-500 mt-1">
                Utilisateurs
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge color={roleColorMap.CHEF}>{stats.chefs} Chefs</Badge>
              <Badge color={roleColorMap.REFERENT}>
                {stats.referents} Référents
              </Badge>
              <Badge
                className="h-auto min-h-5 py-0.5"
                color={roleColorMap.ADMIN}
              >
                {stats.autresEncadrants} Commission, Coordination et admins
              </Badge>
            </div>
          </CardBody>
        </Card>

        <StatCard
          icon="solar:flag-linear"
          label="Étapes"
          value={stats.etapes}
        />
        <StatCard
          icon="solar:target-linear"
          label="Objectifs"
          value={stats.objectifs}
        />
        <StatCard
          icon="solar:book-bookmark-linear"
          label="Formations"
          value={stats.formations}
        />
        <StatCard
          icon="solar:clock-circle-linear"
          label="Justifications en attente"
          tone={stats.justificationsEnAttente > 0 ? "warning" : "success"}
          value={stats.justificationsEnAttente}
        />
      </div>

      {peutGerer && (
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">Accès rapide</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {quickLinks.map((item) => (
              <Link
                key={item.href}
                className="group flex flex-col gap-4 rounded-[22px] bg-dashboard-panel shadow-inset-border p-5 transition-all duration-fast hover:-translate-y-0.5"
                href={item.href}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center justify-center w-10 h-10 rounded-full bg-dashboard-card text-nav-active">
                    <Icon icon={item.icon} width={20} />
                  </div>
                  <Icon
                    className="text-default-400 group-hover:text-nav-active group-hover:translate-x-0.5 transition-all"
                    icon="solar:arrow-right-up-linear"
                    width={18}
                  />
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="font-bold">{item.title}</span>
                  <span className="text-tiny text-default-500">
                    {item.description}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </PageEnveloppe>
  );
}
