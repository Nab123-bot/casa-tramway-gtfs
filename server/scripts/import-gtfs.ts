import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'csv-parse/sync';
import { DataQualityReport } from '../../src/api/types';
import { fromGtfsDate, parseGtfsTimeToSeconds } from '../src/gtfsUtils';

const GTFS_DIR = path.resolve('server/data/gtfs');
const OUT_DIR = path.resolve('server/data/processed');
const REPORT_PATH = path.resolve('docs/data-quality-report.md');

function readCsv<T extends Record<string, string>>(filename: string, required = true): T[] {
  const filePath = path.join(GTFS_DIR, filename);
  if (!fs.existsSync(filePath)) {
    if (required) throw new Error(`Fichier GTFS manquant : ${filePath}`);
    return [];
  }
  const content = fs.readFileSync(filePath, 'utf-8');
  return parse(content, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    bom: true,
  }) as T[];
}

function main(): void {
  const routes = readCsv('routes.txt');
  const stops = readCsv('stops.txt');
  const trips = readCsv('trips.txt');
  const stopTimes = readCsv('stop_times.txt');
  const calendar = readCsv('calendar.txt');
  const shapes = readCsv('shapes.txt', false);
  const frequencies = readCsv('frequencies.txt', false);

  const usedStopIds = new Set(stopTimes.map((st) => st.stop_id));
  const orphanStops = stops.filter((s) => !usedStopIds.has(s.stop_id));

  const afterMidnight: Array<{ tripId: string; stopId: string; time: string }> = [];
  for (const st of stopTimes) {
    const depSec = parseGtfsTimeToSeconds(st.departure_time);
    if (depSec >= 86400) {
      afterMidnight.push({
        tripId: st.trip_id,
        stopId: st.stop_id,
        time: st.departure_time,
      });
    }
  }

  const missingCoords = stops.filter(
    (s) => !s.stop_lat || !s.stop_lon || Number.isNaN(Number(s.stop_lat))
  );

  const startDates = calendar.map((c) => c.start_date).sort();
  const endDates = calendar.map((c) => c.end_date).sort();
  const startDate = startDates[0] ? fromGtfsDate(startDates[0]) : 'N/A';
  const endDate = endDates.at(-1) ? fromGtfsDate(endDates.at(-1)!) : 'N/A';

  const quality: DataQualityReport = {
    generatedAt: new Date().toISOString(),
    counts: {
      routes: routes.length,
      stops: stops.length,
      trips: trips.length,
      stopTimes: stopTimes.length,
      calendarServices: calendar.length,
      shapes: shapes.length,
      frequencies: frequencies.length,
    },
    calendarRange: { startDate, endDate },
    anomalies: {
      orphanStopsCount: orphanStops.length,
      orphanStopsSample: orphanStops.slice(0, 10).map((s) => `${s.stop_id} (${s.stop_name})`),
      afterMidnightStopTimesCount: afterMidnight.length,
      afterMidnightSample: afterMidnight.slice(0, 10),
      missingCoordinatesCount: missingCoords.length,
    },
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(OUT_DIR, 'gtfs.json'),
    JSON.stringify({ routes, stops, trips, stopTimes, calendar, shapes, frequencies, quality }),
    'utf-8'
  );

  const md = `# Rapport de qualité GTFS — Casa Tramway

Généré automatiquement le \`${quality.generatedAt}\` par \`server/scripts/import-gtfs.ts\`.

## Volumes
| Entité | Nombre |
| --- | ---: |
| Lignes (\`routes.txt\`) | ${quality.counts.routes} |
| Arrêts (\`stops.txt\`) | ${quality.counts.stops} |
| Courses (\`trips.txt\`) | ${quality.counts.trips} |
| Horaires (\`stop_times.txt\`) | ${quality.counts.stopTimes} |
| Services (\`calendar.txt\`) | ${quality.counts.calendarServices} |
| Points de tracé (\`shapes.txt\`) | ${quality.counts.shapes} |
| Fréquences (\`frequencies.txt\`) | ${quality.counts.frequencies} |

## Validité du calendrier
- **Début** : ${quality.calendarRange.startDate}
- **Fin** : ${quality.calendarRange.endDate}

## Anomalies détectées
- **Arrêts orphelins** (absents de \`stop_times.txt\`) : **${quality.anomalies.orphanStopsCount}**
- **Horaires > 24:00:00** : **${quality.anomalies.afterMidnightStopTimesCount}**
- **Arrêts sans coordonnées valides** : **${quality.anomalies.missingCoordinatesCount}**
`;

  fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
  fs.writeFileSync(REPORT_PATH, md, 'utf-8');
}

main();
