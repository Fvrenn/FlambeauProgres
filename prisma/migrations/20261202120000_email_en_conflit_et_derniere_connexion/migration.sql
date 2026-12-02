-- AlterTable
ALTER TABLE `users` ADD COLUMN `derniereConnexionAt` DATETIME(3) NULL,
    ADD COLUMN `emailPlateformeEnConflit` VARCHAR(191) NULL;
