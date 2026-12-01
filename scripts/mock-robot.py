#!/usr/bin/env python3
"""Local stand-in for the ARBOR Pi: WebSocket telemetry on :9090 and MJPEG video on :8080.

Does not change the dashboard's JSON contract. Useful when the robot is offline.
"""
from __future__ import annotations

import asyncio
import io
import json
import math
import random
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

from PIL import Image, ImageDraw, ImageFont
import websockets

WS_PORT = 9090
VIDEO_PORT = 8080
START = time.time()

state = {
    "battery": 78,
    "wifiStrength": "Strong",
    "ultrasonics": {"front": 62, "rear": 140, "left": 48, "right": 91},
    "imu": {"roll": 1.2, "pitch": -0.8, "yaw": 42.0},
    "motors": {"left": 0, "right": 0},
    "ros2Agents": {
        "navigator": 0.42,
        "hazard": 0.18,
        "social": 0.11,
        "activeWinner": "Navigator",
    },
    "system": {
        "cpu_percent": 34.0,
        "ram_percent": 51.0,
        "temperature_c": 52.0,
        "uptime_seconds": 0,
    },
    "mode": "MANUAL",
    "estop": False,
    "robotLocation": {"lat": 12.9767, "lng": 77.5713},
}


def tick_telemetry() -> dict:
    t = time.time() - START
    if not state["estop"]:
        state["ultrasonics"] = {
            "front": max(12, min(200, 70 + 40 * math.sin(t * 0.7) + random.uniform(-6, 6))),
            "rear": max(12, min(200, 130 + 20 * math.sin(t * 0.3) + random.uniform(-4, 4))),
            "left": max(12, min(200, 55 + 30 * math.cos(t * 0.5) + random.uniform(-5, 5))),
            "right": max(12, min(200, 80 + 25 * math.sin(t * 0.4 + 1) + random.uniform(-5, 5))),
        }
        state["imu"] = {
            "roll": round(6 * math.sin(t * 0.4) + random.uniform(-0.4, 0.4), 2),
            "pitch": round(4 * math.cos(t * 0.35) + random.uniform(-0.3, 0.3), 2),
            "yaw": round((42 + t * 8) % 360, 2),
        }
        state["battery"] = max(8, 78 - t / 120 + random.uniform(-0.05, 0.05))
        state["system"]["cpu_percent"] = max(8, min(96, 34 + 10 * math.sin(t * 0.2) + random.uniform(-2, 2)))
        state["system"]["ram_percent"] = max(20, min(90, 51 + 6 * math.cos(t * 0.15) + random.uniform(-1, 1)))
        state["system"]["temperature_c"] = max(35, min(82, 52 + 4 * math.sin(t * 0.12) + random.uniform(-0.5, 0.5)))
        nav = 0.35 + 0.25 * (0.5 + 0.5 * math.sin(t * 0.25))
        haz = 0.15 + 0.55 * (1 if state["ultrasonics"]["front"] < 30 else 0.15)
        soc = 0.1 + 0.15 * (0.5 + 0.5 * math.cos(t * 0.2))
        winner = "Hazard Agent" if haz > nav else "Navigator"
        state["ros2Agents"] = {
            "navigator": round(nav, 2),
            "hazard": round(haz, 2),
            "social": round(soc, 2),
            "activeWinner": winner,
        }
        # Gentle wander near Majestic, Bengaluru
        state["robotLocation"] = {
            "lat": 12.9767 + 0.0004 * math.sin(t * 0.05),
            "lng": 77.5713 + 0.0004 * math.cos(t * 0.05),
        }

    state["system"]["uptime_seconds"] = int(t)
    payload = {
        "battery": int(round(state["battery"])),
        "wifiStrength": state["wifiStrength"],
        "ultrasonics": {k: int(round(v)) for k, v in state["ultrasonics"].items()},
        "imu": state["imu"],
        "motors": {k: int(round(v)) for k, v in state["motors"].items()},
        "ros2Agents": state["ros2Agents"],
        "system": {
            "cpu_percent": round(state["system"]["cpu_percent"], 1),
            "ram_percent": round(state["system"]["ram_percent"], 1),
            "temperature_c": round(state["system"]["temperature_c"], 1),
            "uptime_seconds": state["system"]["uptime_seconds"],
        },
        "robotLocation": state["robotLocation"],
    }
    return payload


