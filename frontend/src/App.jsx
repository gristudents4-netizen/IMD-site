import { useState } from 'react';

const navItems = ['Dashboard', 'Stations', 'Alerts', 'Reports', 'Upload'];
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

function App() {
  const [fileName, setFileName] = useState('');
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState(null);
  const [stations, setStations] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [qcBreakdown, setQcBreakdown] = useState(null);
  const [error, setError] = useState('');
  const [activeView, setActiveView] = useState('Dashboard');

  const handleUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setFileName(file.name);
    setError('');
    setActiveView('Dashboard');

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch(`${API_BASE_URL}/api/upload/csv`, {
        method: 'POST',
        body: formData,
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || 'Upload failed');
      }
      const data = await response.json();
      setSummary(data.summary);
      setStations(data.stations_data || []);
      setAlerts(data.alerts || []);
      setQcBreakdown(data.qc_breakdown || null);
    } catch (err) {
      setError(err.message || 'Upload failed');
    } finally {
      setLoading(false);
    }
  };

  const statusBadge = (status) => {
    if (status === 'degraded') return { label: 'Degraded', color: '#b45309', bg: '#fffbeb' };
    if (status === 'offline') return { label: 'Offline', color: '#b91c1c', bg: '#fef2f2' };
    return { label: 'Online', color: '#047857', bg: '#ecfdf5' };
  };

  const renderDashboard = () => (
    <>
      {summary ? (
        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16, marginBottom: 20 }}>
          {[
            { label: 'Total Stations', value: summary.total_stations, bg: '#f4f7f4' },
            { label: 'Online', value: summary.online, bg: '#ecfdf5' },
            { label: 'Degraded', value: summary.degraded, bg: '#fffbeb' },
            { label: 'Offline', value: summary.offline, bg: '#fef2f2' },
          ].map((card) => (
            <div key={card.label} style={{ background: card.bg, borderRadius: 14, padding: 16, border: '1px solid #e0e7e0' }}>
              <div style={{ fontSize: 13, color: '#6b8a6b' }}>{card.label}</div>
              <div style={{ fontSize: 30, fontWeight: 700, marginTop: 6 }}>{card.value}</div>
            </div>
          ))}
        </section>
      ) : (
        <section style={{ background: '#fff', borderRadius: 16, border: '1px solid #dfe7df', padding: 18, marginBottom: 20 }}>
          <h2 style={{ marginBottom: 8 }}>No upload yet</h2>
          <p style={{ margin: 0, color: '#5d7f54' }}>Upload a CSV from the sidebar or the header button to populate the dashboard with station, alert, and QC information.</p>
        </section>
      )}

      {qcBreakdown ? (
        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16, marginBottom: 20 }}>
          <div style={{ background: '#f8fafc', borderRadius: 14, padding: 16, border: '1px solid #e0e7e0' }}>
            <div style={{ fontSize: 13, color: '#6b8a6b' }}>QC Alerts</div>
            <div style={{ fontSize: 30, fontWeight: 700, marginTop: 6 }}>{qcBreakdown.total_alerts}</div>
          </div>
          <div style={{ background: '#f8fafc', borderRadius: 14, padding: 16, border: '1px solid #e0e7e0' }}>
            <div style={{ fontSize: 13, color: '#6b8a6b' }}>Out-of-Range</div>
            <div style={{ fontSize: 30, fontWeight: 700, marginTop: 6 }}>{qcBreakdown.out_of_range}</div>
          </div>
          <div style={{ background: '#f8fafc', borderRadius: 14, padding: 16, border: '1px solid #e0e7e0' }}>
            <div style={{ fontSize: 13, color: '#6b8a6b' }}>Missing Data</div>
            <div style={{ fontSize: 30, fontWeight: 700, marginTop: 6 }}>{qcBreakdown.data_not_received ?? 0}</div>
          </div>
          <div style={{ background: '#f8fafc', borderRadius: 14, padding: 16, border: '1px solid #e0e7e0' }}>
            <div style={{ fontSize: 13, color: '#6b8a6b' }}>Sensor Faults</div>
            <div style={{ fontSize: 30, fontWeight: 700, marginTop: 6 }}>{qcBreakdown.malfunctioning_sensor ?? 0}</div>
          </div>
        </section>
      ) : null}

      <section style={{ display: 'grid', gap: 20, gridTemplateColumns: '1.25fr 0.75fr' }}>
        <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #dfe7df', padding: 18 }}>
          <h2 style={{ marginBottom: 12 }}>Management View • Station Health</h2>
          <div style={{ display: 'grid', gap: 12 }}>
            {stations.length === 0 ? (
              <div style={{ color: '#6b8a6b' }}>Upload a CSV to populate the station list.</div>
            ) : stations.map((station) => {
              const badge = statusBadge(station.status);
              return (
                <div key={station.station_code} style={{ border: '1px solid #e8ede8', borderRadius: 12, padding: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <strong>{station.station_name}</strong>
                    <span style={{ background: badge.bg, color: badge.color, padding: '4px 8px', borderRadius: 999, fontSize: 12, fontWeight: 600 }}>{badge.label}</span>
                  </div>
                  <div style={{ marginTop: 6, color: '#5d7f54', fontSize: 13 }}>{station.station_code} • {station.district} • {station.type}</div>
                  <div style={{ marginTop: 6, color: '#6b8a6b', fontSize: 12 }}>Last seen: {station.last_seen || 'Not provided'}</div>
                  <div style={{ marginTop: 8, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))', gap: 8 }}>
                    {Object.entries(station.sensor_summary || {}).slice(0, 4).map(([key, value]) => (
                      <div key={key} style={{ background: '#f8fafc', borderRadius: 8, padding: 8 }}>
                        <div style={{ fontSize: 11, color: '#6b8a6b' }}>{key}</div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{value}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{ marginTop: 10, display: 'grid', gap: 8 }}>
                    {(station.degradation_reasons || []).length > 0 ? (
                      <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 10, padding: 10 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: '#9a2c00', marginBottom: 6 }}>Reason for degradation</div>
                        <ul style={{ margin: 0, paddingLeft: 16, color: '#7c2d12' }}>
                          {station.degradation_reasons.map((reason) => <li key={reason}>{reason}</li>)}
                        </ul>
                      </div>
                    ) : null}
                    <div style={{ background: '#f8fafc', borderRadius: 10, padding: 10 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 6 }}>Sensor status health</div>
                      <div style={{ display: 'grid', gap: 6 }}>
                        {Object.entries(station.sensor_health || {}).map(([sensor, health]) => (
                          <div key={sensor} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 12 }}>
                            <span>{sensor}</span>
                            <span style={{ padding: '3px 8px', borderRadius: 999, background: health.status === 'warning' ? '#fde68a' : '#dcfce7', color: health.status === 'warning' ? '#92400e' : '#166534', fontWeight: 600 }}>
                              {health.status === 'warning' ? 'Warning' : 'Healthy'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #dfe7df', padding: 18 }}>
          <h2 style={{ marginBottom: 12 }}>QC Alerts</h2>
          <div style={{ display: 'grid', gap: 12 }}>
            {alerts.length === 0 ? <div style={{ color: '#6b8a6b' }}>No QC alerts have been generated from the uploaded data yet.</div> : alerts.map((alert, index) => (
              <div key={index} style={{ border: '1px solid #e8ede8', borderRadius: 12, padding: 12 }}>
                <div style={{ fontWeight: 600 }}>{alert.sensor}</div>
                <div style={{ marginTop: 4, color: '#5d7f54', fontSize: 13 }}>{alert.message}</div>
                <div style={{ marginTop: 6, color: '#6b8a6b', fontSize: 12 }}>{alert.rule} • {alert.severity}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );

  const renderStations = () => (
    <section style={{ background: '#fff', borderRadius: 16, border: '1px solid #dfe7df', padding: 18 }}>
      <h2 style={{ marginBottom: 12 }}>Station Inventory</h2>
      <p style={{ marginTop: -4, marginBottom: 14, color: '#5d7f54' }}>Review each station from the uploaded CSV and inspect its current status.</p>
      <div style={{ display: 'grid', gap: 12 }}>
        {stations.length === 0 ? (
          <div style={{ color: '#6b8a6b' }}>No stations available yet. Upload a CSV to populate this section.</div>
        ) : stations.map((station) => {
          const badge = statusBadge(station.status);
          return (
            <div key={station.station_code} style={{ border: '1px solid #e8ede8', borderRadius: 12, padding: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <strong>{station.station_name}</strong>
                <span style={{ background: badge.bg, color: badge.color, padding: '4px 8px', borderRadius: 999, fontSize: 12, fontWeight: 600 }}>{badge.label}</span>
              </div>
              <div style={{ marginTop: 6, color: '#5d7f54', fontSize: 13 }}>{station.station_code} • {station.district} • {station.type}</div>
              <div style={{ marginTop: 6, color: '#6b8a6b', fontSize: 12 }}>Last seen: {station.last_seen || 'Not provided'}</div>
              <div style={{ marginTop: 8, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))', gap: 8 }}>
                {Object.entries(station.sensor_summary || {}).slice(0, 4).map(([key, value]) => (
                  <div key={key} style={{ background: '#f8fafc', borderRadius: 8, padding: 8 }}>
                    <div style={{ fontSize: 11, color: '#6b8a6b' }}>{key}</div>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{value}</div>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 10, display: 'grid', gap: 8 }}>
                {(station.degradation_reasons || []).length > 0 ? (
                  <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 10, padding: 10 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#9a2c00', marginBottom: 6 }}>Reason for degradation</div>
                    <ul style={{ margin: 0, paddingLeft: 16, color: '#7c2d12' }}>
                      {station.degradation_reasons.map((reason) => <li key={reason}>{reason}</li>)}
                    </ul>
                  </div>
                ) : (
                  <div style={{ background: '#ecfdf5', color: '#166534', borderRadius: 10, padding: 10, fontSize: 12 }}>No degradation issues reported for this station.</div>
                )}
                <div style={{ background: '#f8fafc', borderRadius: 10, padding: 10 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 6 }}>Sensor health</div>
                  <div style={{ display: 'grid', gap: 6 }}>
                    {Object.entries(station.sensor_health || {}).map(([sensor, health]) => (
                      <div key={sensor} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 12 }}>
                        <span>{sensor}</span>
                        <span style={{ padding: '3px 8px', borderRadius: 999, background: health.status === 'warning' ? '#fde68a' : '#dcfce7', color: health.status === 'warning' ? '#92400e' : '#166534', fontWeight: 600 }}>
                          {health.status === 'warning' ? 'Warning' : 'Healthy'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );

  const renderAlerts = () => (
    <section style={{ background: '#fff', borderRadius: 16, border: '1px solid #dfe7df', padding: 18 }}>
      <h2 style={{ marginBottom: 12 }}>QC Alert Stream</h2>
      <p style={{ marginTop: -4, marginBottom: 14, color: '#5d7f54' }}>Investigate problems raised by the uploaded station data.</p>
      <div style={{ display: 'grid', gap: 12 }}>
        {alerts.length === 0 ? <div style={{ color: '#6b8a6b' }}>No alerts available yet. Upload a CSV to generate QC alerts.</div> : alerts.map((alert, index) => (
          <div key={index} style={{ border: '1px solid #e8ede8', borderRadius: 12, padding: 12 }}>
            <div style={{ fontWeight: 600 }}>{alert.sensor}</div>
            <div style={{ marginTop: 4, color: '#5d7f54', fontSize: 13 }}>{alert.message}</div>
            <div style={{ marginTop: 6, color: '#6b8a6b', fontSize: 12 }}>{alert.rule} • {alert.severity}</div>
          </div>
        ))}
      </div>
    </section>
  );

  const renderReports = () => (
    <section style={{ display: 'grid', gap: 16 }}>
      <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #dfe7df', padding: 18 }}>
        <h2 style={{ marginBottom: 8 }}>Reports</h2>
        <p style={{ margin: 0, color: '#5d7f54' }}>Summaries and QC metrics are generated from the last uploaded CSV.</p>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
        <div style={{ background: '#f8fafc', borderRadius: 14, padding: 16, border: '1px solid #e0e7e0' }}>
          <div style={{ fontSize: 13, color: '#6b8a6b' }}>QC Alerts</div>
          <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>{qcBreakdown?.total_alerts ?? 0}</div>
        </div>
        <div style={{ background: '#f8fafc', borderRadius: 14, padding: 16, border: '1px solid #e0e7e0' }}>
          <div style={{ fontSize: 13, color: '#6b8a6b' }}>Out-of-Range</div>
          <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>{qcBreakdown?.out_of_range ?? 0}</div>
        </div>
        <div style={{ background: '#f8fafc', borderRadius: 14, padding: 16, border: '1px solid #e0e7e0' }}>
          <div style={{ fontSize: 13, color: '#6b8a6b' }}>Battery Alerts</div>
          <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>{qcBreakdown?.battery_alerts ?? 0}</div>
        </div>
        <div style={{ background: '#f8fafc', borderRadius: 14, padding: 16, border: '1px solid #e0e7e0' }}>
          <div style={{ fontSize: 13, color: '#6b8a6b' }}>Missing Data</div>
          <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>{qcBreakdown?.data_not_received ?? 0}</div>
        </div>
        <div style={{ background: '#f8fafc', borderRadius: 14, padding: 16, border: '1px solid #e0e7e0' }}>
          <div style={{ fontSize: 13, color: '#6b8a6b' }}>Sensor Faults</div>
          <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>{qcBreakdown?.malfunctioning_sensor ?? 0}</div>
        </div>
      </div>
      <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #dfe7df', padding: 18 }}>
        <h3 style={{ marginBottom: 12 }}>Station QC Report</h3>
        <div style={{ display: 'grid', gap: 12 }}>
          {stations.length === 0 ? (
            <div style={{ color: '#6b8a6b' }}>Upload a CSV to see station-level QC reporting.</div>
          ) : stations.map((station) => {
            const badge = statusBadge(station.status);
            return (
              <div key={station.station_code} style={{ border: '1px solid #e8ede8', borderRadius: 12, padding: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                  <strong>{station.station_name}</strong>
                  <span style={{ background: badge.bg, color: badge.color, padding: '4px 8px', borderRadius: 999, fontSize: 12, fontWeight: 600 }}>{badge.label}</span>
                </div>
                <div style={{ marginTop: 6, color: '#5d7f54', fontSize: 13 }}>{station.station_code} • {station.district} • {station.type}</div>
                <div style={{ marginTop: 8, display: 'grid', gap: 8 }}>
                  {(station.degradation_reasons || []).length > 0 ? (
                    <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 10, padding: 10 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#9a2c00', marginBottom: 6 }}>Reasons</div>
                      <ul style={{ margin: 0, paddingLeft: 16, color: '#7c2d12' }}>
                        {station.degradation_reasons.map((reason) => <li key={reason}>{reason}</li>)}
                      </ul>
                    </div>
                  ) : null}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))', gap: 8 }}>
                    {Object.entries(station.sensor_health || {}).map(([sensor, health]) => (
                      <div key={sensor} style={{ background: '#f8fafc', borderRadius: 8, padding: 8 }}>
                        <div style={{ fontSize: 11, color: '#6b8a6b' }}>{sensor}</div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{health.value ?? '—'}</div>
                        <div style={{ fontSize: 11, color: health.status === 'warning' ? '#92400e' : '#166534', marginTop: 2 }}>{health.status === 'warning' ? 'Warning' : 'Healthy'}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );

  const renderUpload = () => (
    <section style={{ background: '#fff', borderRadius: 16, border: '1px solid #dfe7df', padding: 18 }}>
      <h2 style={{ marginBottom: 8 }}>Upload Workflow</h2>
      <p style={{ marginTop: 0, color: '#5d7f54' }}>Use the upload control above to send a CSV that becomes the only source of truth for the portal.</p>
      <div style={{ marginTop: 16, padding: 14, borderRadius: 12, background: '#f8fafc', border: '1px solid #e0e7e0' }}>
        <strong>Current file:</strong> {fileName || 'No file uploaded yet'}
      </div>
    </section>
  );

  const renderContent = () => {
    switch (activeView) {
      case 'Stations':
        return renderStations();
      case 'Alerts':
        return renderAlerts();
      case 'Reports':
        return renderReports();
      case 'Upload':
        return renderUpload();
      default:
        return renderDashboard();
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#eef2f0', color: '#1c2b1c', fontFamily: 'DM Sans, Inter, sans-serif' }}>
      <div style={{ display: 'flex', minHeight: '100vh' }}>
        <aside style={{ width: 250, background: '#3b5530', color: 'rgba(255,255,255,0.92)', padding: '24px 18px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
            <div style={{ width: 48, height: 48, borderRadius: 12, background: 'rgba(255,255,255,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>IMD</div>
            <div>
              <div style={{ fontWeight: 700 }}>IMD TN Portal</div>
              <div style={{ fontSize: 12, opacity: 0.75 }}>Weather Station QC</div>
            </div>
          </div>
          {navItems.map((item) => {
            const isActive = item === activeView;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setActiveView(item)}
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  cursor: 'pointer',
                  background: isActive ? 'rgba(255,255,255,0.16)' : 'transparent',
                  border: 'none',
                  color: 'inherit',
                  textAlign: 'left',
                  fontWeight: isActive ? 700 : 500,
                }}
              >
                {item}
              </button>
            );
          })}
          <div style={{ marginTop: 'auto', borderTop: '1px solid rgba(255,255,255,0.14)', paddingTop: 14, fontSize: 13, opacity: 0.78 }}>
            CSV is the only data source.
          </div>
        </aside>

        <main style={{ flex: 1, padding: 24 }}>
          <header style={{ background: '#ffffff', border: '1px solid #dfe7df', borderRadius: 16, padding: 20, boxShadow: '0 8px 24px rgba(0,0,0,0.04)', marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.16em', color: '#6b8a6b' }}>Tamil Nadu & Puducherry</div>
                <h1 style={{ fontSize: 28, marginTop: 4 }}>IMD TN Weather Station Portal</h1>
                <p style={{ marginTop: 6, color: '#5d7f54' }}>All stations, readings, alerts, and reports are derived from uploaded CSV data only.</p>
                <div style={{ marginTop: 12, padding: '10px 12px', borderRadius: 12, background: '#e8f4fd', border: '1px solid #cfe6f7', color: '#15558a', fontWeight: 600 }}>
                  LIVE QC DASHBOARD • Upload a CSV to view stations, alerts, sensor summaries, and quality checks.
                </div>
              </div>
              <label style={{ background: '#4a6741', color: '#fff', padding: '10px 14px', borderRadius: 10, cursor: 'pointer', fontWeight: 600 }}>
                <input type="file" accept=".csv" onChange={handleUpload} style={{ display: 'none' }} />
                Upload CSV
              </label>
            </div>
            {fileName ? <div style={{ marginTop: 12, color: '#3a5432' }}>Loaded: {fileName}</div> : null}
            {loading ? <div style={{ marginTop: 12, color: '#1a6fa8' }}>Uploading and processing CSV...</div> : null}
            {error ? <div style={{ marginTop: 12, color: '#c62828' }}>{error}</div> : null}
          </header>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 20 }}>
            {navItems.map((item) => {
              const isActive = item === activeView;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setActiveView(item)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 999,
                    border: isActive ? '1px solid #4a6741' : '1px solid #dfe7df',
                    background: isActive ? '#4a6741' : '#fff',
                    color: isActive ? '#fff' : '#3d4a3d',
                    cursor: 'pointer',
                    fontWeight: 600,
                  }}
                >
                  {item}
                </button>
              );
            })}
          </div>

          {renderContent()}
        </main>
      </div>
    </div>
  );
}

export default App;
