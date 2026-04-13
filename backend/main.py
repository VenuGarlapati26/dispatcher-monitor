"""
Teamcenter Dispatcher Monitor - Backend API
Monitors CAD-to-JT translation jobs and auto-recovers failed translations.
Author: Venu Garlapati
"""

from fastapi import FastAPI, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from typing import List, Dict, Optional, Any
from datetime import datetime, timedelta
import asyncio
import random
import uuid

app = FastAPI(
    title="Dispatcher Monitor API",
    description="Monitors Teamcenter Dispatcher queue for failed CAD-to-JT translation jobs",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─────────────────────────────────────────────
# In-memory state
# ─────────────────────────────────────────────
dispatcher_jobs: List[Dict] = []
alerts: List[Dict] = []
monitor_stats = {
    "total_jobs_monitored": 0,
    "auto_recovered": 0,
    "alerts_sent": 0,
    "uptime_start": datetime.now().isoformat(),
    "last_poll": None
}
is_monitoring = False


# ─────────────────────────────────────────────
# Mock Data Generator
# ─────────────────────────────────────────────
def generate_mock_jobs():
    """Generate realistic Dispatcher job data."""
    statuses = ["COMPLETED", "COMPLETED", "COMPLETED", "FAILED", "RUNNING", "QUEUED", "AUTO_RECOVERED"]
    job_types = ["NX_to_JT", "CATIA_to_JT", "SolidWorks_to_JT", "STEP_to_JT", "ProE_to_JT"]
    users = ["eng_rajesh", "eng_priya", "eng_ali", "eng_sarah", "plm_admin"]
    error_messages = [
        "License checkout failed — no available NX licenses",
        "Input file not found in volume",
        "Memory allocation error during tessellation",
        "Timeout: translation exceeded 300 seconds",
        "Invalid geometry — self-intersecting surface detected",
        None, None, None  # Most jobs succeed
    ]

    jobs = []
    now = datetime.now()

    for i in range(1, 41):
        status = random.choice(statuses)
        started = now - timedelta(minutes=random.randint(5, 480))
        duration = random.randint(15, 180) if status in ["COMPLETED", "FAILED", "AUTO_RECOVERED"] else None
        error = random.choice(error_messages) if status == "FAILED" else None

        jobs.append({
            "job_id": str(uuid.uuid4())[:12].upper(),
            "dataset_name": f"Part_{str(i).zfill(4)}_v{random.randint(1, 5)}",
            "dataset_uid": f"UID_{uuid.uuid4().hex[:16].upper()}",
            "job_type": random.choice(job_types),
            "status": status,
            "submitted_by": random.choice(users),
            "priority": random.choice(["HIGH", "NORMAL", "LOW"]),
            "submitted_at": started.isoformat(),
            "completed_at": (started + timedelta(seconds=duration)).isoformat() if duration else None,
            "duration_seconds": duration,
            "error_message": error,
            "retry_count": random.randint(1, 3) if status == "AUTO_RECOVERED" else 0,
            "file_size_mb": round(random.uniform(0.5, 150.0), 1),
            "output_size_mb": round(random.uniform(0.1, 50.0), 1) if status == "COMPLETED" else None
        })

    return jobs


dispatcher_jobs = generate_mock_jobs()


# ─────────────────────────────────────────────
# Monitor Logic
# ─────────────────────────────────────────────
async def poll_dispatcher():
    """Simulate polling Teamcenter Dispatcher API."""
    global is_monitoring, monitor_stats, dispatcher_jobs, alerts

    while is_monitoring:
        await asyncio.sleep(30)  # Poll every 30 seconds

        monitor_stats["last_poll"] = datetime.now().isoformat()
        monitor_stats["total_jobs_monitored"] += len(dispatcher_jobs)

        # Check for failed jobs and auto-recover
        failed_jobs = [j for j in dispatcher_jobs if j["status"] == "FAILED" and j["retry_count"] == 0]

        for job in failed_jobs:
            # Simulate auto-recovery
            job["status"] = "AUTO_RECOVERED"
            job["retry_count"] = 1
            monitor_stats["auto_recovered"] += 1

            # Create alert
            alert = {
                "alert_id": str(uuid.uuid4())[:8].upper(),
                "type": "JOB_RECOVERED",
                "severity": "WARNING",
                "job_id": job["job_id"],
                "dataset": job["dataset_name"],
                "message": f"Failed translation job auto-recovered: {job['dataset_name']}",
                "error": job["error_message"],
                "timestamp": datetime.now().isoformat(),
                "acknowledged": False
            }
            alerts.insert(0, alert)
            monitor_stats["alerts_sent"] += 1

        # Add a new random job occasionally
        if random.random() > 0.7:
            new_job = {
                "job_id": str(uuid.uuid4())[:12].upper(),
                "dataset_name": f"Part_{random.randint(1000, 9999)}_v1",
                "dataset_uid": f"UID_{uuid.uuid4().hex[:16].upper()}",
                "job_type": random.choice(["NX_to_JT", "CATIA_to_JT"]),
                "status": "RUNNING",
                "submitted_by": "eng_system",
                "priority": "NORMAL",
                "submitted_at": datetime.now().isoformat(),
                "completed_at": None,
                "duration_seconds": None,
                "error_message": None,
                "retry_count": 0,
                "file_size_mb": round(random.uniform(1.0, 50.0), 1),
                "output_size_mb": None
            }
            dispatcher_jobs.insert(0, new_job)


# ─────────────────────────────────────────────
# API Routes
# ─────────────────────────────────────────────
@app.get("/")
async def root():
    return {"message": "Dispatcher Monitor API", "version": "1.0.0", "monitoring": is_monitoring}


@app.get("/api/jobs")
async def get_jobs(status: Optional[str] = None, limit: int = 50):
    """Get dispatcher jobs with optional status filter."""
    data = dispatcher_jobs.copy()
    if status:
        data = [j for j in data if j["status"].lower() == status.lower()]
    return {"jobs": data[:limit], "total": len(data)}


@app.get("/api/dashboard")
async def get_dashboard():
    """Get dispatcher monitoring dashboard data."""
    total = len(dispatcher_jobs)
    by_status = {}
    for job in dispatcher_jobs:
        by_status[job["status"]] = by_status.get(job["status"], 0) + 1

    failed = [j for j in dispatcher_jobs if j["status"] == "FAILED"]
    running = [j for j in dispatcher_jobs if j["status"] == "RUNNING"]
    recovered = [j for j in dispatcher_jobs if j["status"] == "AUTO_RECOVERED"]

    # Success rate
    completed = by_status.get("COMPLETED", 0)
    success_rate = round((completed / max(total, 1)) * 100, 1)

    # Average duration
    with_duration = [j for j in dispatcher_jobs if j["duration_seconds"]]
    avg_duration = sum(j["duration_seconds"] for j in with_duration) / max(len(with_duration), 1)

    return {
        "total_jobs": total,
        "by_status": by_status,
        "failed_count": len(failed),
        "running_count": len(running),
        "recovered_count": len(recovered),
        "success_rate": success_rate,
        "avg_duration_seconds": round(avg_duration, 0),
        "recent_failures": failed[:5],
        "monitor_stats": monitor_stats,
        "is_monitoring": is_monitoring,
        "recent_alerts": alerts[:10]
    }


@app.post("/api/monitor/start")
async def start_monitoring(background_tasks: BackgroundTasks):
    """Start the dispatcher monitoring loop."""
    global is_monitoring
    if not is_monitoring:
        is_monitoring = True
        background_tasks.add_task(poll_dispatcher)
    return {"status": "monitoring_started", "message": "Dispatcher monitor is now active"}


@app.post("/api/monitor/stop")
async def stop_monitoring():
    """Stop the dispatcher monitoring loop."""
    global is_monitoring
    is_monitoring = False
    return {"status": "monitoring_stopped"}


@app.post("/api/jobs/{job_id}/retry")
async def retry_job(job_id: str):
    """Manually retry a failed job."""
    job = next((j for j in dispatcher_jobs if j["job_id"] == job_id), None)
    if not job:
        return {"error": "Job not found"}
    job["status"] = "QUEUED"
    job["retry_count"] += 1
    job["error_message"] = None
    monitor_stats["auto_recovered"] += 1
    return {"message": f"Job {job_id} queued for retry", "job": job}


@app.post("/api/alerts/{alert_id}/acknowledge")
async def acknowledge_alert(alert_id: str):
    """Acknowledge an alert."""
    alert = next((a for a in alerts if a["alert_id"] == alert_id), None)
    if alert:
        alert["acknowledged"] = True
    return {"message": "Alert acknowledged"}


@app.get("/api/alerts")
async def get_alerts(unacknowledged_only: bool = False):
    """Get all alerts."""
    data = alerts
    if unacknowledged_only:
        data = [a for a in alerts if not a["acknowledged"]]
    return {"alerts": data[:50], "total": len(data)}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8003)
