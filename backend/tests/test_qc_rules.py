import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services.qc_rules import QCService


def test_out_of_range_alerts_generated():
    service = QCService()
    readings = [{"station_id": "ST1", "TEMPERATURE (C)": 80, "BATTERY (Volts)": 12.0}]

    alerts = service.evaluate(readings)

    assert any(alert.sensor == "TEMPERATURE (C)" for alert in alerts)
    assert len(alerts) == 1
