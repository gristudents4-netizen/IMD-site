from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Any, Dict, List, Optional


@dataclass
class QCCondition:
    station_id: str
    sensor: str
    rule: str
    severity: str
    message: str
    timestamp: Optional[datetime] = None


@dataclass
class QCAlert:
    station_id: str
    sensor: str
    rule: str
    severity: str
    message: str
    timestamp: Optional[datetime] = None


class QCService:
    def __init__(self) -> None:
        self.rules = {
            "TEMPERATURE (C)": {"min": -10, "max": 60},
            "RH(%)": {"min": 0, "max": 100},
            "SLP (hPa)": {"min": 850, "max": 1100},
            "MSLP (hPa/gpm)": {"min": 850, "max": 1100},
            "BATTERY (Volts)": {"min": 10.5, "max": 15.0},
        }

    def _station_id(self, reading: Dict[str, Any]) -> str:
        return str(
            reading.get("station_code")
            or reading.get("station_id")
            or reading.get("station_name")
            or reading.get("station")
            or "unknown"
        )

    def evaluate(self, readings: List[Dict[str, Any]]) -> List[QCAlert]:
        alerts: List[QCAlert] = []
        for reading in readings:
            station_id = self._station_id(reading)
            for sensor, cfg in self.rules.items():
                value = reading.get(sensor)
                if value in (None, "", "nan"):
                    continue
                try:
                    numeric = float(value)
                except (TypeError, ValueError):
                    continue
                if numeric < cfg["min"] or numeric > cfg["max"]:
                    alerts.append(
                        QCAlert(
                            station_id=station_id,
                            sensor=sensor,
                            rule="out_of_range",
                            severity="warning",
                            message=f"{sensor} value {numeric} outside permitted range",
                            timestamp=datetime.utcnow(),
                        )
                    )
            battery = reading.get("BATTERY (Volts)")
            if battery in (None, "", "nan"):
                alerts.append(
                    QCAlert(
                        station_id=station_id,
                        sensor="BATTERY (Volts)",
                        rule="data_not_received",
                        severity="error",
                        message="Battery data not received",
                        timestamp=datetime.utcnow(),
                    )
                )
            elif isinstance(battery, (int, float)) and battery < 10.0:
                alerts.append(
                    QCAlert(
                        station_id=station_id,
                        sensor="BATTERY (Volts)",
                        rule="malfunctioning_sensor",
                        severity="error",
                        message="Battery voltage below critical level",
                        timestamp=datetime.utcnow(),
                    )
                )
        return alerts
