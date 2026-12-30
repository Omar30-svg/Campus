# FixIt Campus — Guide Utilisateur

## Utilisateur (Étudiant / Enseignant)
- S’inscrire / se connecter.
- Créer un signalement (bâtiment → salle → équipement optionnel → catégorie → titre/description).
- Si un incident existe déjà sur la même salle/équipement, utiliser le bouton **« Moi aussi »**.
- Consulter l’avancement, commenter, clôturer ou rouvrir (avec motif) un ticket **Résolu**, et noter l’intervention (1 à 5 étoiles).

## Technicien
- Voir uniquement les tickets qui lui sont affectés.
- Cliquer sur **Démarrer** (`ASSIGNED → IN_PROGRESS`).
- Saisir une ou plusieurs **interventions** (description, début/fin, pièces).
- Marquer le ticket **Résolu**.

## Responsable Maintenance (Manager)
- Consulter le tableau de bord, les **statistiques**, le **Kanban** et la **Vue Campus**.
- Demander la **suggestion de technicien** (même spécialité, moins chargé) et affecter.
- Rejeter un ticket ouvert avec un motif obligatoire.
- Suivre les tickets **en retard (SLA)**.

## Administrateur
- Gérer les **utilisateurs** (rôles, activation/désactivation).
- Gérer le **référentiel** : bâtiments, salles, équipements (+ QR codes imprimables), catégories.
- Les suppressions liées à des tickets retournent `409 Conflict` (archivage recommandé).
