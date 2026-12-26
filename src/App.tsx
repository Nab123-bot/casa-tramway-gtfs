import { useState } from 'react';
import { useDepartures, useRoutes, useRouteShapes, useStops } from './api/hooks';
import { QualityPanel } from './components/QualityPanel';
import { TramMap } from './components/TramMap';
import './App.css';

function getCurrentDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function getCurrentTime(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export default function App() {
  const [selectedRouteId, setSelectedRouteId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedStopId, setSelectedStopId] = useState<string | undefined>(undefined);
  const [selectedDate, setSelectedDate] = useState<string>(getCurrentDate);
  const [selectedTime, setSelectedTime] = useState<string>(getCurrentTime);

  const routesState = useRoutes();
  const stopsState = useStops(searchQuery, selectedRouteId || undefined);
  const shapesState = useRouteShapes(selectedRouteId || undefined);
  const departuresState = useDepartures(selectedStopId, {
    date: selectedDate || undefined,
    time: selectedTime || undefined,
    limit: 15,
  });

  const handleResetToNow = () => {
    setSelectedDate(getCurrentDate());
    setSelectedTime(getCurrentTime());
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <h1>Casa Tramway GTFS</h1>
        <p>Carte interactive, recherche d’arrêts et prochains départs</p>
      </header>

      <section className="panel map-panel">
        <TramMap
          routes={routesState.data ?? []}
          stops={stopsState.data ?? []}
          shapes={shapesState.data ?? []}
          selectedStopId={selectedStopId}
          selectedRouteId={selectedRouteId || undefined}
          onSelectStop={setSelectedStopId}
        />
      </section>

      <main className="app-grid">
        <section className="panel">
          <h2>Lignes</h2>
          {routesState.isLoading && <p className="state">Chargement des lignes…</p>}
          {routesState.error && (
            <p className="state error">
              Erreur : {routesState.error}{' '}
              <button type="button" onClick={routesState.refetch}>
                Réessayer
              </button>
            </p>
          )}
          {routesState.isEmpty && <p className="state">Aucune ligne disponible.</p>}

          {routesState.data && routesState.data.length > 0 && (
            <div className="routes-list">
              <button
                type="button"
                className={`route-chip ${selectedRouteId === '' ? 'active' : ''}`}
                onClick={() => setSelectedRouteId('')}
              >
                Toutes
              </button>
              {routesState.data.map((route) => {
                const isActive = selectedRouteId === route.id;
                return (
                  <button
                    key={route.id}
                    type="button"
                    className={`route-chip ${isActive ? 'active' : ''}`}
                    style={{
                      backgroundColor: isActive ? route.color : '#ffffff',
                      borderColor: route.color,
                      color: isActive ? route.textColor : route.color,
                    }}
                    onClick={() => setSelectedRouteId(isActive ? '' : route.id)}
                  >
                    {route.shortName}
                  </button>
                );
              })}
            </div>
          )}

          <h2>Arrêts</h2>
          <input
            type="search"
            className="search-input"
            placeholder="Rechercher un arrêt (ex. Nations Unies)…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />

          {stopsState.isLoading && <p className="state">Chargement des arrêts…</p>}
          {stopsState.error && (
            <p className="state error">
              Erreur : {stopsState.error}{' '}
              <button type="button" onClick={stopsState.refetch}>
                Réessayer
              </button>
            </p>
          )}
          {stopsState.isEmpty && (
            <p className="state">Aucun arrêt ne correspond à votre recherche.</p>
          )}

          {stopsState.data && stopsState.data.length > 0 && (
            <ul className="stops-list">
              {stopsState.data.map((stop) => {
                const isSelected = stop.id === selectedStopId;
                return (
                  <li key={stop.id}>
                    <button
                      type="button"
                      className={`stop-item ${isSelected ? 'selected' : ''}`}
                      onClick={() => setSelectedStopId(stop.id)}
                    >
                      <span className="stop-name">{stop.name}</span>
                      <span className="stop-routes">
                        {stop.routeIds.map((rid) => (
                          <span key={rid} className="badge">
                            {rid}
                          </span>
                        ))}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2>Prochains départs</h2>

          <div className="datetime-controls">
            <label className="dt-field">
              <span>Date</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
            </label>
            <label className="dt-field">
              <span>Heure</span>
              <input
                type="time"
                value={selectedTime}
                onChange={(e) => setSelectedTime(e.target.value)}
              />
            </label>
            <button type="button" className="btn-now" onClick={handleResetToNow}>
              Maintenant
            </button>
          </div>

          {!selectedStopId && (
            <p className="state">
              Clique sur un arrêt sur la carte ou dans la liste pour afficher ses prochains départs.
            </p>
          )}

          {selectedStopId && departuresState.isLoading && (
            <p className="state">Chargement des départs…</p>
          )}

          {selectedStopId && departuresState.error && (
            <p className="state error">
              Erreur : {departuresState.error}{' '}
              <button type="button" onClick={departuresState.refetch}>
                Réessayer
              </button>
            </p>
          )}

          {selectedStopId && departuresState.data && (
            <>
              <div className="departures-header">
                <h3>{departuresState.data.stop.name}</h3>
                <span className="ref-meta">
                  {departuresState.data.referenceDate} · {departuresState.data.referenceTime}
                </span>
              </div>

              {departuresState.data.isCalendarExpired && (
                <div className="warning-banner">
                  Calendrier GTFS expiré (valide du {departuresState.data.calendarValidFrom} au{' '}
                  {departuresState.data.calendarValidUntil}). Les horaires affichés sont indicatifs.
                </div>
              )}

              {departuresState.isEmpty ? (
                <p className="state">Aucun départ trouvé pour cet arrêt à cette heure.</p>
              ) : (
                <ul className="departures-list">
                  {departuresState.data.departures.map((dep, idx) => (
                    <li
                      key={`${dep.routeId}-${dep.departureSeconds}-${idx}`}
                      className="departure-row"
                    >
                      <span className="dep-line" style={{ backgroundColor: dep.routeColor }}>
                        {dep.routeShortName}
                      </span>
                      <div className="dep-info">
                        <span className="dep-headsign">
                          {dep.headsign || 'Direction non précisée'}
                        </span>
                        {dep.headwaySecs && (
                          <span className="dep-freq">
                            Toutes les {Math.round(dep.headwaySecs / 60)} min
                          </span>
                        )}
                      </div>
                      <div className="dep-time">
                        <strong>{dep.departureTime.slice(0, 5)}</strong>
                        <span>
                          {dep.waitMinutes <= 0 ? 'À quai' : `dans ${dep.waitMinutes} min`}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>
      </main>

      <QualityPanel />
    </div>
  );
}
