import sys
from pathlib import Path

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.main import app
from app.services.csv_import import CSVImportService


def test_ingest_builds_station_summary_from_csv(tmp_path):
    csv_path = tmp_path / "stations.csv"
    csv_path.write_text(
        "station_code,station_name,district,lat,lng,type,status,timestamp,temperature,rh,wind_speed,wind_dir,pressure,rainfall,battery\n"
        "TN001,ARIYALUR,ARIYALUR,11.14,79.08,AWS,online,2026-06-22 00:00,28.5,75,12.0,180,1010.2,0.0,12.5\n",
        encoding="utf-8",
    )

    service = CSVImportService()
    payload = service.ingest(csv_path)

    assert payload["summary"]["total_stations"] == 1
    assert payload["summary"]["online"] == 1
    assert payload["stations"][0]["station_code"] == "TN001"
    assert payload["stations"][0]["status"] == "online"


def test_ingest_parses_imd_style_csv_and_calculates_qc_breakdown(tmp_path):
    csv_path = tmp_path / "imd.csv"
    csv_path.write_text(
        "S NO.,DISTRICT,STATION,LAT,LON,DATE ,TIME (UTC),RAINFALL CUMULATIVE SINCE 03 UTC (mm),TEMPERATURE (C),RH(%),BATTERY (Volts),GPS\n"
        "1,ARIYALUR,JAYAMKONDAM,11.21,79.36,2026-06-19,00:00:00,0.0,28.0,78,12.0,L\n"
        "2,ARIYALUR,JAYAMKONDAM,11.21,79.36,2026-06-19,00:15:00,0.0,28.0,78,12.0,L\n"
        "3,ARIYALUR,JAYAMKONDAM,11.21,79.36,2026-06-19,00:30:00,0.0,80.0,78,9.0,L\n",
        encoding="utf-8",
    )

    service = CSVImportService()
    payload = service.ingest(csv_path)

    assert payload["summary"]["total_stations"] == 1
    assert payload["qc_breakdown"]["out_of_range"] >= 1
    assert payload["qc_breakdown"]["battery_alerts"] >= 1
    assert payload["stations"][0]["status"] in {"degraded", "offline", "online"}


def test_upload_csv_returns_qc_breakdown_to_frontend(tmp_path):
    csv_path = tmp_path / "qc.csv"
    csv_path.write_text(
        "station_code,station_name,district,lat,lng,type,status,timestamp,temperature,rh,battery\n"
        "TN001,ARIYALUR,ARIYALUR,11.14,79.08,AWS,online,2026-06-22 00:00,80.0,75,9.0\n",
        encoding="utf-8",
    )

    client = TestClient(app)
    with csv_path.open("rb") as handle:
        response = client.post(
            "/api/upload/csv",
            files={"file": (csv_path.name, handle, "text/csv")},
        )

    assert response.status_code == 200
    assert response.json()["qc_breakdown"]["total_alerts"] >= 1
    assert response.json()["qc_breakdown"]["out_of_range"] >= 1


def test_ingest_exposes_station_health_and_degradation_reasons(tmp_path):
    csv_path = tmp_path / "health.csv"
    csv_path.write_text(
        "station_code,station_name,district,lat,lng,type,status,timestamp,TEMPERATURE (C),RH(%),BATTERY (Volts)\n"
        "TN001,ARIYALUR,ARIYALUR,11.14,79.08,AWS,online,2026-06-22 00:00,80.0,75,9.0\n",
        encoding="utf-8",
    )

    service = CSVImportService()
    payload = service.ingest(csv_path)
    station = payload["stations"][0]

    assert station["status"] == "degraded"
    assert station["degradation_reasons"]
    assert station["sensor_health"]["TEMPERATURE (C)"]["status"] == "warning"
    assert station["sensor_health"]["BATTERY (Volts)"]["status"] == "warning"


def test_ingest_handles_imd_style_header_names(tmp_path):
    csv_path = tmp_path / "imd_headers.csv"
    csv_path.write_text(
        "S NO.,DISTRICT,STATION,TYPE,LAT,LON,DATE (D-M-Y),RAINFALL 12_UTC (mm),RAINFALL 03_UTC (mm),TEMP MAX ('C),TEMP MIN ('C),RH 12_UTC (%),RH 03_UTC (%),MSLP 12_UTC (hPa/gpm),MSLP 03_UTC (hPa/gpm),WIND GUST HIGHEST 03_UTC (Kmph)\n"
        "1,ARIYALUR,ARIYALUR,AWS,11.136,79.076,2026-06-22,0.0,17.5,34.5,23.2,55,88,1005.9,1009.8,31\n",
        encoding="utf-8",
    )

    service = CSVImportService()
    payload = service.ingest(csv_path)
    station = payload["stations"][0]

    assert station["station_name"] == "ARIYALUR"
    assert station["sensor_summary"]["TEMPERATURE (C)"] in {34.5, 23.2}
    assert station["sensor_summary"]["RH(%)"] == 88
