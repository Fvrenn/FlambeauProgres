-- ADR-0002 : la description de l'Étape 1 parle encore de « badges » de l'Étape 2.
-- REPLACE ne remplace que cette phrase : une description modifiée à la main n'est pas écrasée.
UPDATE `etapes`
SET `description` = REPLACE(`description`, 'débloquer les badges de l''Étape 2', 'débloquer les écussons de l''Étape 2')
WHERE `description` LIKE '%débloquer les badges de l''Étape 2%';
