"""Qabas one-click silent launcher (run via pythonw.exe -> no console window).

1. Starts qabas_tts_server.py in the background (no window) if it is not already running.
2. Opens http://127.0.0.1:8765/ as a standalone app window:
   pywebview if installed, otherwise Microsoft Edge --app mode, otherwise the default browser.
"""
import os
import subprocess
import sys
import time
import urllib.request
import webbrowser

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
SERVER_SCRIPT = os.path.join(BASE_DIR, "qabas_tts_server.py")
URL = "http://127.0.0.1:8765/"
HEALTH = URL + "health"
PROFILE_DIR = os.path.join(os.environ.get("LOCALAPPDATA", BASE_DIR), "Qabas", "AppProfile")

CREATE_NO_WINDOW = 0x08000000
DETACHED_PROCESS = 0x00000008


_OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))  # never route localhost via a proxy


def server_alive(timeout=1.0):
    try:
        with _OPENER.open(HEALTH, timeout=timeout) as r:
            return r.status == 200
    except Exception:
        return False


def pythonw_exe():
    exe = sys.executable
    if exe.lower().endswith("python.exe"):
        cand = exe[:-len("python.exe")] + "pythonw.exe"
        if os.path.exists(cand):
            return cand
    return exe


def ensure_server(wait_seconds=15):
    if server_alive():
        return True
    subprocess.Popen(
        [pythonw_exe(), SERVER_SCRIPT],
        cwd=BASE_DIR,
        stdin=subprocess.DEVNULL,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        creationflags=CREATE_NO_WINDOW | DETACHED_PROCESS,
        close_fds=True,
    )
    deadline = time.time() + wait_seconds
    while time.time() < deadline:
        if server_alive():
            return True
        time.sleep(0.25)
    return False


def find_edge():
    for var in ("PROGRAMFILES(X86)", "PROGRAMFILES", "LOCALAPPDATA"):
        root = os.environ.get(var)
        if root:
            p = os.path.join(root, "Microsoft", "Edge", "Application", "msedge.exe")
            if os.path.exists(p):
                return p
    return None


def open_app_window():
    try:
        import webview  # optional
        webview.create_window("قبس", URL, width=480, height=860, min_size=(360, 600))
        os.makedirs(PROFILE_DIR, exist_ok=True)
        webview.start(private_mode=False, storage_path=PROFILE_DIR)
        return
    except ImportError:
        pass
    except Exception:
        pass
    edge = find_edge()
    if edge:
        os.makedirs(PROFILE_DIR, exist_ok=True)
        subprocess.Popen(
            [edge, f"--app={URL}", f"--user-data-dir={PROFILE_DIR}",
             "--window-size=480,860", "--no-first-run", "--no-default-browser-check"],
            creationflags=CREATE_NO_WINDOW,
        )
        return
    webbrowser.open(URL)


def main():
    if not ensure_server():
        # no console available: surface the failure through a message box
        try:
            import ctypes
            ctypes.windll.user32.MessageBoxW(
                0, "تعذّر تشغيل خادم قبس.\nراجع الملف qabas_server.log في مجلد التطبيق.", "قبس", 0x10)
        except Exception:
            pass
        return 1
    open_app_window()
    return 0


if __name__ == "__main__":
    sys.exit(main())
