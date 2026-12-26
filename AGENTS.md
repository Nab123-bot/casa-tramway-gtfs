# AGENTS.md — Règles du projet GTFS Casa Tramway

## Commandes principales
- `npm run import:gtfs` : importe les fichiers GTFS dans `server/data/processed/` et génère `docs/data-quality-report.md`
- `npm run dev` : lance l'API Express et le front Vite
- `npm run lint` : vérifie ESLint
- `npm test` : lance les tests Vitest
- `npm run build` : vérifie TypeScript (`tsc --noEmit`) et build Vite

## Structure
- `server/` : script d'import GTFS, utilitaires et API Express (rôle A)
- `src/api/` : types partagés, client HTTP et hooks `useRoutes`, `useStops`, `useDepartures` (rôle A)
- `src/features/stops/` : recherche, fiche arrêt, favoris (rôle B)
- `src/features/map/` : carte react-leaflet (rôle C)
- `src/features/lines/` : fiches lignes et graphiques Recharts (rôle D)

## Interdits absolus
- Aucun fichier `.js` ou `.jsx` hors configuration
- Aucun `any` sans justification en commentaire
- Aucun `console.log` dans le code rendu
- **Pas de `fetch` direct hors `src/api/`** (B, C et D utilisent uniquement les hooks de `src/api/`)
- **Pas de modification du contrat d'API** sans issue validée par les 4 membres
- Aucune fusion directe sur `main` ; toute PR doit avoir un plan dans `docs/plans/`