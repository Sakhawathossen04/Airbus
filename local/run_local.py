import webbrowser, threading, time, urllib.request
import uvicorn


def open_when_ready():
    for _ in range(50):
        time.sleep(0.3)
        try:
            with urllib.request.urlopen(
                "http://127.0.0.1:8077/openapi.json", timeout=0.5
            ) as r:
                if b"AeroSynapse local" in r.read():
                    webbrowser.open("http://127.0.0.1:8077/")
                    return
        except OSError:
            pass


if __name__ == "__main__":
    threading.Thread(target=open_when_ready, daemon=True).start()
    uvicorn.run("services.api.app:app", host="127.0.0.1", port=8077)
