import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { type Request, type Response } from 'express';
import type {
  DataQualityReport,
  Departure,
  DeparturesResponse,
  Route,
  RouteShape,
  Stop,
} from '../src/api/types';
import {
  formatSecondsToGtfsTime,
  getWeekdayKey,
  parseGtfsTimeToSeconds,
  toGtfsDate,
} from './src/gtfsUtils';

interface RawRoute {
  route_id: string;
  route_short_name: string;
  route_long_name: string;
  route_type: string;
  route_color?: string;
  route_text_color?: string;
}

interface RawStop {
  stop_id: string;
  stop_name: string;
  stop_lat: string;
  stop_lon: string;
}

interface RawTrip {
  trip_id: string;
  route_id: string;
  service_id: string;
  trip_headsign?: string;
  direction_id?: string;
  shape_id?: string;
}

interface RawStopTime {
  trip_id: string;
  arrival_time: string;
  departure_time: string;
  stop_id: string;
  stop_sequence: string;
}

interface RawCalendar {
  service_id: string;
  monday: string;
  tuesday: string;
  wednesday: string;
  thursday: string;
  friday: string;
  saturday: string;
  sunday: string;
  start_date: string;
  end_date: string;
}

interface RawShape {
  shape_id: string;
  shape_pt_lat: string;
  shape_pt_lon: string;
  shape_pt_sequence: string;
}

interface RawFrequency {
  trip_id: string;
  start_time: string;
  end_time: string;
  headway_secs: string;
}

interface ProcessedGtfs {
  routes: RawRoute[];
  stops: RawStop[];
  trips: RawTrip[];
  stopTimes: RawStopTime[];
  calendar: RawCalendar[];
  shapes: RawShape[];
  frequencies: RawFrequency[];
  quality: DataQualityReport;
}

const DATA_PATH = path.resolve('server/data/processed/gtfs.json');
if (!fs.existsSync(DATA_PATH)) {
  throw new Error(
    `Fichier manquant : ${DATA_PATH}. Lance d'abord "npm run import:gtfs".`
  );
}

const raw = JSON.parse(fs.readFileSync(DATA_PATH, 'utf-8')) as ProcessedGtfs;
const getSingleParam = (value: string | string[] | undefined): string =>
  Array.isArray(value) ? (value[0] ?? '') : (value ?? '');


// Indexation en mémoire pour des réponses rapides
const routesById = new Map(raw.routes.map((r) => [r.route_id, r]));
const tripsById = new Map(raw.trips.map((t) => [t.trip_id, t]));
const calendarById = new Map(raw.calendar.map((c) => [c.service_id, c]));

const frequenciesByTrip = new Map<string, RawFrequency[]>();
for (const freq of raw.frequencies) {
  const list = frequenciesByTrip.get(freq.trip_id) ?? [];
  list.push(freq);
  frequenciesByTrip.set(freq.trip_id, list);
}

// Temps de départ du premier arrêt de chaque trip (pour calculer les offsets avec frequencies.txt)
const tripFirstDepartureSec = new Map<string, number>();
const stopTimesByStop = new Map<string, RawStopTime[]>();

for (const st of raw.stopTimes) {
  const list = stopTimesByStop.get(st.stop_id) ?? [];
  list.push(st);
  stopTimesByStop.set(st.stop_id, list);

  const depSec = parseGtfsTimeToSeconds(st.departure_time);
  const currentMin = tripFirstDepartureSec.get(st.trip_id);
  if (currentMin === undefined || depSec < currentMin) {
    tripFirstDepartureSec.set(st.trip_id, depSec);
  }
}

// Association stop_id -> route_ids
const stopRouteIds = new Map<string, Set<string>>();
const routeDirections = new Map<string, Set<string>>();

for (const trip of raw.trips) {
  if (trip.trip_headsign) {
    const dirs = routeDirections.get(trip.route_id) ?? new Set<string>();
    dirs.add(trip.trip_headsign);
    routeDirections.set(trip.route_id, dirs);
  }
}

for (const st of raw.stopTimes) {
  const trip = tripsById.get(st.trip_id);
  if (!trip) continue;
  const set = stopRouteIds.get(st.stop_id) ?? new Set<string>();
  set.add(trip.route_id);
  stopRouteIds.set(st.stop_id, set);
}

