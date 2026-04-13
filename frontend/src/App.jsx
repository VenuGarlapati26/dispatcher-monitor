import { useState, useEffect } from "react";

const API_BASE = "http://localhost:8003";

const STATUS_COLORS = {
  "COMPLETED":      { bg: "#dcfce7", text: "#16a34a", border: "#86efac" },
  "FAILED":         { bg: "#fee2e2", text: "#dc2626", border: "#fca5a5" },
  "RUNNING":        { bg: "#dbeafe", text: "#2563eb", border: "#93c5fd" },
  "QUEUED":         { bg: "#fef3c7", text: "#d97706", border: "#fcd34d" },
  "AUTO_RECOVERED": { bg: "#f3e8ff", text: "#9333ea", border: "#d8b4fe" },
};

function StatusBadge({ status }) {
  const c = STATUS_COLORS[status] || STATUS_COLORS["QUEUED"];
  return (
    <span style={{
      background: c.bg, color: c.text, border: `1px solid ${c.border}`,
      fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 4
    }}>{status}</span>
  );
}

function StatCard({ label, value, color, icon }) {
  return (
    <div style={{
      background: "#fff", borderRadius: 12, padding: "20px 24px",
      border: "1px solid #e5e7eb", boxShadow: "0 1px 3px rgba(0,0,0,0.07)"
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div style={{ fontSize: 13, color: "#6b7280", fontWeight: 500, marginBottom: 6 }}>{label}</div>
          <div style={{ fontSize: 32, fontWeight: 700, color: color || "#111827" }}>{value}</div>
        </div>
        {icon && <div style={{ fontSize: 28, opacity: 0.6 }}>{icon}</div>}
      </div>
    </div>
  );
}

export default function App() {
  const [dashboard, setDashboard] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [filterStatus, setFilterStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [isMonitoring, setIsMonitoring] = useState(false);

  useEffect(() => {
    fetchDashboard();
    fetchJobs();
    fetchAlerts();
    const interval = setInterval(() => {
      fetchDashboard();
      fetchAlerts();
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => { fetchJobs(); }, [filterStatus]);

  async function fetchDashboard() {
    try {
      const res = await fetch(`${API_BASE}/api/dashboard`);
      const data = await res.json();
      setDashboard(data);
      setIsMonitoring(data.is_monitoring);
    } catch {}
    setLoading(false);
  }

  async function fetchJobs() {
    try {
      let url = `${API_BASE}/api/jobs?limit=100`;
      if (filterStatus) url += `&status=${filterStatus}`;
      const res = await fetch(url);
      const data = await res.json();
      setJobs(data.jobs || []);
    } catch {}
  }

  async function fetchAlerts() {
    try {
      const res = await fetch(`${API_BASE}/api/alerts`);
      const data = await res.json();
      setAlerts(data.alerts || []);
    } catch {}
  }

  async function toggleMonitor() {
    try {
      const endpoint = isMonitoring ? "stop" : "start";
      await fetch(`${API_BASE}/api/monitor/${endpoint}`, { method: "POST" });
      setIsMonitoring(!isMonitoring);
      fetchDashboard();
    } catch {}
  }

  async function retryJob(jobId) {
    try {
      await fetch(`${API_BASE}/api/jobs/${jobId}/retry`, { method: "POST" });
      fetchJobs();
      fetchDashboard();
    } catch {}
  }

  async function acknowledgeAlert(alertId) {
    try {
      await fetch(`${API_BASE}/api/alerts/${alertId}/acknowledge`, { method: "POST" });
      fetchAlerts();
    } catch {}
  }

  const tabs = ["dashboard", "jobs", "alerts"];
  const unacknowledged = alerts.filter(a => !a.acknowledged).length;

  if (loading) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", fontFamily: "'Segoe UI', sans-serif" }}>
      <div style={{ textAlign: "center", color: "#6b7280" }}>
        <div style={{ fontSize: 32, marginBottom: 12 }}>🔄</div>
        <div>Loading Dispatcher Monitor...</div>
      </div>
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", background: "#0f172a", fontFamily: "'Segoe UI', sans-serif" }}>

      {/* Header */}
      <div style={{
        background: "#1e293b", color: "#fff", padding: "0 32px",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        height: 64, borderBottom: "1px solid #334155"
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{
            width: 36, height: 36, background: isMonitoring ? "#22c55e" : "#ef4444",
            borderRadius: "50%", display: "flex", alignItems: "center",
            justifyContent: "center", fontSize: 16,
            boxShadow: isMonitoring ? "0 0 12px #22c55e" : "0 0 12px #ef4444"
          }}>
            {isMonitoring ? "●" : "○"}
          </div>
          <div>
            <div style={{ fontSize: 18, fontWeight: 700 }}>Dispatcher Monitor</div>
            <div style={{ fontSize: 11, color: "#94a3b8" }}>
              {isMonitoring ? "● LIVE — Monitoring Active" : "○ Monitoring Stopped"}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          {tabs.map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)} style={{
              background: activeTab === tab ? "#3b82f6" : "transparent",
              color: "#fff", border: "none", padding: "8px 16px",
              borderRadius: 6, cursor: "pointer", fontSize: 13, fontWeight: 500,
              textTransform: "capitalize", position: "relative"
            }}>
              {tab}
              {tab === "alerts" && unacknowledged > 0 && (
                <span style={{
                  position: "absolute", top: 2, right: 2,
                  background: "#ef4444", color: "#fff",
                  fontSize: 9, fontWeight: 700, borderRadius: "50%",
                  width: 16, height: 16, display: "flex",
                  alignItems: "center", justifyContent: "center"
                }}>{unacknowledged}</span>
              )}
            </button>
          ))}
          <button onClick={toggleMonitor} style={{
            background: isMonitoring ? "#ef4444" : "#22c55e",
            color: "#fff", border: "none", padding: "8px 16px",
            borderRadius: 8, cursor: "pointer", fontSize: 13,
            fontWeight: 700, marginLeft: 8
          }}>
            {isMonitoring ? "⏹ Stop" : "▶ Start Monitor"}
          </button>
        </div>
      </div>

      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "32px 24px" }}>

        {/* DASHBOARD TAB */}
        {activeTab === "dashboard" && dashboard && (
          <>
            <div style={{ marginBottom: 24 }}>
              <h2 style={{ fontSize: 22, fontWeight: 700, color: "#f1f5f9", margin: "0 0 4px" }}>
                Dispatcher Queue Health
              </h2>
              <p style={{ fontSize: 14, color: "#94a3b8", margin: 0 }}>
                Real-time CAD-to-JT translation monitoring
              </p>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, marginBottom: 28 }}>
              <StatCard label="Total Jobs" value={dashboard.total_jobs} icon="📋" />
              <StatCard label="Failed" value={dashboard.failed_count} color="#ef4444" icon="❌" />
              <StatCard label="Auto Recovered" value={dashboard.recovered_count} color="#a855f7" icon="🔄" />
              <StatCard label="Success Rate" value={`${dashboard.success_rate}%`} color="#22c55e" icon="✅" />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 28 }}>
              {/* Status breakdown */}
              <div style={{ background: "#1e293b", borderRadius: 12, padding: 24, border: "1px solid #334155" }}>
                <h3 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 700, color: "#f1f5f9" }}>
                  Queue Status
                </h3>
                {Object.entries(dashboard.by_status || {}).map(([status, count]) => (
                  <div key={status} style={{
                    display: "flex", justifyContent: "space-between",
                    alignItems: "center", marginBottom: 10
                  }}>
                    <StatusBadge status={status} />
                    <span style={{ fontWeight: 700, fontSize: 16, color: "#f1f5f9" }}>{count}</span>
                  </div>
                ))}
              </div>

              {/* Monitor stats */}
              <div style={{ background: "#1e293b", borderRadius: 12, padding: 24, border: "1px solid #334155" }}>
                <h3 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 700, color: "#f1f5f9" }}>
                  Monitor Statistics
                </h3>
                {[
                  { label: "Jobs Monitored", value: dashboard.monitor_stats?.total_jobs_monitored },
                  { label: "Auto Recovered", value: dashboard.monitor_stats?.auto_recovered },
                  { label: "Alerts Sent", value: dashboard.monitor_stats?.alerts_sent },
                  { label: "Avg Duration", value: `${dashboard.avg_duration_seconds}s` },
                ].map((stat, i) => (
                  <div key={i} style={{
                    display: "flex", justifyContent: "space-between",
                    padding: "8px 0", borderBottom: i < 3 ? "1px solid #334155" : "none"
                  }}>
                    <span style={{ fontSize: 13, color: "#94a3b8" }}>{stat.label}</span>
                    <span style={{ fontSize: 14, fontWeight: 700, color: "#f1f5f9" }}>{stat.value}</span>
                  </div>
                ))}
                <div style={{ marginTop: 12, fontSize: 12, color: "#64748b" }}>
                  Last poll: {dashboard.monitor_stats?.last_poll
                    ? new Date(dashboard.monitor_stats.last_poll).toLocaleTimeString()
                    : "Not yet polled"}
                </div>
              </div>
            </div>

            {/* Recent failures */}
            {dashboard.recent_failures?.length > 0 && (
              <div style={{ background: "#1e293b", borderRadius: 12, padding: 24, border: "1px solid #ef4444" }}>
                <h3 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 700, color: "#ef4444" }}>
                  ⚠️ Recent Failures
                </h3>
                {dashboard.recent_failures.map((job, i) => (
                  <div key={i} style={{
                    padding: "12px", background: "#0f172a", borderRadius: 8,
                    marginBottom: 8, border: "1px solid #334155"
                  }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: "#f1f5f9" }}>{job.dataset_name}</span>
                      <button onClick={() => retryJob(job.job_id)} style={{
                        background: "#3b82f6", color: "#fff", border: "none",
                        padding: "4px 12px", borderRadius: 4, cursor: "pointer",
                        fontSize: 11, fontWeight: 600
                      }}>↺ Retry</button>
                    </div>
                    <div style={{ fontSize: 12, color: "#ef4444" }}>{job.error_message}</div>
                    <div style={{ fontSize: 11, color: "#64748b", marginTop: 4 }}>{job.job_type} • {job.job_id}</div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* JOBS TAB */}
        {activeTab === "jobs" && (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <h2 style={{ fontSize: 22, fontWeight: 700, color: "#f1f5f9", margin: 0 }}>
                Translation Jobs ({jobs.length})
              </h2>
              <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{
                padding: "8px 12px", borderRadius: 8,
                border: "1px solid #334155", fontSize: 13,
                background: "#1e293b", color: "#f1f5f9"
              }}>
                <option value="">All Statuses</option>
                {Object.keys(STATUS_COLORS).map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>

            <div style={{ background: "#1e293b", borderRadius: 12, border: "1px solid #334155", overflow: "hidden" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "#0f172a" }}>
                    {["Job ID", "Dataset", "Type", "Status", "Duration", "User", "Action"].map(h => (
                      <th key={h} style={{
                        padding: "12px 16px", textAlign: "left",
                        fontSize: 12, fontWeight: 600, color: "#64748b",
                        borderBottom: "1px solid #334155"
                      }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {jobs.slice(0, 30).map((job, i) => (
                    <tr key={i} style={{ borderBottom: "1px solid #1e293b" }}>
                      <td style={{ padding: "10px 16px", fontSize: 12, fontFamily: "monospace", color: "#94a3b8" }}>
                        {job.job_id}
                      </td>
                      <td style={{ padding: "10px 16px", fontSize: 13, fontWeight: 600, color: "#f1f5f9" }}>
                        {job.dataset_name}
                      </td>
                      <td style={{ padding: "10px 16px", fontSize: 12, color: "#94a3b8" }}>{job.job_type}</td>
                      <td style={{ padding: "10px 16px" }}><StatusBadge status={job.status} /></td>
                      <td style={{ padding: "10px 16px", fontSize: 13, color: "#f1f5f9" }}>
                        {job.duration_seconds ? `${job.duration_seconds}s` : "—"}
                      </td>
                      <td style={{ padding: "10px 16px", fontSize: 12, color: "#94a3b8" }}>{job.submitted_by}</td>
                      <td style={{ padding: "10px 16px" }}>
                        {job.status === "FAILED" && (
                          <button onClick={() => retryJob(job.job_id)} style={{
                            background: "#3b82f6", color: "#fff", border: "none",
                            padding: "4px 10px", borderRadius: 4, cursor: "pointer",
                            fontSize: 11, fontWeight: 600
                          }}>↺ Retry</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* ALERTS TAB */}
        {activeTab === "alerts" && (
          <>
            <h2 style={{ fontSize: 22, fontWeight: 700, color: "#f1f5f9", marginBottom: 20 }}>
              Alerts {unacknowledged > 0 && <span style={{ fontSize: 14, color: "#ef4444" }}>({unacknowledged} unacknowledged)</span>}
            </h2>
            {alerts.length === 0 ? (
              <div style={{ textAlign: "center", padding: 60, color: "#22c55e" }}>
                <div style={{ fontSize: 40, marginBottom: 12 }}>✅</div>
                <div style={{ fontSize: 16, fontWeight: 600, color: "#f1f5f9" }}>No alerts</div>
              </div>
            ) : alerts.map((alert, i) => (
              <div key={i} style={{
                background: alert.acknowledged ? "#1e293b" : "#1a1a2e",
                border: `1px solid ${alert.acknowledged ? "#334155" : "#ef4444"}`,
                borderRadius: 10, padding: 16, marginBottom: 10,
                opacity: alert.acknowledged ? 0.6 : 1
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: "#f1f5f9" }}>
                    {alert.type} — {alert.dataset}
                  </span>
                  {!alert.acknowledged && (
                    <button onClick={() => acknowledgeAlert(alert.alert_id)} style={{
                      background: "transparent", color: "#94a3b8",
                      border: "1px solid #334155", padding: "2px 10px",
                      borderRadius: 4, cursor: "pointer", fontSize: 11
                    }}>Acknowledge</button>
                  )}
                </div>
                <div style={{ fontSize: 13, color: "#cbd5e1" }}>{alert.message}</div>
                {alert.error && <div style={{ fontSize: 12, color: "#ef4444", marginTop: 4 }}>{alert.error}</div>}
                <div style={{ fontSize: 11, color: "#64748b", marginTop: 6 }}>
                  {new Date(alert.timestamp).toLocaleString()}
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
