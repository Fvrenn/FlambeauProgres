-- AlterTable
ALTER TABLE `notifications` ADD COLUMN `chefConcerneId` VARCHAR(191) NULL,
    ADD COLUMN `etapeId` VARCHAR(191) NULL;

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_etapeId_fkey` FOREIGN KEY (`etapeId`) REFERENCES `etapes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_chefConcerneId_fkey` FOREIGN KEY (`chefConcerneId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
