-- DropForeignKey
ALTER TABLE `justifications` DROP FOREIGN KEY `justifications_objectifId_fkey`;

-- DropIndex
DROP INDEX `justifications_objectifId_fkey` ON `justifications`;

-- AddForeignKey
ALTER TABLE `justifications` ADD CONSTRAINT `justifications_objectifId_fkey` FOREIGN KEY (`objectifId`) REFERENCES `objectifs`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