const routes: Route[] = raw.routes.map((r) => ({
  id: r.route_id,
  shortName: r.route_short_name || r.route_id,
  longName: r.route_long_name || r.route_short_name,
  type: Number(r.route_type),
  color: r.route_color ? `#${r.route_color.replace('#', '')}` : '#0055A4',
  textColor: r.route_text_color ? `#${r.route_text_color.replace('#', '')}` : '#FFFFFF',
  directions: Array.from(routeDirections.get(r.route_id) ?? []),
}));

const stops: Stop[] = raw.stops.map((s) => ({
  id: s.stop_id,
  name: s.stop_name,
  lat: Number(s.stop_lat),
  lon: Number(s.stop_lon),
  routeIds: Array.from(stopRouteIds.get(s.stop_id) ?? []),
}));
const stopsById = new Map(stops.map((s) => [s.id, s]));

// Regroupement des shapes par shape_id
const shapesById = new Map<string, { lat: number; lon: number; sequence: number }[]>();
for (const sh of raw.shapes) {
  const list = shapesById.get(sh.shape_id) ?? [];
  list.push({
    lat: Number(sh.shape_pt_lat),
    lon: Number(sh.shape_pt_lon),
    sequence: Number(sh.shape_pt_sequence),
  });
  shapesById.set(sh.shape_id, list);
}
for (const list of shapesById.values()) {
  list.sort((a, b) => a.sequence - b.sequence);
}

function isServiceActiveOnDate(serviceId: string, isoDate: string): boolean {
  const cal = calendarById.get(serviceId);
  if (!cal) return true;
  const gtfsDate = toGtfsDate(isoDate);
  if (gtfsDate < cal.start_date || gtfsDate > cal.end_date) return false;
  const weekdayKey = getWeekdayKey(isoDate);
  switch (weekdayKey) {
    case 'monday':
      return cal.monday === '1';
    case 'tuesday':
      return cal.tuesday === '1';
    case 'wednesday':
      return cal.wednesday === '1';
    case 'thursday':
      return cal.thursday === '1';
    case 'friday':
      return cal.friday === '1';
    case 'saturday':
      return cal.saturday === '1';
    case 'sunday':
      return cal.sunday === '1';
    default:
      return false;
  }
}

const app = express();
app.use(cors());
app.use(express.json());

// GET /api/routes
app.get('/api/routes', (_req: Request, res: Response) => {
  res.json(routes);
});

// GET /api/routes/:id/shape
app.get('/api/routes/:id/shape', (req: Request, res: Response) => {
  const routeId = getSingleParam(req.params.id);
  if (!routesById.has(routeId)) {
    res.status(404).json({ error: `Ligne "${routeId}" introuvable` });
    return;
  }

  const seenShapes = new Set<string>();
  const result: RouteShape[] = [];

  for (const trip of raw.trips) {
    if (trip.route_id !== routeId || !trip.shape_id || seenShapes.has(trip.shape_id)) {
      continue;
    }
    const points = shapesById.get(trip.shape_id);
    if (!points || points.length === 0) continue;

    seenShapes.add(trip.shape_id);
    result.push({
      routeId,
      directionId: Number(trip.direction_id ?? 0),
      points,
    });
  }

  res.json(result);
});

// GET /api/stops?q=&routeId=
app.get('/api/stops', (req: Request, res: Response) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const routeId = typeof req.query.routeId === 'string' ? req.query.routeId.trim() : '';

  let filtered = stops;
  if (query) {
    filtered = filtered.filter((s) => s.name.toLowerCase().includes(query));
  }
  if (routeId) {
    filtered = filtered.filter((s) => s.routeIds.includes(routeId));
  }

  res.json(filtered);
});

