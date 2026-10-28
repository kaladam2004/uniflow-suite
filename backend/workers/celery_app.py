from __future__ import annotations
import os
from celery import Celery
from celery.schedules import crontab

REDIS_HOST = os.getenv("REDIS_HOST", "localhost")
REDIS_PORT = os.getenv("REDIS_PORT", "6379")
REDIS_URL = os.getenv("REDIS_URL", f"redis://{REDIS_HOST}:{REDIS_PORT}/0")

celery_app = Celery(
    "smart_ums_workers",
    broker=REDIS_URL,
    backend=REDIS_URL,
    include=[
        "workers.tasks.schedule",
        "workers.tasks.library",
        "workers.tasks.exports",
        "workers.tasks.quiz",
    ],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Asia/Dushanbe",
    enable_utc=True,
    task_track_started=True,
    task_time_limit=3600,  # 1 hour hard limit
    worker_prefetch_multiplier=1,
    beat_schedule={
        "run-nightly-scheduled-exports": {
            "task": "workers.tasks.exports.run_scheduled_exports",
            "schedule": crontab(hour=2, minute=0),  # Run nightly at 02:00 Dushanbe time
        },
        "recalc-attendance-nb": {
            "task": "workers.tasks.exports.recalc_daily_nb",
            "schedule": crontab(hour=23, minute=30),  # Run every night at 23:30
        },
    },
)

if __name__ == "__main__":
    celery_app.start()
