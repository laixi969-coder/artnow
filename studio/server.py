#!/usr/bin/env python3
"""Start the private, local-only layout studio: python3 server.py --port 8765."""

import argparse
import hashlib
import html
import io
import json
import mimetypes
import os
import re
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import threading
import uuid
import zipfile
from contextlib import contextmanager
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

from services.formats import (
    StudioError,
    data_bytes,
    dimensions,
    make_motion,
    make_pdf,
    make_psd,
    make_video,
    outline_svg,
)

ROOT = Path(__file__).resolve().parent
MAX_REQUEST = 160 * 1024 * 1024
PROJECT_ID = re.compile(r"[A-Za-z0-9][A-Za-z0-9_-]{0,95}\Z")


def identifier(value):
    if not isinstance(value, str) or not PROJECT_ID.fullmatch(value):
        raise StudioError("项目编号无效。")
    return value


def default_folder():
    if "ARTNOW_STUDIO_DATA" in os.environ:
        return Path(os.environ["ARTNOW_STUDIO_DATA"]).expanduser()
    if sys.platform == "darwin":
        return Path.home() / "Library" / "Application Support" / "ArtNow"
    return Path(os.environ.get("XDG_DATA_HOME", Path.home() / ".local" / "share")) / "artnow"


class Projects:
    def __init__(self, folder):
        self.path = folder / "projects.sqlite3"
        with self.connect() as db:
            db.execute("PRAGMA journal_mode=WAL")
            db.execute("""CREATE TABLE IF NOT EXISTS projects (
                id TEXT PRIMARY KEY, name TEXT NOT NULL, updated TEXT NOT NULL,
                version INTEGER NOT NULL, document TEXT NOT NULL)""")
            db.execute("""CREATE TABLE IF NOT EXISTS previews (
                project_id TEXT PRIMARY KEY, token TEXT UNIQUE NOT NULL, title TEXT NOT NULL,
                version INTEGER NOT NULL, png BLOB NOT NULL)""")

    @contextmanager
    def connect(self):
        db = sqlite3.connect(self.path, timeout=10)
        db.row_factory = sqlite3.Row
        try:
            with db:
                yield db
        finally:
            db.close()

    def list(self):
        with self.connect() as db:
            return [
                dict(r)
                for r in db.execute(
                    "SELECT id,name,updated AS updatedAt,version FROM projects ORDER BY updated DESC,id"
                )
            ]

    def get(self, project_id):
        with self.connect() as db:
            row = db.execute(
                "SELECT document FROM projects WHERE id=?", (identifier(project_id),)
            ).fetchone()
        if not row:
            raise StudioError("找不到这个本地项目。", 404)
        return json.loads(row["document"])

    def save(self, source):
        if not isinstance(source, dict):
            raise StudioError("请传入一个完整的项目对象。")
        project = dict(source)
        project_id = identifier(project.get("id") or str(uuid.uuid4()))
        name = project.get("name", "未命名作品")
        if not isinstance(name, str) or len(name.strip()) > 240:
            raise StudioError("作品名需要是 240 字以内的文字。")
        dimensions(project.get("width"), project.get("height"))
        if not isinstance(project.get("elements", []), list) or not isinstance(
            project.get("fields", {}), (dict, list)
        ):
            raise StudioError("作品包含无法读取的元素或文案字段。")
        expected = project.pop("version", None)
        if expected is not None and (type(expected) is not int or expected < 0):
            raise StudioError("项目版本需要是非负整数。")
        project.pop("updatedAt", None)
        project.update(id=project_id, name=name.strip() or "未命名作品")
        with self.connect() as db:
            db.execute("BEGIN IMMEDIATE")
            old = db.execute(
                "SELECT version,document FROM projects WHERE id=?", (project_id,)
            ).fetchone()
            current = old["version"] if old else 0
            if old:
                previous = json.loads(old["document"])
                content = {k: v for k, v in previous.items() if k not in ("version", "updatedAt")}
                if content == project:
                    return previous
            if expected != current and (old or expected not in (None, 0)):
                raise StudioError(
                    "项目已有更新，请重新打开当前版本，或复制为新项目。",
                    409,
                    currentVersion=current,
                    id=project_id,
                )
            stamp = datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
            project.update(version=current + 1, updatedAt=stamp)
            document = json.dumps(project, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
            db.execute(
                """INSERT INTO projects(id,name,updated,version,document) VALUES(?,?,?,?,?)
                ON CONFLICT(id) DO UPDATE SET name=excluded.name, updated=excluded.updated,
                version=excluded.version, document=excluded.document""",
                (project_id, project["name"], stamp, current + 1, document),
            )
        return project

    def remove(self, project_id, expected=None):
        with self.connect() as db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute(
                "SELECT version FROM projects WHERE id=?", (identifier(project_id),)
            ).fetchone()
            if not row:
                raise StudioError("这个项目已不存在。", 404)
            if expected is not None and str(row["version"]) != expected:
                raise StudioError("项目刚有新的修改，请先刷新列表。", 409, currentVersion=row["version"])
            db.execute("DELETE FROM previews WHERE project_id=?", (project_id,))
            db.execute("DELETE FROM projects WHERE id=?", (project_id,))

    def preview(self, method, project_id, data=None):
        project_id = identifier(project_id)
        with self.connect() as db:
            if method in ("POST", "DELETE"):
                db.execute("BEGIN IMMEDIATE")
            if method == "DELETE":
                db.execute("DELETE FROM previews WHERE project_id=?", (project_id,))
                return {"url": None}
            project = db.execute("SELECT name,version FROM projects WHERE id=?", (project_id,)).fetchone()
            old = db.execute("SELECT token FROM previews WHERE project_id=?", (project_id,)).fetchone()
            if method == "GET":
                return {"url": "/view/"+old["token"] if old else None}
            if not project:
                raise StudioError("请先保存当前项目。", 404)
            if project["version"] != data.get("version"):
                raise StudioError("项目已有新版，请先保存当前稿。", 409)
            png = data_bytes(data.get("png"), {"image/png"})
            if len(png) > 16_000_000 or not png.startswith(bytes.fromhex("89504e470d0a1a0a")):
                raise StudioError("海报预览过大或 PNG 数据无效。")
            token = old["token"] if old else uuid.uuid4().hex
            db.execute("""INSERT INTO previews VALUES(?,?,?,?,?) ON CONFLICT(project_id) DO UPDATE
                SET title=excluded.title,version=excluded.version,png=excluded.png""",
                (project_id, token, project["name"], project["version"], png))
            return {"url": "/view/"+token}

    def read_preview(self, token, pixels=False):
        with self.connect() as db:
            row = db.execute("SELECT title,version,png FROM previews WHERE token=?", (token,)).fetchone()
        if not row:
            raise StudioError("预览链接已关闭或不存在。", 404)
        if pixels:
            return row["png"], "image/png"
        title = html.escape(row["title"])
        page = f"""<!doctype html><html lang="zh-CN"><meta charset="utf-8">
        <meta name="viewport" content="width=device-width,initial-scale=1"><title>{title}</title>
        <style>*{{box-sizing:border-box}}body{{margin:0;background:#1a1c19;color:#eff1e9;font:14px system-ui}}
        header{{padding:14px 20px;border-bottom:1px solid #383d33}}main{{height:calc(100dvh - 50px);display:grid;place-items:center;padding:20px}}
        img{{max-width:100%;max-height:100%;object-fit:contain}}</style><header>{title}</header>
        <main><img alt="{title}" src="/view/{token}.png"></main></html>"""
        return page.encode(), "text/html; charset=utf-8"


class NativeMedia:
    def __init__(self, folder):
        self.folder = folder / "helpers"
        self.lock = threading.Lock()

    def executable(self, source, label):
        compiler = shutil.which("swiftc")
        if sys.platform != "darwin" or not compiler:
            raise StudioError(f"{label}需要 macOS 和本机 Swift 工具链。", 503)
        key = hashlib.sha256(source.read_bytes()).hexdigest()[:16]
        self.folder.mkdir(parents=True, exist_ok=True)
        executable = self.folder / f"{source.stem}-{key}"
        with self.lock:
            if not executable.is_file():
                with tempfile.TemporaryDirectory(dir=self.folder) as directory:
                    out = Path(directory) / "tool"
                    try:
                        result = subprocess.run(
                            [compiler, "-O", "-suppress-warnings", str(source), "-o", str(out)],
                            capture_output=True,
                            timeout=100,
                            check=False,
                        )
                    except (OSError, subprocess.TimeoutExpired):
                        raise StudioError(f"本机 Swift 工具链无法编译{label}组件。", 503) from None
                    if result.returncode:
                        raise StudioError(f"本机 Swift 与 macOS SDK 无法编译{label}组件。", 503)
                    os.replace(out, executable)
        return executable

    def recognize(self, body):
        image = data_bytes(
            body.get("dataUrl"),
            {
                "image/png",
                "image/jpeg",
                "image/jpg",
                "image/webp",
                "image/avif",
                "image/heic",
                "image/heif",
                "image/tiff",
                "image/gif",
            },
        )
        if len(image) > 40 * 1024 * 1024:
            raise StudioError("参考图请控制在 40 MB 以内。", 413)
        command = [str(self.executable(ROOT / "ocr.swift", "文字识别"))]
        language = body.get("language")
        if language:
            if not isinstance(language, str) or len(language) > 100:
                raise StudioError("文字识别语言需要使用语言代码，如 zh-Hans 或 en-US。")
            command.append(language)
        try:
            result = subprocess.run(command, input=image, capture_output=True, timeout=65, check=False)
        except subprocess.TimeoutExpired:
            raise StudioError("本机文字识别超时，请缩小图片再试。", 422) from None
        try:
            response = json.loads(result.stdout)
        except (json.JSONDecodeError, UnicodeError):
            raise StudioError("本机 Vision 暂时无法完成识别。", 503) from None
        if result.returncode or "error" in response:
            raise StudioError(response.get("error", "图片无法识别。"), 422)
        return response

    def live_pair(self, body):
        helper = self.executable(ROOT / "services" / "live.swift", "Live Photo 配对")
        with tempfile.TemporaryDirectory(prefix="poster-live-") as directory:
            folder = Path(directory)
            source = folder / "rendered.mp4"
            source.write_bytes(make_video(body))
            try:
                result = subprocess.run(
                    [str(helper), str(source), str(folder)], capture_output=True, timeout=75, check=False
                )
                report = json.loads(result.stdout)
            except (OSError, ValueError, subprocess.TimeoutExpired):
                raise StudioError("本机未能验证 Live Photo 资源对，请尝试导出 MP4。", 422) from None
            if result.returncode or report.get("verifiedBy") != "PhotoKit":
                raise StudioError(report.get("error", "PhotoKit 未能识别这对实况照片资源。"), 422)
            packed = io.BytesIO()
            with zipfile.ZipFile(packed, "w", compression=zipfile.ZIP_STORED) as archive:
                for name in ("Poster.jpg", "Poster.mov"):
                    archive.write(folder / name, name)
            return packed.getvalue(), report["identifier"]


class LocalStudio(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True

    def __init__(self, port, folder):
        folder.mkdir(parents=True, exist_ok=True)
        self.projects = Projects(folder)
        self.native = NativeMedia(folder)
        self.export_slots = threading.BoundedSemaphore(2)
        super().__init__(("127.0.0.1", port), Handler)


class Handler(BaseHTTPRequestHandler):
    server_version = "LocalLayoutStudio"
    sys_version = ""

    def respond(self, data, mime, code=200, headers=None):
        self.send_response(code)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-store")
        for key, val in (headers or {}).items():
            self.send_header(key, val)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def json(self, data, code=200):
        self.respond(
            json.dumps(data, ensure_ascii=False, allow_nan=False).encode(),
            "application/json; charset=utf-8",
            code,
        )

    def read_body(self):
        if self.headers.get_content_type() != "application/json":
            raise StudioError("请使用 JSON 提交工作台数据。", 415)
        try:
            length = int(self.headers.get("Content-Length", "-1"))
        except ValueError:
            length = -1
        if not 0 < length <= MAX_REQUEST:
            raise StudioError("请求为空或文件过大，请缩小素材后再试。", 413)

        def reject_number(number):
            raise ValueError(number)

        try:
            data = json.loads(self.rfile.read(length), parse_constant=reject_number)
        except (ValueError, UnicodeError, RecursionError):
            raise StudioError("提交的 JSON 无法读取。") from None
        if not isinstance(data, dict):
            raise StudioError("请求应为 JSON 对象。")
        return data

    def allowed_origin(self):
        host = self.headers.get("Host", "")
        authorities = {f"127.0.0.1:{self.server.server_port}", f"localhost:{self.server.server_port}"}
        if self.server.server_port == 80:
            authorities.update(("127.0.0.1", "localhost"))
        origin = self.headers.get("Origin")
        return host.lower() in authorities and (not origin or origin.lower() == "http://" + host.lower())

    def action(self):
        if not self.allowed_origin():
            raise StudioError("请从这台电脑上的本地工作台打开。", 403)
        uri = urlsplit(self.path)
        path = unquote(uri.path)
        if path.startswith("/view/") and self.command in ("HEAD", "GET"):
            match = re.fullmatch(r"/view/([0-9a-f]{32})([.]png)?", path)
            if match:
                data, mime = self.server.projects.read_preview(match[1], bool(match[2]))
                return self.respond(data, mime)
        if path.startswith("/api/previews/") and self.command in ("GET", "POST", "DELETE"):
            project_id = identifier(path[len("/api/previews/"):])
            result = self.server.projects.preview(self.command, project_id, self.read_body() if self.command=="POST" else None)
            return self.json(result)
        if path == "/api/projects":
            if self.command == "GET":
                return self.json({"projects": self.server.projects.list()})
            if self.command == "POST":
                data = self.read_body()
                return self.json({"project": self.server.projects.save(data.get("project", data))})
        if path.startswith("/api/projects/"):
            project_id = identifier(path[len("/api/projects/") :])
            if self.command == "GET":
                return self.json({"project": self.server.projects.get(project_id)})
            if self.command == "DELETE":
                version = parse_qs(uri.query).get("version", [None])[0]
                self.server.projects.remove(project_id, version)
                return self.json({"deleted": True, "id": project_id})
        if self.command == "POST" and path in (
            "/api/ocr",
            "/api/export/pdf",
            "/api/export/psd",
            "/api/export/video",
            "/api/export/svg",
            "/api/export/live",
            "/api/export/motion",
        ):
            body = self.read_body()
            if not self.server.export_slots.acquire(timeout=0.1):
                raise StudioError("另一个识别或导出任务正在进行，请稍后再试。", 429)
            try:
                if path == "/api/ocr":
                    return self.json(self.server.native.recognize(body))
                extras = {}
                if path.endswith("/pdf"):
                    data, mode = make_pdf(body)
                    mime, name = "application/pdf", "poster.pdf"
                elif path.endswith("/psd"):
                    data, mode = make_psd(body), "pixel-layers"
                    mime, name = "image/vnd.adobe.photoshop", "poster.psd"
                elif path.endswith("/svg"):
                    data, mode = outline_svg(body), "outlines"
                    mime, name = "image/svg+xml", "poster-outlines.svg"
                elif path.endswith("/live"):
                    data, asset_id = self.server.native.live_pair(body)
                    mime, name, mode = "application/zip", "poster-live.zip", "live-pair"
                    extras.update({"X-Live-Photo-Verified": "PhotoKit", "X-Asset-Identifier": asset_id})
                elif path.endswith("/motion"):
                    data, mode = make_motion(body), "motion"
                    mime, name = "video/mp4", "poster-motion.mp4"
                else:
                    data, mode = make_video(body), "mp4"
                    mime, name = "video/mp4", "poster.mp4"
                return self.respond(
                    data,
                    mime,
                    headers={
                        "Content-Disposition": f'attachment; filename="{name}"',
                        "X-Export-Mode": mode,
                        **extras,
                    },
                )
            finally:
                self.server.export_slots.release()
        if self.command in ("GET", "HEAD") and not path.startswith("/api/"):
            if path == "/":
                path = "/index.html"
            file = (ROOT / path.lstrip("/")).resolve()
            types = {
                ".html",
                ".js",
                ".mjs",
                ".css",
                ".json",
                ".svg",
                ".png",
                ".jpg",
                ".jpeg",
                ".webp",
                ".ico",
                ".woff",
                ".woff2",
                ".ttf",
                ".otf",
                ".webmanifest",
                ".mp4",
                ".webm",
            }
            if ROOT in file.parents and file.suffix.lower() in types and file.is_file():
                mime = mimetypes.guess_type(file.name)[0] or "application/octet-stream"
                return self.respond(file.read_bytes(), mime)
        raise StudioError("这个本地入口不存在。", 404)

    def dispatch(self):
        try:
            self.action()
        except StudioError as error:
            self.json({"error": str(error), **error.details}, error.status)
        except (BrokenPipeError, ConnectionResetError):
            pass
        except (sqlite3.Error, OSError):
            self.json({"error": "本地读写失败，请检查磁盘空间和目录权限再试。"}, 500)
        except Exception as error:  # noqa: BLE001 - a request boundary must keep the listener running.
            print(f"Local studio could not complete request: {type(error).__name__}", file=sys.stderr)
            self.json({"error": "本地工作台未能完成此操作，请核对素材后再试。"}, 500)

    do_GET = dispatch
    do_HEAD = dispatch
    do_POST = dispatch
    do_DELETE = dispatch


def main():
    parser = argparse.ArgumentParser(description="Local poster layout studio")
    parser.add_argument(
        "--port", type=int, default=8765, help="Local port (use 0 to choose a free port)"
    )
    parser.add_argument(
        "--data-dir", type=Path, default=default_folder(), help="Local project and helper directory"
    )
    args = parser.parse_args()
    with LocalStudio(args.port, args.data_dir.expanduser().resolve()) as server:
        print(f"Local studio   http://127.0.0.1:{server.server_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
