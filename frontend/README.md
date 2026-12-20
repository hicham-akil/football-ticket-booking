# FootPass — Frontend connecté au backend du 19 décembre 2026
Le code de l'ancienne version Premium / Power BI est désormais directement dans frontend/, à la place du scaffold Vite. Le backend et docker-compose.yml sont inchangés.

## Démarrage (Windows, PowerShell)
À la racine du projet, créer backend/.env à partir de backend/.env.example si nécessaire ; compléter les paramètres selon votre installation (JWT_SECRET, token football-data, base de données). Ne pas committer les secrets.

```powershell
Copy-Item backend/.env.example backend/.env
# Après configuration des valeurs du .env :
docker compose up --build -d
docker compose ps
```
Ouvrir http://localhost:5173. Spring Boot est exposé sur http://localhost:8080.
Pour développer le frontend hors Docker, garder les services backend/mysql/redis actifs puis :
```powershell
cd frontend
npm ci
npm run dev
```
Vite redirige /api vers http://localhost:8080 (ou API_PROXY_TARGET). Dans Docker, le Dockerfile configure http://backend:8080. Pas besoin de modifier les URLs des endpoints. Si vous utilisez une autre origine API, configurez CORS et le header X-Refresh-Token côté serveur ou utilisez le proxy.

## Fonctionnalités
- Authentification register/login/logout/refresh. Réponses {message,data}, JWT et refresh token renouvelés ensemble, une seule requête de renouvellement simultanée par onglet. Session conservée dans sessionStorage (pas dans localStorage). À durcir avec cookies HttpOnly gérés par le serveur pour un vrai déploiement ; éviter XSS et sessions simultanées dupliquées.
- Rôles réels SUPPORTER, MANAGEMENT et ADMIN. Inscription crée un SUPPORTER ; les comptes staff sont gérés par votre backend.
- Catalogue et filtres compétition, équipe, dates avec crests fournis par l'API. Détail et zones ; pagination complète des sièges (100 par page).
- Réservation 10 min, commande 15 min, paiement fictif accepté/refusé et références UUID uniques. Les données de réservation sont sauvegardées par utilisateur dans sessionStorage ; la page commandes permet de reprendre une commande PENDING. Les verrous antérieurs non associés à une commande ne peuvent pas être récupérés depuis un autre navigateur (aucun endpoint GET panier). Le serveur décide des quantités autorisées ; le DTO MatchResponse ne fournit pas maxTicketsPerUser.
- Historique commandes, annulation et tickets QR conditionnels, revente (consultation, prix plafond côté formulaire, annonce, retrait, réservation, paiement, reprise d'achat), profil.
- Gestion des stades, zones et affectation équipe/stade (ADMIN/MANAGEMENT) ; vérification QR via valeur scannée ou saisie manuelle (pas de caméra intégrée). ADMIN : gestion des utilisateurs/compétitions, publication des matchs avec tarifs, dépublication, statut et synchronisation.
- Power BI : PBIX original conservé dans bi/ ; intégration facultative, voir bi/INTEGRATION.md. Pas de données KPI fictives.
- Le proxy et la page de connexion corrigent les anciens appels /auth/connexion et /matchs.

## Points d'intégration à valider
L'interface suit les derniers contrats (annulation avant kickoff, revente avant kickoff, limite 1–10 configurable, 4 par défaut), et non les anciennes limites 48h/2h. Le backend doit valider le plafond de revente, la propriété, les transactions et les limites. Le formulaire ne peut pas garantir ces règles à lui seul. Le temps est calculé d'après les timestamps UTC du serveur et l'horloge du navigateur ; aucun endpoint d'heure serveur n'a été fourni. Un résultat réseau incertain doit être vérifié via l'historique avant de réessayer. Les codes d'erreur et erreurs de validation sont affichés dans le formulaire ; le serveur reste autoritaire.

## Vérification
```sh
npm test
npm run build
```
Tests unitaires et compilation Vite réalisés. Vérification du serveur Spring Boot, Docker réel, concurrence et refresh en conditions réelles à effectuer avec MySQL/Redis. Ne pas considérer le projet comme certifié production.

Un scénario de smoke test avec fixtures est fourni dans scripts/browser-smoke.cjs. Pour l'exécuter : installer Playwright sans modifier les dépendances de production (`npm install --no-save --package-lock=false playwright` puis `npx playwright install chromium`), démarrer Vite et lancer `node scripts/browser-smoke.cjs`. Il ne teste pas les transactions du véritable backend. Son exécution n'a pas pu aboutir ici, Chromium étant absent.
