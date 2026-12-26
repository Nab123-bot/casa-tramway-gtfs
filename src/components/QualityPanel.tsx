import { useState } from 'react';
import { useDataQuality } from '../api/hooks';

export function QualityPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const { data, isLoading, error, refetch } = useDataQuality();

  return (
    <section className="panel quality-panel">
      <button
        type="button"
        className="quality-toggle"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
      >
        <span>Qualité des données GTFS</span>
        <span className="quality-chevron">{isOpen ? '▲' : '▼'}</span>
      </button>

      {isOpen && (
        <div className="quality-body">
          {isLoading && <p className="state">Chargement du rapport…</p>}
          {error && (
            <p className="state error">
              Erreur : {error}{' '}
              <button type="button" onClick={refetch}>
                Réessayer
              </button>
            </p>
          )}

          {data && (
            <>
              <p className="ref-meta">
                Généré le {new Date(data.generatedAt).toLocaleString('fr-FR')} · Calendrier valide du{' '}
                <strong>{data.calendarRange.startDate}</strong> au{' '}
                <strong>{data.calendarRange.endDate}</strong>
              </p>

              <div className="quality-grid">
                <div className="quality-card">
                  <span>Lignes</span>
                  <strong>{data.counts.routes}</strong>
                </div>
                <div className="quality-card">
                  <span>Arrêts</span>
                  <strong>{data.counts.stops}</strong>
                </div>
                <div className="quality-card">
                  <span>Courses</span>
                  <strong>{data.counts.trips}</strong>
                </div>
                <div className="quality-card">
                  <span>Horaires</span>
                  <strong>{data.counts.stopTimes.toLocaleString('fr-FR')}</strong>
                </div>
                <div className="quality-card">
                  <span>Tracés</span>
                  <strong>{data.counts.shapes.toLocaleString('fr-FR')}</strong>
                </div>
                <div className="quality-card">
                  <span>Fréquences</span>
                  <strong>{data.counts.frequencies}</strong>
                </div>
              </div>

              <h3>Anomalies détectées</h3>
              <ul className="anomalies-list">
                <li>
                  Arrêts orphelins (absents de <code>stop_times.txt</code>) :{' '}
                  <strong>{data.anomalies.orphanStopsCount}</strong>
                </li>
                <li>
                  Horaires &gt; 24:00:00 :{' '}
                  <strong>{data.anomalies.afterMidnightStopTimesCount}</strong>
                </li>
                <li>
                  Arrêts sans coordonnées valides :{' '}
                  <strong>{data.anomalies.missingCoordinatesCount}</strong>
                </li>
              </ul>
            </>
          )}
        </div>
      )}
    </section>
  );
}
