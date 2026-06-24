import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services.csv_import import CSVImportService


def test_ingest_keeps_multiple_stations_and_reason_details(tmp_path):
    csv_path = tmp_path / "multi_station.csv"
    csv_path.write_text(
        "station_code,station_name,district,lat,lng,type,status,timestamp,TEMPERATURE (C),RH(%),BATTERY (Volts)\n"
        "TN001,Station One,ARIYALUR,11.14,79.08,AWS,online,2026-06-22 00:00,80.0,75,9.0\n"
        "TN002,Station Two,TRICHY,11.20,78.90,AWS,online,2026-06-22 00:15,28.0,78,12.0\n",
        encoding="utf-8",
    )

    service = CSVImportService()
    payload = service.ingest(csv_path)

    assert payload["summary"]["total_stations"] == 2
    assert {station["station_code"] for station in payload["stations"]} == {"TN001", "TN002"}
    station_one = next(station for station in payload["stations"] if station["station_code"] == "TN001")
    assert station_one["status"] == "degraded"
    assert station_one["degradation_reasons"]
    assert station_one["sensor_health"]["TEMPERATURE (C)"]["status"] == "warning"
    assert station_one["sensor_health"]["BATTERY (Volts)"]["status"] == "warning"