// GET /api/stops/:id/departures?date=YYYY-MM-DD&time=HH:MM&limit=15
app.get('/api/stops/:id/departures', (req: Request, res: Response) => {
  const stopId = getSingleParam(req.params.id);
  const stop = stopsById.get(stopId);
  if (!stop) {
    res.status(404).json({ error: `Arrêt "${stopId}" introuvable` });
    return;
  }

  const now = new Date();
  const defaultDate = now.toISOString().slice(0, 10);
  const defaultTime = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}:00`;

  const referenceDate =
    typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
      ? req.query.date
      : defaultDate;

  const rawTime =
    typeof req.query.time === 'string' && /^\d{1,2}:\d{2}(:\d{2})?$/.test(req.query.time)
      ? req.query.time
      : defaultTime;

  const limitParam = Number(req.query.limit ?? 15);
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 100) : 15;

  const refSeconds = parseGtfsTimeToSeconds(rawTime);
  const referenceTime = formatSecondsToGtfsTime(refSeconds);

  const { startDate: calendarValidFrom, endDate: calendarValidUntil } = raw.quality.calendarRange;
  const isCalendarExpired =
    calendarValidUntil !== 'N/A' && referenceDate > calendarValidUntil;

  const stopTimes = stopTimesByStop.get(stopId) ?? [];
  const departures: Departure[] = [];

  for (const st of stopTimes) {
    const trip = tripsById.get(st.trip_id);
    if (!trip) continue;

    // Si le calendrier est encore valide, on filtre par jour de service
    if (!isCalendarExpired && !isServiceActiveOnDate(trip.service_id, referenceDate)) {
      continue;
    }

    const route = routesById.get(trip.route_id);
    if (!route) continue;

    const baseDepSec = parseGtfsTimeToSeconds(st.departure_time);
    const freqs = frequenciesByTrip.get(trip.trip_id);

    if (freqs && freqs.length > 0) {
      const tripStartSec = tripFirstDepartureSec.get(trip.trip_id) ?? baseDepSec;
      const offsetSec = Math.max(0, baseDepSec - tripStartSec);

      for (const freq of freqs) {
        const startSec = parseGtfsTimeToSeconds(freq.start_time);
        const endSec = parseGtfsTimeToSeconds(freq.end_time);
        const headwaySecs = Number(freq.headway_secs);
        if (!headwaySecs || headwaySecs <= 0) continue;

        let count = 0;
        for (let t = startSec; t < endSec && count < 10; t += headwaySecs) {
          const arrivalAtStopSec = t + offsetSec;
          if (arrivalAtStopSec < refSeconds) continue;

          departures.push({
            routeId: route.route_id,
            routeShortName: route.route_short_name || route.route_id,
            routeColor: route.route_color
              ? `#${route.route_color.replace('#', '')}`
              : '#0055A4',
            headsign: trip.trip_headsign ?? '',
            directionId: Number(trip.direction_id ?? 0),
            departureTime: formatSecondsToGtfsTime(arrivalAtStopSec),
            departureSeconds: arrivalAtStopSec,
            headwaySecs,
            waitMinutes: Math.round((arrivalAtStopSec - refSeconds) / 60),
          });
          count++;
        }
      }
    } else if (baseDepSec >= refSeconds) {
      departures.push({
        routeId: route.route_id,
        routeShortName: route.route_short_name || route.route_id,
        routeColor: route.route_color ? `#${route.route_color.replace('#', '')}` : '#0055A4',
        headsign: trip.trip_headsign ?? '',
        directionId: Number(trip.direction_id ?? 0),
        departureTime: formatSecondsToGtfsTime(baseDepSec),
        departureSeconds: baseDepSec,
        headwaySecs: null,
        waitMinutes: Math.round((baseDepSec - refSeconds) / 60),
      });
    }
  }

  departures.sort((a, b) => a.departureSeconds - b.departureSeconds);

  const response: DeparturesResponse = {
    stop,
    referenceDate,
    referenceTime,
    isCalendarExpired,
    calendarValidFrom,
    calendarValidUntil,
    departures: departures.slice(0, limit),
  };

  res.json(response);
});

// GET /api/meta/quality
app.get('/api/meta/quality', (_req: Request, res: Response) => {
  res.json(raw.quality);
});

const PORT = Number(process.env.PORT ?? 3001);
app.listen(PORT, () => {
  process.stdout.write(`API Casa Tramway prête sur http://localhost:${PORT}\n`);
});