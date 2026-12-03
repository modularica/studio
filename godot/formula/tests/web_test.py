#!/usr/bin/env python3
"""Plays the web export in headless Chrome and takes screenshots.

  python3 tests/web_test.py /tmp/formula-web /tmp/formula-shots [steps]

Serves the folder, opens it on a laptop-sized screen, clicks through a new
guided career (engineer's cards closed with Enter) to the start of the first
race, drives a little with the keyboard, then opens
it again phone-sized with touch. Saves screenshots plus the browser console
(errors make the script exit with 1).
"""
import functools
import http.server
import os
import sys
import threading
import time

from playwright.sync_api import sync_playwright

root = sys.argv[1] if len(sys.argv) > 1 else "/tmp/formula-web"
out = sys.argv[2] if len(sys.argv) > 2 else "/tmp/formula-shots"
os.makedirs(out, exist_ok=True)

handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=root)
handler.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8124), handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
errors = []


def start(p, w, h, scale, touch):
    browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True,
                                args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
                                      "--autoplay-policy=no-user-gesture-required"])
    ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=scale, has_touch=touch, is_mobile=touch)
    page = ctx.new_page()
    logs = []
    page.on("console", lambda m: logs.append(f"{m.type}: {m.text}"))
    page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
    t0 = time.time()
    page.goto("http://127.0.0.1:8124/index.html")
    while not any("Godot Engine" in l for l in logs):
        if time.time() - t0 > 180:
            raise SystemExit("the engine did not start")
        page.wait_for_timeout(500)
    print(f"engine up in {time.time() - t0:.1f}s")
    return browser, ctx, page, logs


def finish(browser, logs, name):
    with open(f"{out}/{name}-console.txt", "w") as f:
        f.write("\n".join(logs))
    for l in logs:
        if l.startswith("error") or l.startswith("pageerror"):
            errors.append(f"{name}: {l}")
    browser.close()


def click(page, x, y, wait=1.2, touch=False):
    if touch:
        page.touchscreen.tap(x, y)
    else:
        page.mouse.click(x, y)
    page.wait_for_timeout(int(wait * 1000))


with sync_playwright() as p:
    W, H = 1280, 800
    browser, ctx, page, logs = start(p, W, H, 1, False)
    page.wait_for_timeout(5000)
    page.screenshot(path=f"{out}/01-title.png")
    click(page, 254, 337)                      # NEW CAREER
    page.screenshot(path=f"{out}/02-start.png")
    steps = sys.argv[3] if len(sys.argv) > 3 else "all"
    if steps != "title":
        click(page, 334, 414)                  # TEACH ME, STEP BY STEP
        page.screenshot(path=f"{out}/03-team.png")
        click(page, 1150, 750)                 # START THE CAREER
        page.screenshot(path=f"{out}/04-hq-welcome.png")
        page.keyboard.press("Enter")           # LET'S GO (the engineer's card)
        page.wait_for_timeout(800)
        page.screenshot(path=f"{out}/05-hq.png")
        click(page, 1100, 752)                 # RACE WEEKEND
        page.screenshot(path=f"{out}/06-briefing.png")
        click(page, 1028, 338, 3.0)            # TO THE GRID (first race: from the back)
        page.screenshot(path=f"{out}/07-card-drive.png")
        page.keyboard.press("Enter")           # How to drive
        page.wait_for_timeout(800)
        page.screenshot(path=f"{out}/08-card-race1.png")
        page.keyboard.press("Enter")           # Your first race
        page.wait_for_timeout(800)
        page.screenshot(path=f"{out}/10-grid-lights.png")
        page.wait_for_timeout(5500)
        page.keyboard.down("w")
        page.wait_for_timeout(4000)
        page.screenshot(path=f"{out}/11-driving.png")
        page.keyboard.down("a")
        page.wait_for_timeout(700)
        page.keyboard.up("a")
        page.wait_for_timeout(2500)
        page.screenshot(path=f"{out}/12-driving.png")
        page.keyboard.up("w")
        page.keyboard.press("Escape")
        page.wait_for_timeout(800)
        page.screenshot(path=f"{out}/13-pause.png")
        fps = page.evaluate("() => new Promise(r => { let n = 0; const t0 = performance.now(); function f() { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else r(n / 2); } requestAnimationFrame(f); })")
        print("rAF per second (headless, software GL):", fps)
    finish(browser, logs, "laptop")
    # phone, touch
    browser, ctx, page, logs = start(p, 844, 390, 3, True)
    page.wait_for_timeout(5000)
    page.screenshot(path=f"{out}/20-phone-title.png")
    finish(browser, logs, "phone")

srv.shutdown()
if errors:
    print("\n".join(errors))
    sys.exit(1)
print("ok")
