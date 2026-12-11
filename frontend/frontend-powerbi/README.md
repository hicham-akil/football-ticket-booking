# FootPass — Frontend React

Projet Vite / React 18, interface française, MAD. Basé sur le guide technique fourni.

## Démarrage
Node.js 22 recommandé.

```bash
npm install
cp .env.example .env
npm run dev
npm test
npm run build
```
Sous Windows PowerShell : `Copy-Item .env.example .env`.
Ouvrir http://localhost:5173. Démarrer Spring Boot sur le port 8080 et autoriser l'origine Vite dans CORS. Le JWT est conservé en mémoire : une actualisation nécessite une reconnexion. Aucun compte fictif ni paiement réel intégré.

## Routes
- `/matchs` : catalogue filtrable
- `/matchs/:id` : zones, places, revente
- `/connexion` : inscription et connexion
- `/panier` : réservation et paiement simulé
- `/mes-billets` : QR, revente, commandes
- `/admin` : CRUD technique, génération des places, vérification QR
- `/kpi` : écran réservé, contrat API manquant

## Intégration à finaliser
Le guide ne donne pas tous les DTO. Vérifier les champs match/date/équipes, panier, propriétaire, annonceId, vendeurId, statuts commandes et réponses de paiement avec le backend. Les réponses HTTP 200 sont supposées conformes au résultat simulé demandé. Confirmer le contrat d'idempotence et de reprise des commandes après rechargement, la durée de réservation de revente (expireLe requis), le comportement après refus et les règles de publication. Le CRUD admin utilise provisoirement des formulaires JSON ; remplacer par des formulaires métier typés et valider les prérequis de publication. KPI non implémenté faute de contrat. Le compte à rebours utilise l'heure locale et une expiration absolue ; synchronisation serveur à ajouter. Le plafond de quatre billets affiché est indicatif : le backend doit compter atomiquement les billets et réservations applicables. Les requêtes concurrentes, QR et paiements doivent être validés par Spring Boot. Ne pas utiliser en production avant les tests d'intégration et E2E.

## Docker
`docker build --build-arg VITE_API_URL=http://localhost:8080/api -t footpass .`
`docker run --rm -p 8081:80 footpass`
Pour une URL relative /api, configurer un reverse proxy vers Spring Boot. Le nginx fourni sert uniquement la SPA.

## Vérification
4 tests unitaires Node passent. Installation des dépendances non vérifiée (cache npm indisponible dans cet environnement), build et tests navigateur non exécutés. Aucun backend fourni. Les 32 stories détaillées ne sont pas disponibles : couverture exhaustive non certifiée.

## Thème premium
Noir et or inspirés des captures Seat2Go. Illustration SVG locale originale, sans image distante. Couleurs fonctionnelles distinctes.

## Dashboard Power BI
Route `/kpi` réservée à ADMIN et DIRECTION. Voir `bi/INTEGRATION.md` pour le contrat backend et la publication du rapport. Le PBIX original est fourni dans `bi/` et ne doit pas être servi publiquement. Cette intégration ne finalise pas les autres modules incomplets de la V3.
