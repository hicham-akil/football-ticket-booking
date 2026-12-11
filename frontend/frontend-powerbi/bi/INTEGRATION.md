# Intégration Power BI
Le PBIX original est conservé hors de public/ et src/. Ne pas le publier avec les assets web.
Publier le rapport dans un espace Power BI autorisé. Configurer une application Microsoft Entra et les permissions Power BI nécessaires, la capacité/licence adaptée et les sources de données/actualisations. Ne pas utiliser Publier sur le web.
Le backend Spring Boot doit implémenter GET /api/kpi/powerbi/embed, protégé par JWT et réservé à ADMIN et DIRECTION. Il doit générer un jeton Embed de lecture seule côté serveur, avec RLS si nécessaire, et renvoyer Cache-Control: no-store.
Réponse JSON attendue : {"reportId":"UUID du rapport","embedUrl":"https://app.powerbi.com/reportEmbed?reportId=...","embedToken":"jeton temporaire","expiration":"2027-01-01T12:00:00Z"}. Exemple de structure uniquement.
Ne jamais exposer de secret Entra dans VITE_* ni dans le navigateur. Le frontend renouvelle la configuration avant expiration. Le backend doit vérifier les droits indépendamment du routeur React.
Le rapport conserve ses sept pages et ses filtres natifs. Le fichier contient des visuels sur la première page; les six autres pages sont présentes mais sans conteneurs de visuels dans Report/Layout.
Les données ne sont pas automatiquement connectées à Spring Boot : configurer les sources et le rafraîchissement dans Power BI Service.
