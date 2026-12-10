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


def visible(label: str, timeout: float = 45) -> ET.Element:
    deadline = time.monotonic() + timeout
    last = []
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
        time.sleep(0.5)
    raise AssertionError(f"Screen did not show {label!r}. Visible texts: {last}")


def touch(label: str) -> None:
    node = visible(label)
    bounds = list(map(int, re.findall(r"-?\d+", node.attrib["bounds"])))
    left, top, right, bottom = bounds
    adb("shell", "input", "tap", str((left + right) // 2), str((top + bottom) // 2))
    time.sleep(0.45)


def launch() -> None:
    adb("shell", "am", "start", "-W", "-n", PACKAGE + "/.MainActivity")


def main() -> None:
    launch()
    visible("Open research")
    visible("The state of OA: a large-scale analysis of the prevalence and impact of Open Access articles")
    touch("Settings")
    touch("Türkçe")
    visible("Ayarlar")
    touch("Koyu")
    adb("shell", "input", "keyevent", "4")
    visible("Açık araştırma")
    touch("Araştırma verileri")
    touch("Bilimsel veri yönetimi için FAIR ilkeleri")
    visible("Açık erişimli makaleyi oku")
    touch("Okuma listesine kaydet")
    visible("Okuma listesinden kaldır")
    adb("shell", "am", "force-stop", PACKAGE)
    launch()
    visible("Açık araştırma")
    touch("Okuma listesi")
    visible("Bilimsel veri yönetimi için FAIR ilkeleri")
    print("Android verified localization, filters, article details, and reading-list persistence.")


if __name__ == "__main__":
    main()
