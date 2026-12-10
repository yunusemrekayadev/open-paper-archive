"""Verify the installed demo APK with Android's native accessibility tree."""
from __future__ import annotations

import os
import re
import subprocess
import time
import xml.etree.ElementTree as ET

ADB = os.environ.get("ADB", "adb")
PACKAGE = "dev.yunusemrekaya.openpapers"
DUMP = "/sdcard/openpapers-ui.xml"


def adb(*args: str) -> str:
    return subprocess.check_output([ADB, *args], text=True, encoding="utf-8", timeout=25)


def scroll_forward() -> None:
    sizes = re.findall(r"(\d+)x(\d+)", adb("shell", "wm", "size"))
    width, height = map(int, sizes[-1])
    center = str(width // 2)
    adb("shell", "input", "swipe", center, str(height * 3 // 4), center, str(height * 2 // 5), "350")


def visible(label: str, *, scroll: bool = False, timeout: float = 45) -> ET.Element:
    deadline = time.monotonic() + timeout
    last = []
    scrolls = 0
    while time.monotonic() < deadline:
        try:
            adb("shell", "uiautomator", "dump", DUMP)
            root = ET.fromstring(adb("shell", "cat", DUMP))
            last = [
                (node.get("text", ""), node.get("content-desc", ""))
                for node in root.iter("node")
            ]
            for node in root.iter("node"):
                text, description = node.get("text", ""), node.get("content-desc", "")
                if text == label or description == label or label in description.split("\n"):
                    return node
        except (subprocess.SubprocessError, ET.ParseError):
            pass
        else:
            if scroll and scrolls < 4:
                scroll_forward()
                scrolls += 1
        time.sleep(0.5)
    raise AssertionError(f"Screen did not show {label!r}. Visible texts: {last}")


def touch(label: str, *, scroll: bool = False) -> None:
    node = visible(label, scroll=scroll)
    bounds = list(map(int, re.findall(r"-?\d+", node.attrib["bounds"])))
    left, top, right, bottom = bounds
    adb("shell", "input", "tap", str((left + right) // 2), str((top + bottom) // 2))
    time.sleep(0.45)


def launch() -> None:
    adb("shell", "am", "start", "-W", "-n", PACKAGE + "/.MainActivity")


def main() -> None:
    launch()
    visible("Open research")
    visible("Results · 6")
    touch("Settings")
    touch("Türkçe")
    visible("Ayarlar")
    touch("Koyu")
    adb("shell", "input", "keyevent", "4")
    visible("Açık araştırma")
    touch("Araştırma verileri")
    visible("Sonuçlar · 1", scroll=True)
    touch("Bilimsel veri yönetimi için FAIR ilkeleri", scroll=True)
    visible("Açık erişimli makaleyi oku", scroll=True)
    touch("Okuma listesine kaydet", scroll=True)
    visible("Okuma listesinden kaldır")
    adb("shell", "am", "force-stop", PACKAGE)
    launch()
    visible("Açık araştırma")
    touch("Okuma listesi")
    visible("Bilimsel veri yönetimi için FAIR ilkeleri")
    print("Android verified localization, filters, article details, and reading-list persistence.")


if __name__ == "__main__":
    main()
