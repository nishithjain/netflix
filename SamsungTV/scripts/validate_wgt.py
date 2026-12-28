"""Check a local NetMirror TV WGT without installing or extracting it.
This checks contents and file digests only. Device trust is evaluated by Tizen.
"""
import argparse
import base64
import hashlib
import json
from html.parser import HTMLParser
from pathlib import Path, PurePosixPath
from urllib.parse import unquote
from xml.etree import ElementTree as ET
from zipfile import ZipFile


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


class Entry(HTMLParser):
    def __init__(self):
        super().__init__()
        self.files = set()
        self.reading = False
        self.block = ""

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ("script", "link", "img"):
            name = a.get("src") or a.get("href")
            if name:
                self.files.add(name)
            if a.get("id") == "package-data":
                self.reading = True

    def handle_endtag(self, tag):
        if tag == "script":
            self.reading = False

    def handle_data(self, data):
        if self.reading:
            self.block += data


def check_digests(z, sig, wanted):
    refs = ET.fromstring(z.read(sig)).findall("./{*}SignedInfo/{*}Reference")
    found = set()
    for ref in refs:
        name = unquote(ref.attrib["URI"])
        if name.startswith("#"):
            continue
        require(name in wanted and name not in found, "Unexpected reference " + name)
        found.add(name)
        alg = ref.find("{*}DigestMethod").attrib["Algorithm"].split("#")[-1]
        require(alg in ("sha256", "sha384", "sha512"), "Unsupported file digest")
        digest = hashlib.new(alg)
        with z.open(name) as stream:
            for part in iter(lambda: stream.read(65536), b""):
                digest.update(part)
        require(digest.digest() == base64.b64decode(ref.findtext("{*}DigestValue")), "Changed " + name)
    require(found == wanted, "File coverage mismatch in " + sig)
    return len(found)


def validate(path, expected_mouse="enable"):
    with ZipFile(path) as z:
        entries = z.namelist()
        files = set(entries)
        require(len(entries) == len(files), "Duplicate path")
        for name in files:
            p = PurePosixPath(name)
            require(not p.is_absolute() and ".." not in p.parts and "\\" not in name, "Unsafe path")
            poc_html = len(p.parts) >= 2 and p.parts[0] == "assets" and p.parts[1] == "poc" and p.suffix.lower() == ".html"
            private = (
                "tv-config.json" in name.lower()
                or name.lower().endswith((".p12", ".pfx", ".key", ".pem"))
                or name.lower().endswith("profiles.xml")
                or name.lower().startswith("logs/")
            )
            require(not private, "Private file " + name)
            require(name in {"index.html", "config.xml", "icon.png", "author-signature.xml", "signature1.xml"}
                    or poc_html
                    or p.parts[0] in {"assets", "js", "css"} and p.suffix.lower() in
                    {".js", ".css", ".png", ".jpg", ".jpeg", ".webp", ".svg", ".vtt", ".mp4", ".json", ".txt", ".ttf"},
                    "Non-runtime file " + name)
        require(z.testzip() is None, "CRC check failed")
        manifest = ET.fromstring(z.read("config.xml"))
        app = manifest.find("{http://tizen.org/ns/widgets}application")
        require(app.attrib["id"] == "N8tMirr0r1.SamsungTVFixed" and app.attrib["package"] == "N8tMirr0r1",
                "Unexpected application identity")
        require(manifest.find("{*}profile").attrib["name"] == "tv-samsung", "Wrong profile")
        require(app.attrib["required_version"] == "6.0", "Check minimum version")
        require(manifest.find("{*}content").attrib["src"] == "index.html", "Wrong entry")
        setting = manifest.find("{http://tizen.org/ns/widgets}setting")
        mouse = setting.attrib.get("pointing-device-support") if setting is not None else ""
        require(mouse == expected_mouse, "Expected pointing-device-support=" + expected_mouse)
        script = z.read("js/config.js").decode("utf-8")
        require("POINTING_DEVICE_SUPPORT: '" + expected_mouse + "'" in script,
                "Packaged mouse label does not match config.xml")
        page = Entry()
        page.feed(z.read("index.html").decode("utf-8"))
        require(page.files <= files, "Missing " + str(page.files - files))
        start = json.loads(z.read("assets/start.json"))
        mode = start["mode"]
        require(mode in ("demo", "package"), "Unknown start mode")
        datafile = "assets/catalog.json" if mode == "demo" else "assets/library.json"
        embedded = json.loads(page.block)
        for name in ["assets/start.json", datafile]:
            require(json.loads(embedded[name]) == json.loads(z.read(name)), "Inconsistent bundled data " + name)
        for name in files:
            if name.endswith(".vtt"):
                require(base64.b64decode(embedded[name]) == z.read(name), "Bad embedded cues")
        if mode == "package":
            require(not start.get("site") and not (files & {"assets/catalog.json", "assets/signal.jpg",
                    "assets/flower.mp4", "assets/flower-360.mp4", "assets/flower.vtt"}), "Demo data in package")
        else:
            require({"assets/flower.mp4", "assets/flower-360.mp4", "assets/flower.vtt"} <= files,
                    "Missing demo media")
        payload = files - {"author-signature.xml", "signature1.xml"}
        a = check_digests(z, "author-signature.xml", payload)
        d = check_digests(z, "signature1.xml", payload | {"author-signature.xml"})
        print(f"PASS {path.name}, {manifest.attrib['version']}, {mode}, {len(files)} entries, "
              f"{a} author and {d} distributor file digests. "
              f"pointing-device-support={mouse}. Device trust untested.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("wgt", type=Path)
    parser.add_argument("--mouse", choices=("enable", "disable"), default="enable")
    args = parser.parse_args()
    validate(args.wgt, args.mouse)
