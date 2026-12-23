import argparse
import json
import re
import threading
import urllib.request
from datetime import datetime, timezone
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from bs4 import BeautifulSoup

BASE_DIR = Path(__file__).resolve().parent
WRESTLING_JSON_PATH = BASE_DIR / "wrestling.json"
CW_BASE_URL = "https://collegewrestling.com"
PRIORITY_CONFERENCES = ("Big Ten", "Big 12", "ACC")
USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"

_refresh_lock = threading.Lock()


def fetch_html(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=20) as resp:
        return resp.read().decode("utf-8", "ignore")


def absolute_cw_url(path_or_url: str) -> str:
    if not path_or_url:
        return ""
    if path_or_url.startswith(("http://", "https://")):
        return path_or_url
    if not path_or_url.startswith("/"):
        path_or_url = "/" + path_or_url
    return CW_BASE_URL + path_or_url


def parse_team_conferences(html: str) -> dict[str, str]:
    soup = BeautifulSoup(html, "html.parser")
    conferences: dict[str, str] = {}
    for h2 in soup.select("main h2"):
        team_name = " ".join(h2.get_text(" ", strip=True).split())
        if not team_name or not h2.parent:
            continue
        raw_parts = [p.strip() for p in h2.parent.get_text(" | ", strip=True).split(" | ") if p.strip()]
        # Card text format is typically: "<Team Name> | <Conference> | #<Rank>" (rank optional)
        for part in raw_parts:
            if part == team_name or part.startswith("#"):
                continue
            conferences[team_name] = part
            break
    return conferences


def parse_team_name_and_rank(raw_text: str) -> tuple[str, int | None]:
    cleaned = " ".join(raw_text.split())
    match = re.match(r"^#\s*(\d+)\s+(.+)$", cleaned)
    if match:
        return match.group(2).strip(), int(match.group(1))
    return cleaned, None


