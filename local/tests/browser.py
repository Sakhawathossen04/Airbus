import tempfile, os, threading, time
import uvicorn
from playwright.sync_api import sync_playwright, expect

with tempfile.TemporaryDirectory() as work:
    os.environ["AERO_DB"] = work + "/browser.db"
    server = uvicorn.Server(
        uvicorn.Config("services.api.app:app", port=8762, log_level="error")
    )
    threading.Thread(target=server.run, daemon=True).start()
    for i in range(100):
        if server.started:
            break
        time.sleep(0.1)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv("BROWSER_PATH"))
        page = browser.new_page(viewport={"width": 1440, "height": 950})
        page.on("pageerror", lambda err: print(err))
        page.goto("http://127.0.0.1:8762/")
        page.check("#confirmed")
        page.click("#go")
        expect(page.locator("#hero")).to_contain_text("Plan B", timeout=6000)
        page.screenshot(path="ops/Review.png", full_page=True)
        page.fill("#note", "Escalate the five day slip")
        page.click("#save")
        expect(page.locator("#report")).to_contain_text("Approve B")
        page.uncheck("#prep")
        page.click("#go")
        expect(page.locator("#hero")).to_contain_text("Plan A · Finish day 62")
        page.reload()
        expect(page.locator("#history")).to_contain_text("Approve B")
        browser.close()
        print("PASS: compare, record, report, reverse, reload")
    server.should_exit = True
