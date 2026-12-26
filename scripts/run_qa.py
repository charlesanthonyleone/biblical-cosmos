#!/usr/bin/env python3
import os
import time
import subprocess
from playwright.sync_api import sync_playwright

OUT_DIR = "/workspace/biblical-cosmos-qa"
os.makedirs(OUT_DIR, exist_ok=True)

# Start vite preview on port 4179
server = subprocess.Popen(
    ["npx", "vite", "preview", "--port", "4179", "--host", "127.0.0.1"],
    cwd="/workspace/biblical-cosmos",
    stdout=subprocess.PIPE,
    stderr=subprocess.PIPE,
)
time.sleep(2.5)

errors = []
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True,
            executable_path="/usr/bin/google-chrome",
            args=[
                "--use-gl=angle",
                "--use-angle=swiftshader",
                "--enable-webgl",
                "--ignore-gpu-blocklist",
                "--no-sandbox",
            ],
        )

        # Desktop 1440x900
        page = browser.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
        page.on("pageerror", lambda err: errors.append(f"PAGEERROR: {err}"))
        page.on("console", lambda msg: errors.append(f"CONSOLE {msg.type}: {msg.text}") if msg.type == "error" else None)

        page.goto("http://127.0.0.1:4179/biblical-cosmos/", wait_until="networkidle", timeout=30000)
        # Wait for loading veil to fade
        page.wait_for_timeout(2400)
        # Pause timeline so sun stays at crisp noon angle for consistent QA
        page.click("#play-btn")
        page.click(".jump-btn[data-jump='noon']")
        page.wait_for_timeout(500)

        # 1. Whole Cosmos
        page.screenshot(path=f"{OUT_DIR}/01_whole_cosmos.png")
        print("Captured 01_whole_cosmos.png")

        # 2. Cut Open
        page.click(".cam-btn[data-cam='cut']")
        page.click(".layer-row[data-id='sheol']")
        page.wait_for_timeout(1700)
        page.screenshot(path=f"{OUT_DIR}/02_cut_open.png")
        print("Captured 02_cut_open.png")

        # 3. Lifted Apart (return to Whole Cosmos + 85% explode)
        page.click(".cam-btn[data-cam='whole']")
        page.wait_for_timeout(1500)
        page.evaluate("""() => {
            const el = document.getElementById('explode-slider');
            el.value = '85';
            el.dispatchEvent(new Event('input', { bubbles: true }));
        }""")
        page.click(".layer-row[data-id='throne']")
        page.wait_for_timeout(1400)
        page.screenshot(path=f"{OUT_DIR}/03_lifted_apart.png")
        print("Captured 03_lifted_apart.png")

        # Reset explode to 0
        page.evaluate("""() => {
            const el = document.getElementById('explode-slider');
            el.value = '0';
            el.dispatchEvent(new Event('input', { bubbles: true }));
        }""")
        page.wait_for_timeout(1100)

        # 4. Stand on Earth
        page.click(".cam-btn[data-cam='earth']")
        page.click(".layer-row[data-id='firmament']")
        page.wait_for_timeout(1700)
        page.screenshot(path=f"{OUT_DIR}/04_stand_on_earth.png")
        print("Captured 04_stand_on_earth.png")

        # 5. Flood Mode (back to Whole Cosmos + Flood mode)
        page.click(".cam-btn[data-cam='whole']")
        page.wait_for_timeout(1400)
        page.click(".mode-btn[data-mode='flood']")
        page.wait_for_timeout(1500)
        page.screenshot(path=f"{OUT_DIR}/05_flood_mode.png")
        print("Captured 05_flood_mode.png")

        page.close()

        # 6. Mobile View (390x844)
        mpage = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        mpage.on("pageerror", lambda err: errors.append(f"MOBILE PAGEERROR: {err}"))
        mpage.goto("http://127.0.0.1:4179/biblical-cosmos/", wait_until="networkidle", timeout=30000)
        mpage.wait_for_timeout(2400)
        mpage.screenshot(path=f"{OUT_DIR}/06_mobile_view.png")
        print("Captured 06_mobile_view.png")
        mpage.close()

        browser.close()
finally:
    server.terminate()
    try:
        server.wait(timeout=3)
    except Exception:
        server.kill()

print("ERRORS:", len(errors))
for e in errors:
    print(" ", e)
