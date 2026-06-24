from __future__ import annotations

import os
import tempfile
from typing import Any, Dict, List

from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from .services.csv_import import CSVImportService

app = FastAPI(title="IMD TN Weather Station Portal", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

service = CSVImportService()


@app.get("/health")
def health() -> Dict[str, Any]:
    return {"status": "ok"}


@app.post("/api/upload/csv")
async def upload_csv(file: UploadFile = File(...)) -> Dict[str, Any]:
    suffix = os.path.splitext(file.filename or "upload.csv")[1] or ".csv"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        content = await file.read()
        tmp.write(content)
        tmp_path = tmp.name

    try:
        payload = service.ingest(tmp_path)
        return {
            "filename": file.filename,
            "rows": len(payload["rows"]),
            "stations": len(payload["stations"]),
            "alerts": payload["alerts"],
            "summary": {
                **payload["summary"],
                "source_of_truth": "uploaded_csv_only",
                "qc_rules": ["out_of_range", "battery_warning", "stuck_sensor"],
            },
            "stations_data": payload["stations"],
            "qc_breakdown": payload["qc_breakdown"],
        }
    finally:
        if os.path.exists(tmp_path):
            os.unlink(tmp_path)
