from __future__ import annotations

import csv
import re
from pathlib import Path
from typing import Any, Dict, List

from .qc_rules import QCAlert, QCService


class CSVImportService:
    def __init__(self) -> None:
        self.qc_service = QCService()

    def _canonical_key(self, key: str | None) -> str | None:
        if key is None:
            return None

        text = key.strip()
        if not text:
            return None

        normalized = re.sub(r"[^a-z0-9]+", "", text.lower())
        alias_map = {
            "stationcode": "station_code",
            "stationid": "station_code",
            "station": "station_name",
            "stationname": "station_name",
            "district": "district",
            "lat": "lat",
            "latitude": "lat",
            "lng": "lng",
            "lon": "lng",
            "longitude": "lng",
            "type": "type",
            "status": "status",
            "timestamp": "timestamp",
            "time": "timestamp",
            "timeutc": "timestamp",
            "temperature": "TEMPERATURE (C)",
            "temperaturec": "TEMPERATURE (C)",
            "temp": "TEMPERATURE (C)",
            "tempc": "TEMPERATURE (C)",
            "tempmaxc": "TEMPERATURE (C)",
            "tempminc": "TEMPERATURE (C)",
            "tempmax": "TEMPERATURE (C)",
            "tempmin": "TEMPERATURE (C)",
            "rh": "RH(%)",
            "rhpercent": "RH(%)",
            "humidity": "RH(%)",
            "rh12utc": "RH(%)",
            "rh03utc": "RH(%)",
            "rh12utcpercent": "RH(%)",
            "rh03utcpercent": "RH(%)",
            "battery": "BATTERY (Volts)",
            "batteryvolts": "BATTERY (Volts)",
            "voltage": "BATTERY (Volts)",
            "rainfall": "RAINFALL CUMULATIVE SINCE 03 UTC (mm)",
            "rainfallcumulative": "RAINFALL CUMULATIVE SINCE 03 UTC (mm)",
            "rainfallcumulativesince03utcmm": "RAINFALL CUMULATIVE SINCE 03 UTC (mm)",
            "slp": "SLP (hPa)",
            "mslp": "MSLP (hPa/gpm)",
        }

        if normalized in alias_map:
            return alias_map[normalized]

        lowered = text.lower()
        if lowered.startswith("station"):
            if "name" in lowered or "stationname" in lowered:
                return "station_name"
            if "id" in lowered or "code" in lowered:
                return "station_code"
        if any(token in lowered for token in ["temperature", "temp"]):
            return "TEMPERATURE (C)"
        if any(token in lowered for token in ["rh", "humidity"]):
            return "RH(%)"
        if any(token in lowered for token in ["battery", "voltage", "volt"]):
            return "BATTERY (Volts)"
        if any(token in lowered for token in ["rainfall", "rain"]):
            return "RAINFALL CUMULATIVE SINCE 03 UTC (mm)"
        if any(token in lowered for token in ["pressure", "slp", "mslp", "sealevel", "sea level"]):
            if "mslp" in lowered or "sealevel" in lowered or "sea level" in lowered:
                return "MSLP (hPa/gpm)"
            return "SLP (hPa)"
        if any(token in lowered for token in ["wind", "gust", "ws", "speed"]):
            return "WIND SPEED (km/h)"
        if any(token in lowered for token in ["direction", "dir", "wd"]):
            return "WIND DIRECTION"
        if "lat" in lowered or "latitude" in lowered:
            return "lat"
        if "lon" in lowered or "long" in lowered or "lng" in lowered:
            return "lng"
        if "district" in lowered:
            return "district"
        if "type" in lowered:
            return "type"
        if "status" in lowered:
            return "status"
        if "time" in lowered or "date" in lowered or "timestamp" in lowered:
            return "timestamp"

        return text

    def _coerce_value(self, value: Any) -> Any:
        if value is None:
            return None
        if isinstance(value, str):
            text = value.strip()
            if text in {"", "nan", "NaN", "N/A", "NA"}:
                return None
            try:
                if "." in text or "e" in text.lower():
                    return float(text)
                return int(text)
            except ValueError:
                return text
        return value

    def _should_replace_value(self, existing_key: str | None, incoming_key: str | None) -> bool:
        if existing_key is None or incoming_key is None:
            return False
        existing_text = existing_key.lower()
        incoming_text = incoming_key.lower()
        if "03_utc" in incoming_text and "03_utc" not in existing_text:
            return True
        if "03_utc" not in incoming_text and "03_utc" in existing_text:
            return False
        if "max" in incoming_text and "min" in existing_text:
            return True
        if "min" in incoming_text and "max" in existing_text:
            return False
        return False

    def parse_csv(self, csv_path: str | Path) -> List[Dict[str, Any]]:
        path = Path(csv_path)
        with path.open(newline="", encoding="utf-8-sig") as handle:
            reader = csv.DictReader(handle)
            rows = []
            for row in reader:
                normalized_row: Dict[str, Any] = {}
                selected_headers: Dict[str, str] = {}
                for key, value in row.items():
                    if key is None:
                        continue
                    canonical_key = self._canonical_key(key)
                    if canonical_key:
                        previous_header = selected_headers.get(canonical_key)
                        should_replace = previous_header is None or self._should_replace_value(previous_header, key)
                        if previous_header is None or should_replace:
                            normalized_row[canonical_key] = self._coerce_value(value)
                            selected_headers[canonical_key] = key
                rows.append(normalized_row)
        return rows

    def ingest(self, csv_path: str | Path) -> Dict[str, Any]:
        rows = self.parse_csv(csv_path)
        alerts = self.qc_service.evaluate(rows)

        stations_by_code: Dict[str, Dict[str, Any]] = {}
        for index, row in enumerate(rows):
            code = (
                row.get("station_code")
                or row.get("station_id")
                or row.get("station_name")
                or row.get("station")
                or f"unknown-{index + 1}"
            )
            station_name = row.get("station_name") or row.get("station") or row.get("station_code") or code
            district = row.get("district") or row.get("DISTRICT") or "Unknown"
            lat = row.get("lat") or row.get("LAT") or row.get("LON")
            lng = row.get("lng") or row.get("LON") or row.get("lon")
            station_key = str(code)
            station = stations_by_code.setdefault(
                station_key,
                {
                    "station_code": station_key,
                    "station_name": station_name,
                    "district": district,
                    "lat": lat,
                    "lng": lng,
                    "type": row.get("type") or row.get("TYPE") or "AWS",
                    "status": (row.get("status") or row.get("STATUS") or "online").lower(),
                    "last_seen": row.get("timestamp") or row.get("TIME (UTC)") or row.get("TIME") or "",
                    "readings": [],
                    "sensor_summary": {},
                },
            )
            station["readings"].append(row)

        stations = []
        for station in stations_by_code.values():
            sensor_summary = {}
            sensor_health = {}
            degradation_reasons = []
            previous_values: Dict[str, float] = {}
            for row in station["readings"]:
                for key in ["TEMPERATURE (C)", "RH(%)", "BATTERY (Volts)", "RAINFALL CUMULATIVE SINCE 03 UTC (mm)", "SLP (hPa)", "MSLP (hPa/gpm)", "WIND SPEED (km/h)", "WIND DIRECTION"]:
                    if row.get(key) not in (None, ""):
                        sensor_summary[key] = row.get(key)

                for key in ["TEMPERATURE (C)", "RH(%)", "BATTERY (Volts)", "SLP (hPa)", "MSLP (hPa/gpm)", "WIND SPEED (km/h)", "WIND DIRECTION"]:
                    value = row.get(key)
                    if value in (None, "", "nan"):
                        if key == "BATTERY (Volts)":
                            sensor_health[key] = {
                                "status": "warning",
                                "value": None,
                                "reason": "Data not received",
                            }
                            degradation_reasons.append("Battery data not received")
                        continue
                    try:
                        numeric = float(value)
                    except (TypeError, ValueError):
                        continue

                    cfg = self.qc_service.rules.get(key)
                    if not cfg:
                        if key in {"WIND SPEED (km/h)", "WIND DIRECTION"}:
                            sensor_health[key] = {
                                "status": "healthy",
                                "value": numeric,
                                "reason": "Within expected range",
                            }
                        continue
                    if numeric < cfg["min"] or numeric > cfg["max"]:
                        sensor_health[key] = {
                            "status": "warning",
                            "value": numeric,
                            "reason": f"{key} outside operational range",
                        }
                        degradation_reasons.append(f"{key} out of range")
                    elif key == "BATTERY (Volts)" and numeric < 10.0:
                        sensor_health[key] = {
                            "status": "warning",
                            "value": numeric,
                            "reason": "Battery voltage below critical level",
                        }
                        degradation_reasons.append("Battery voltage below critical level")
                    elif key not in sensor_health:
                        sensor_health[key] = {
                            "status": "healthy",
                            "value": numeric,
                            "reason": "Within expected range",
                        }

                    prev = previous_values.get(key)
                    if prev is not None and abs(numeric - prev) > 20:
                        sensor_health[key] = {
                            "status": "warning",
                            "value": numeric,
                            "reason": "Sudden fluctuation or jump detected",
                        }
                        degradation_reasons.append(f"{key} sudden fluctuation/jump")
                    previous_values[key] = numeric

            station["sensor_summary"] = sensor_summary
            station["sensor_health"] = sensor_health
            station["degradation_reasons"] = list(dict.fromkeys(degradation_reasons))

            status = station["status"]
            if station["degradation_reasons"] or any(alert.station_id == station["station_code"] for alert in alerts):
                status = "degraded"
            if any(alert.rule == "data_not_received" and alert.station_id == station["station_code"] for alert in alerts):
                status = "offline"
            elif any(alert.rule == "malfunctioning_sensor" and alert.station_id == station["station_code"] for alert in alerts):
                status = "degraded"
            station["status"] = status
            stations.append(station)

        summary = {
            "total_stations": len(stations),
            "online": sum(1 for station in stations if station["status"] == "online"),
            "degraded": sum(1 for station in stations if station["status"] == "degraded"),
            "offline": sum(1 for station in stations if station["status"] == "offline"),
        }

        qc_breakdown = {
            "out_of_range": sum(1 for alert in alerts if alert.rule == "out_of_range"),
            "battery_alerts": sum(1 for alert in alerts if "BATTERY" in alert.sensor),
            "data_not_received": sum(1 for alert in alerts if alert.rule == "data_not_received"),
            "malfunctioning_sensor": sum(1 for alert in alerts if alert.rule == "malfunctioning_sensor"),
            "total_alerts": len(alerts),
        }

        return {
            "rows": rows,
            "stations": stations,
            "alerts": [alert.__dict__ for alert in alerts],
            "summary": summary,
            "qc_breakdown": qc_breakdown,
        }