def parse_date_iso(date_heading: str) -> str:
    for fmt in ("%A, %B %d, %Y", "%B %d, %Y"):
        try:
            return datetime.strptime(date_heading.strip(), fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    return ""


def parse_schedule_duals(html: str, team_conferences: dict[str, str]) -> list[dict]:
    soup = BeautifulSoup(html, "html.parser")
    duals: list[dict] = []
    current_date_label = ""
    current_date_iso = ""

    for el in soup.select("main h2, main [data-dual-row]"):
        if el.name == "h2":
            current_date_label = " ".join(el.get_text(" ", strip=True).split())
            current_date_iso = parse_date_iso(current_date_label)
            continue

        layout = el.select_one("[data-row-layout]")
        if not layout:
            continue

        imgs = layout.select("img")
        score_els = layout.select("[data-row-score]")
        if len(imgs) < 2 or len(score_els) < 2:
            continue

        teams = []
        for idx in range(2):
            name_span = imgs[idx].find_next_sibling("span")
            raw_name = name_span.get_text(" ", strip=True) if name_span else ""
            team_name, rank = parse_team_name_and_rank(raw_name)
            score_text = score_els[idx].get_text(strip=True)
            score = int(score_text) if score_text.isdigit() else None
            conf = team_conferences.get(team_name, "")
            teams.append(
                {
                    "name": team_name,
                    "rank": rank,
                    "score": score,
                    "logo": absolute_cw_url(imgs[idx].get("src", "")),
                    "conference": conf,
                }
            )

        overlay = el.select_one("a[data-dual-overlay]")
        detail_url = absolute_cw_url(overlay.get("href", "")) if overlay else ""

        when_el = el.select_one("[data-row-when]")
        status_text = ""
        datetime_iso = ""
        if when_el:
            status_text = when_el.get("data-status") or when_el.get_text(" ", strip=True)
            datetime_iso = when_el.get("datetime", "")

        watch_el = el.select_one("a[data-watch-label]")
        watch_label = ""
        watch_url = ""
        if watch_el:
            watch_label = watch_el.get("data-watch-label") or watch_el.get_text(" ", strip=True)
            watch_url = watch_el.get("data-watch-href") or watch_el.get("href", "")

        involved_confs = [t["conference"] for t in teams if t["conference"]]
        priority_confs = [c for c in PRIORITY_CONFERENCES if c in involved_confs]
        is_priority = len(priority_confs) > 0
        priority_rank = (
            min(PRIORITY_CONFERENCES.index(c) for c in priority_confs) if is_priority else 99
        )

        duals.append(
            {
                "dateLabel": current_date_label,
                "dateIso": current_date_iso,
                "away": teams[0],
                "home": teams[1],
                "status": status_text or ("Final" if teams[0]["score"] is not None else "TBD"),
                "isFinal": (status_text.lower() == "final") or (teams[0]["score"] is not None and teams[1]["score"] is not None),
                "datetimeIso": datetime_iso,
                "watchLabel": watch_label,
                "watchUrl": watch_url,
                "detailUrl": detail_url,
                "priorityConferences": priority_confs,
                "isPriority": is_priority,
                "priorityRank": priority_rank,
            }
        )

    return duals


def fetch_and_save_wrestling_data() -> dict:
    with _refresh_lock:
        teams_html = fetch_html(f"{CW_BASE_URL}/teams")
        team_conferences = parse_team_conferences(teams_html)

        schedule_html = fetch_html(f"{CW_BASE_URL}/schedule")
        duals = parse_schedule_duals(schedule_html, team_conferences)

        payload = {
            "source": "collegewrestling.com",
            "updatedAt": datetime.now(timezone.utc).isoformat(),
            "priorityConferences": list(PRIORITY_CONFERENCES),
            "totalDuals": len(duals),
            "priorityDualsCount": sum(1 for d in duals if d["isPriority"]),
            "duals": duals,
        }

        tmp_path = WRESTLING_JSON_PATH.with_suffix(".json.tmp")
        tmp_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        tmp_path.replace(WRESTLING_JSON_PATH)
        return payload


def read_cached_or_fetch() -> dict:
    if WRESTLING_JSON_PATH.exists():
        try:
            data = json.loads(WRESTLING_JSON_PATH.read_text(encoding="utf-8"))
            if isinstance(data, dict) and isinstance(data.get("duals"), list):
                return data
        except Exception:
            pass
    return fetch_and_save_wrestling_data()


class HomepageHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store, must-revalidate")
        super().end_headers()

    def send_json(self, status: int, body: dict) -> None:
        encoded = json.dumps(body).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(encoded)))
        self.end_headers()
        self.wfile.write(encoded)

    def do_GET(self) -> None:
        path = self.path.split("?", 1)[0]
        if path == "/api/wrestling":
            try:
                self.send_json(HTTPStatus.OK, read_cached_or_fetch())
            except Exception as exc:
                self.send_json(HTTPStatus.BAD_GATEWAY, {"error": str(exc)})
            return
        if path == "/api/wrestling/refresh":
            try:
                self.send_json(HTTPStatus.OK, fetch_and_save_wrestling_data())
            except Exception as exc:
                self.send_json(HTTPStatus.BAD_GATEWAY, {"error": str(exc)})
            return
        super().do_GET()

    def do_POST(self) -> None:
        path = self.path.split("?", 1)[0]
        if path == "/api/wrestling/refresh":
            try:
                self.send_json(HTTPStatus.OK, fetch_and_save_wrestling_data())
            except Exception as exc:
                self.send_json(HTTPStatus.BAD_GATEWAY, {"error": str(exc)})
            return
        self.send_error(HTTPStatus.NOT_FOUND)


def main() -> None:
    parser = argparse.ArgumentParser(description="Justin's personalized homepage server")
    parser.add_argument("--port", type=int, default=8765, help="Port to listen on (default: 8765)")
    parser.add_argument("--refresh-only", action="store_true", help="Fetch wrestling.json and exit")
    args = parser.parse_args()

    if args.refresh_only:
        data = fetch_and_save_wrestling_data()
        print(f"Saved {data['totalDuals']} duals ({data['priorityDualsCount']} priority) to {WRESTLING_JSON_PATH}")
        return

    server = ThreadingHTTPServer(("127.0.0.1", args.port), HomepageHandler)
    print(f"Serving Justin's Homepage at http://127.0.0.1:{args.port}/")
    server.serve_forever()


if __name__ == "__main__":
    main()
