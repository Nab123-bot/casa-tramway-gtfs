export interface Route {
  id: string;
  shortName: string;
  longName: string;
  type: number;
  color: string;
  textColor: string;
  directions: string[];
}

export interface Stop {
  id: string;
  name: string;
  lat: number;
  lon: number;
  routeIds: string[];
}

export interface Departure {
  routeId: string;
  routeShortName: string;
  routeColor: string;
  headsign: string;
  directionId: number;
  departureTime: string;
  departureSeconds: number;
  headwaySecs: number | null;
  waitMinutes: number;
}

export interface DeparturesResponse {
  stop: Stop;
  referenceDate: string;
  referenceTime: string;
  isCalendarExpired: boolean;
  calendarValidFrom: string;
  calendarValidUntil: string;
  departures: Departure[];
}

export interface RouteShape {
  routeId: string;
  directionId: number;
  points: Array<{
    lat: number;
    lon: number;
    sequence: number;
  }>;
}

export interface DataQualityReport {
  calendarRange: {
    startDate: string;
    endDate: string;
  };
  [key: string]: unknown;
}

export interface ApiState<T> {
  data: T | null;
  isLoading: boolean;
  error: string | null;
  isEmpty: boolean;
  refetch: () => void;
}