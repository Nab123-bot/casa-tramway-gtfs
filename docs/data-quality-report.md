# Rapport de qualité GTFS — Casa Tramway

Généré automatiquement le `2026-12-26T16:39:34.413Z` par `server/scripts/import-gtfs.ts`.

## Volumes
| Entité | Nombre |
| --- | ---: |
| Lignes (`routes.txt`) | 6 |
| Arrêts (`stops.txt`) | 154 |
| Courses (`trips.txt`) | 36 |
| Horaires (`stop_times.txt`) | 906 |
| Services (`calendar.txt`) | 3 |
| Points de tracé (`shapes.txt`) | 4333 |
| Fréquences (`frequencies.txt`) | 231 |

## Validité du calendrier
- **Début** : 2026-05-31
- **Fin** : 2026-06-30

## Anomalies détectées
- **Arrêts orphelins** (absents de `stop_times.txt`) : **0**
- **Horaires > 24:00:00** : **0**
- **Arrêts sans coordonnées valides** : **0**