def handle_command(cmd: dict) -> None:
    command = cmd.get("command")
    if command == "emergency_stop":
        state["estop"] = True
        state["motors"] = {"left": 0, "right": 0}
        print("EMERGENCY STOP")
        return
    if command == "set_mode":
        state["mode"] = cmd.get("mode", "MANUAL")
        state["estop"] = False
        print(f"Mode -> {state['mode']}")
        return
    if command in ("LOCK_FACE", "UNLOCK_TARGET", "set_ble_target"):
        print(f"Command: {command} {cmd}")
        return
    if command in ("target_gps", "gps_target"):
        print(f"GPS target: {cmd}")
        return
    if "left" in cmd or "right" in cmd:
        if not state["estop"]:
            state["motors"] = {
                "left": int(cmd.get("left", 0)),
                "right": int(cmd.get("right", 0)),
            }
        return
    if cmd.get("type") == "track":
        print(f"Track click: {cmd}")
        return
    print(f"Unhandled: {cmd}")


def render_frame() -> bytes:
    w, h = 640, 360
    img = Image.new("RGB", (w, h), (8, 12, 18))
    draw = ImageDraw.Draw(img)
    t = time.time() - START
    # Grid floor
    for x in range(0, w, 32):
        shade = 22 + int(8 * math.sin(t + x))
        draw.line([(x, 0), (x, h)], fill=(shade, shade + 4, shade + 10))
    for y in range(0, h, 32):
        shade = 22 + int(8 * math.cos(t + y))
        draw.line([(0, y), (w, y)], fill=(shade, shade + 4, shade + 10))
    # Horizon bar
    y0 = int(h / 2 + 18 * math.sin(t * 0.4))
    draw.rectangle([0, y0, w, h], fill=(16, 28, 22))
    # Fake subject
    cx = int(w / 2 + 40 * math.sin(t * 0.6))
    cy = int(h / 2 + 10 * math.cos(t * 0.5))
    draw.ellipse([cx - 36, cy - 48, cx + 36, cy + 48], outline=(0, 220, 255), width=2)
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", 16)
        font_sm = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", 12)
    except Exception:
        font = ImageFont.load_default()
        font_sm = font
    ts = time.strftime("%H:%M:%S")
    draw.rectangle([8, 8, 250, 54], fill=(0, 0, 0, 180))
    draw.text((16, 12), "ARBOR CAM 01", fill=(0, 229, 255), font=font)
    draw.text((16, 32), f"{ts}  MOCK FEED", fill=(180, 190, 200), font=font_sm)
    draw.rectangle([w - 90, 12, w - 16, 34], outline=(220, 40, 40), width=2)
    draw.text((w - 78, 15), "● LIVE", fill=(220, 40, 40), font=font_sm)
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=80)
    return buf.getvalue()


class VideoHandler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):  # noqa: A003
        return

    def do_GET(self):  # noqa: N802
        if not self.path.startswith("/video"):
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Cache-Control", "no-cache, no-store")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Content-Type", "multipart/x-mixed-replace; boundary=frame")
        self.end_headers()
        try:
            while True:
                frame = render_frame()
                self.wfile.write(b"--frame\r\n")
                self.wfile.write(b"Content-Type: image/jpeg\r\n")
                self.wfile.write(f"Content-Length: {len(frame)}\r\n\r\n".encode())
                self.wfile.write(frame)
                self.wfile.write(b"\r\n")
                self.wfile.flush()
                time.sleep(0.15)
        except (BrokenPipeError, ConnectionResetError, TimeoutError):
            return


def start_video() -> None:
    httpd = ThreadingHTTPServer(("0.0.0.0", VIDEO_PORT), VideoHandler)
    Thread(target=httpd.serve_forever, daemon=True).start()
    print(f"MJPEG mock on http://127.0.0.1:{VIDEO_PORT}/video")


async def arbor_server(ws):
    print("Dashboard connected")
    try:
        while True:
            await ws.send(json.dumps(tick_telemetry()))
            try:
                raw = await asyncio.wait_for(ws.recv(), timeout=0.2)
                handle_command(json.loads(raw))
            except asyncio.TimeoutError:
                pass
            except json.JSONDecodeError:
                pass
    except websockets.exceptions.ConnectionClosed:
        print("Dashboard disconnected")


async def main():
    start_video()
    async with websockets.serve(arbor_server, "0.0.0.0", WS_PORT):
        print(f"WebSocket mock on ws://127.0.0.1:{WS_PORT}")
        await asyncio.Future()


if __name__ == "__main__":
    asyncio.run(main())
