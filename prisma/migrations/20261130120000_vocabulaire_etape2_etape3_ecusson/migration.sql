-- ADR-0002 : le type d'étape BADGE devient ETAPE2 (niveau < 3) ou ETAPE3 (niveau >= 3), et la table des
-- remises de badges devient la table des remises d'écussons.
-- Ordre imposé : ajouter les nouvelles valeurs, convertir les lignes, puis seulement retirer BADGE.
ALTER TABLE `etapes` MODIFY `type` ENUM('JALON', 'BADGE', 'ETAPE2', 'ETAPE3') NOT NULL DEFAULT 'BADGE';

UPDATE `etapes` SET `type` = 'ETAPE3' WHERE `type` = 'BADGE' AND `niveau` >= 3;

UPDATE `etapes` SET `type` = 'ETAPE2' WHERE `type` = 'BADGE';

ALTER TABLE `etapes` MODIFY `type` ENUM('JALON', 'ETAPE2', 'ETAPE3') NOT NULL DEFAULT 'ETAPE2';

-- RENAME TABLE conserve les données et fait suivre la clé étrangère de `chef_etape_statuts`, mais pas
-- les noms de l'index et de la clé étrangère de la table elle-même : on les renomme pour que Prisma
-- retrouve les noms qu'il attend (`prisma migrate diff` doit répondre « empty migration »).
RENAME TABLE `remises_badges` TO `remises_ecussons`;

ALTER TABLE `remises_ecussons` DROP FOREIGN KEY `remises_badges_creeParId_fkey`;

ALTER TABLE `remises_ecussons` RENAME INDEX `remises_badges_creeParId_idx` TO `remises_ecussons_creeParId_idx`;

ALTER TABLE `remises_ecussons` ADD CONSTRAINT `remises_ecussons_creeParId_fkey` FOREIGN KEY (`creeParId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
