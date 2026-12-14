"""Stateless companion to the browser model. Never accepts project files."""

import json
import math
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlparse
from pathlib import Path

MODEL = json.loads(
    (Path(__file__).resolve().parents[1] / "src" / "model.json").read_text()
)


def predict(values):
    terms = {}
    for name, (lo, hi) in {
        "margin": (-14, 20),
        "revisions": (0, 4),
        "blockers": (0, 3),
    }.items():
        raw = values.get(name, [])
        if len(raw) != 1 or not lo <= int(raw[0]) <= hi:
            raise ValueError(name)
        terms[name] = int(raw[0]) * MODEL["weights"][name]
    z = MODEL["intercept"] + sum(terms.values())
    return {
        "percent": round(100 / (1 + math.exp(-z)), 1),
        "terms": terms,
        "intercept": MODEL["intercept"],
    }


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        try:
            body = predict(parse_qs(urlparse(self.path).query))
            status = 200
        except (ValueError, TypeError):
            body = {"error": "Provide one in-range integer per feature."}
            status = 400
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(json.dumps(body).encode())
