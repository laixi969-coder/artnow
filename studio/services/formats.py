"""Offline poster exports. All coordinates are pixels in the supplied artwork."""

import base64
import binascii
import ctypes
import ctypes.util
import io
import math
import re
import shutil
import struct
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import zlib
from functools import lru_cache
from pathlib import Path
from urllib.parse import unquote_to_bytes


class StudioError(Exception):
    def __init__(self, message, status=400, **details):
        super().__init__(message)
        self.status = status
        self.details = details


MAX_PIXELS = 32_000_000


def dimensions(width, height):
    if (
        type(width) is not int
        or type(height) is not int
        or min(width, height) < 1
        or max(width, height) > 30_000
        or width * height > MAX_PIXELS
    ):
        raise StudioError("画幅尺寸无效或像素过多，请缩小后再试。")
    return width, height


def data_bytes(value, accepted):
    if not isinstance(value, str) or not value.startswith("data:"):
        raise StudioError("请传入本地素材的 data URL。")
    header, separator, payload = value.partition(",")
    parts = header[5:].lower().split(";")
    if not separator or parts[0] not in accepted or parts[-1] != "base64":
        raise StudioError("素材格式不匹配，请重新添加文件。")
    try:
        return base64.b64decode(payload, validate=True)
    except (ValueError, binascii.Error):
        raise StudioError("素材内容不完整，请重新添加。") from None


class PngImage(ctypes.Structure):
    # Public png_image structure in the libpng simplified API.
    _fields_ = (
        [("opaque", ctypes.c_void_p)]
        + [
            (name, ctypes.c_uint32)
            for name in (
                "version",
                "width",
                "height",
                "format",
                "flags",
                "colormap_entries",
                "warning_or_error",
            )
        ]
        + [("message", ctypes.c_char * 64)]
    )


@lru_cache(maxsize=1)
def png_library():
    name = ctypes.util.find_library("png16") or ctypes.util.find_library("png")
    if not name:
        return None
    try:
        lib = ctypes.CDLL(name)
        ptr = ctypes.POINTER(PngImage)
        lib.png_image_begin_read_from_memory.argtypes = [ptr, ctypes.c_void_p, ctypes.c_size_t]
        lib.png_image_finish_read.argtypes = [
            ptr,
            ctypes.c_void_p,
            ctypes.c_void_p,
            ctypes.c_int32,
            ctypes.c_void_p,
        ]
        lib.png_image_free.argtypes = [ptr]
        lib.png_image_free.restype = None
        return lib
    except (OSError, AttributeError):
        return None


def png_size(data):
    if data[:16] != b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR" or len(data) < 33:
        raise StudioError("需要浏览器渲染的 PNG 图片。")
    return dimensions(*struct.unpack(">II", data[16:24]))


def portable_png(data, width, height):
    """Decode the non-interlaced 8-bit scanlines produced by browser canvas."""
    depth, color, compression, filtering, interlace = data[24:29]
    channels = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}.get(color)
    if depth != 8 or not channels or any((compression, filtering, interlace)):
        raise StudioError("当前机器只支持浏览器输出的 8 位 PNG，请重新渲染图片。", 422)
    offset, chunks, palette, transparency = 8, [], b"", b""
    while offset + 12 <= len(data):
        length = struct.unpack_from(">I", data, offset)[0]
        end = offset + 12 + length
        if end > len(data):
            raise StudioError("PNG 数据不完整。")
        kind = data[offset + 4 : offset + 8]
        value = data[offset + 8 : end - 4]
        if kind == b"IDAT":
            chunks.append(value)
        elif kind == b"PLTE":
            palette = value
        elif kind == b"tRNS":
            transparency = value
        offset = end
        if kind == b"IEND":
            break
    stride = width * channels
    expected = (stride + 1) * height
    decoder = zlib.decompressobj()
    try:
        raw = decoder.decompress(b"".join(chunks), expected + 1)
    except zlib.error:
        raise StudioError("无法解压 PNG 像素。") from None
    if len(raw) != expected or not decoder.eof:
        raise StudioError("PNG 尺寸与像素数据不符。")
    colors = [palette[i : i + 3] for i in range(0, len(palette) - 2, 3)]
    color_key = (
        tuple(k[0] for k in struct.iter_unpack(">H", transparency))
        if (color in (0, 2) and len(transparency) == channels * 2)
        else None
    )
    previous = bytearray(stride)
    output = io.BytesIO()
    for y in range(height):
        start = y * (stride + 1)
        method = raw[start]
        row = bytearray(raw[start + 1 : start + 1 + stride])
        if method == 1:
            for i in range(channels, stride):
                row[i] = (row[i] + row[i - channels]) & 255
        elif method == 2:
            row = bytearray((a + b) & 255 for a, b in zip(row, previous))
        elif method in (3, 4):
            for i in range(stride):
                left = row[i - channels] if i >= channels else 0
                up = previous[i]
                upper_left = previous[i - channels] if i >= channels else 0
                if method == 3:
                    predictor = (left + up) // 2
                else:
                    estimate = left + up - upper_left
                    dl, du, dc = (abs(estimate - x) for x in (left, up, upper_left))
                    predictor = left if dl <= du and dl <= dc else up if du <= dc else upper_left
                row[i] = (row[i] + predictor) & 255
        elif method != 0:
            raise StudioError("PNG 行过滤器无法读取。")
        previous = row
        if color == 6:
            output.write(row)
            continue
        rgba = bytearray(width * 4)
        if color in (0, 4):
            gray = row[::channels]
            for i in range(3):
                rgba[i::4] = gray
            rgba[3::4] = (
                row[1::2] if color == 4 else bytes(0 if (g,) == color_key else 255 for g in gray)
            )
        elif color == 2:
            for i in range(3):
                rgba[i::4] = row[i::3]
            rgba[3::4] = (
                bytes(0 if tuple(row[i : i + 3]) == color_key else 255 for i in range(0, stride, 3))
                if color_key
                else b"\xff" * width
            )
        else:
            for x, index in enumerate(row):
                if index >= len(colors):
                    raise StudioError("PNG 调色板索引无效。")
                rgba[4 * x : 4 * x + 3] = colors[index]
                rgba[4 * x + 3] = transparency[index] if index < len(transparency) else 255
        output.write(rgba)
    return width, height, output.getvalue()


def decode_png(data):
    w, h = png_size(data)
    lib = png_library()
    if lib:
        info = PngImage(version=1)
        try:
            if not lib.png_image_begin_read_from_memory(ctypes.byref(info), data, len(data)):
                raise StudioError("PNG 图片头无法读取。")
            info.format = 3  # PNG_FORMAT_RGBA, 8-bit straight alpha
            pixels = ctypes.create_string_buffer(w * h * 4)
            if not lib.png_image_finish_read(ctypes.byref(info), None, pixels, 0, None):
                raise StudioError("PNG 像素无法读取。")
            return w, h, pixels.raw
        finally:
            lib.png_image_free(ctypes.byref(info))
    try:
        from PIL import Image
    except ImportError:
        return portable_png(data, w, h)
    try:
        with Image.open(io.BytesIO(data)) as image:
            return w, h, image.convert("RGBA").tobytes()
    except (OSError, ValueError):
        raise StudioError("无法解码这张 PNG。") from None


def cropped_planes(rgba, w, h):
    alpha = rgba[3::4]
    if alpha.count(255) == w * h:
        return 0, 0, w, h, [rgba[i::4] for i in range(3)] + [alpha]
    left, top, right, bottom = w, h, 0, 0
    for y in range(h):
        row = alpha[y * w : (y + 1) * w]
        visible = row.lstrip(b"\x00")
        if visible:
            left = min(left, w - len(visible))
            right = max(right, len(row.rstrip(b"\x00")))
            top = min(top, y)
            bottom = y + 1
    if right == 0:
        return 0, 0, 1, 1, [b"\x00"] * 4
    if (left, top, right, bottom) != (0, 0, w, h):
        rgba = b"".join(rgba[(y * w + left) * 4 : (y * w + right) * 4] for y in range(top, bottom))
    return left, top, right - left, bottom - top, [rgba[i::4] for i in range(4)]


def length32(data):
    return struct.pack(">I", len(data)) + data


RUN = re.compile(rb"(.)\1{2,127}", re.DOTALL)


def packed_row(row):
    encoded = bytearray()

    def literals(start, stop):
        for offset in range(start, stop, 128):
            piece = row[offset : min(offset + 128, stop)]
            encoded.append(len(piece) - 1)
            encoded.extend(piece)

    start = 0
    for run in RUN.finditer(row):
        literals(start, run.start())
        encoded.extend((257 - (run.end() - run.start()), row[run.start()]))
        start = run.end()
    literals(start, len(row))
    return bytes(encoded)


def packed_plane(plane, w, h):
    sizes = io.BytesIO()
    rows = io.BytesIO()
    previous = encoded = None
    for y in range(h):
        row = plane[y * w : (y + 1) * w]
        if row != previous:
            encoded = packed_row(row)
            previous = row
        sizes.write(struct.pack(">H", len(encoded)))
        rows.write(encoded)
    return sizes.getvalue(), rows.getvalue()


def psd_pixel_payload(planes, w, h):
    # The merged image uses one header followed by the row lengths of every channel.
    # Layer channels call this independently and may each choose a different encoding.
    tables, data = [], []
    for plane in planes:
        table, rows = packed_plane(plane, w, h)
        tables.append(table)
        data.append(rows)
    raw_size = len(planes) * w * h
    if sum(map(len, tables)) + sum(map(len, data)) >= raw_size:
        return b"\0\0" + b"".join(planes)
    return b"\0\1" + b"".join(tables) + b"".join(data)


def layer_record(layer, w, h, rgba, number):
    name = layer.get("name") or f"Layer {number}"
    if not isinstance(name, str):
        raise StudioError("图层名称需要是文字。")
    name = name[:255]
    x, y = layer.get("x", 0), layer.get("y", 0)
    if any(type(v) is not int or abs(v) > 200_000 for v in (x, y)):
        raise StudioError("图层位置需要使用整数像素坐标。")
    dx, dy, w, h, planes = cropped_planes(rgba, w, h)
    x, y = x + dx, y + dy
    legacy = name.encode("mac_roman", errors="replace")[:255]
    pascal = bytes([len(legacy)]) + legacy
    unicode_name = name.encode("utf-16-be")
    unicode_block = struct.pack(">I", len(unicode_name) // 2) + unicode_name
    extra = b"\0" * 8 + pascal + b"\0" * (-len(pascal) % 4) + b"8BIMluni" + length32(unicode_block)
    channel_data = []
    for plane in planes:
        payload = psd_pixel_payload([plane], w, h)
        channel_data.append(payload + b"\0" * (len(payload) % 2))
    record = struct.pack(">iiiiH", y, x, y + h, x + w, 4)
    record += b"".join(struct.pack(">hI", i, len(data)) for i, data in zip((0, 1, 2, -1), channel_data))
    # Layer visibility is separate from its per-pixel opacity.
    record += b"8BIMnorm" + bytes((255, 0, 0 if layer.get("visible", True) else 2, 0)) + length32(extra)
    return record, channel_data


def make_psd(body):
    w, h = dimensions(body.get("width"), body.get("height"))
    layers = body.get("layers")
    if not isinstance(layers, list) or not 1 <= len(layers) <= 256:
        raise StudioError("PSD 需要 1 到 256 个图层。")
    cw, ch, composite = decode_png(data_bytes(body.get("composite"), {"image/png"}))
    if (cw, ch) != (w, h):
        raise StudioError("合成预览图的像素尺寸应与画布一致。")
    records, pixels = io.BytesIO(), io.BytesIO()
    total = 0
    for i, layer in enumerate(layers, 1):
        if not isinstance(layer, dict):
            raise StudioError("无法读取图层信息。")
        data = data_bytes(layer.get("dataUrl"), {"image/png"})
        lw, lh = png_size(data)
        total += lw * lh
        if total > 160_000_000:
            raise StudioError("图层总像素过多，请先裁掉各层的透明边缘。", 413)
        _, _, rgba = decode_png(data)
        record, channels = layer_record(layer, lw, lh, rgba, i)
        records.write(record)
        pixels.writelines(channels)
    alpha = composite[3::4]
    with_alpha = alpha.count(255) != w * h
    count = -len(layers) if with_alpha else len(layers)
    layer_info = struct.pack(">h", count) + records.getvalue() + pixels.getvalue()
    layer_info += b"\0" * (len(layer_info) % 2)
    layer_mask = length32(layer_info) + b"\0" * 4
    header = struct.pack(">4sH6xHIIHH", b"8BPS", 1, 4 if with_alpha else 3, h, w, 8, 3)
    final = io.BytesIO()
    final.write(header + b"\0" * 8 + length32(layer_mask))
    planes = [composite[i::4] for i in range(3)]
    if with_alpha:
        planes.append(alpha)
    final.write(psd_pixel_payload(planes, w, h))
    return final.getvalue()


def svg_for_vector(svg, depth=0):
    if (
        not isinstance(svg, str)
        or not svg.strip()
        or re.search(r"<!DOCTYPE|<!ENTITY", svg, re.IGNORECASE)
    ):
        return False
    try:
        root = ET.fromstring(svg)
    except ET.ParseError:
        return False
    if root.tag.rsplit("}", 1)[-1] != "svg":
        return False
    if depth > 2:
        return False
    safe_data = (
        "data:image/png;",
        "data:image/jpeg;",
        "data:image/webp;",
        "data:image/avif;",
        "data:image/gif;",
        "data:font/ttf;",
        "data:font/otf;",
        "data:font/woff;",
        "data:font/woff2;",
        "data:font/sfnt;",
        "data:application/font-woff;",
        "data:application/font-sfnt;",
        "data:application/x-font-otf;",
        "data:application/x-font-woff;",
        "data:application/x-font-woff2;",
        "data:application/x-font-ttf;",
        "data:application/x-font-opentype;",
        "data:application/octet-stream;",
    )

    def internal(value):
        if value.startswith(("#", *safe_data)):
            return True
        if not value.startswith("data:image/svg+xml") or len(value) > 8_000_000:
            return False
        info, sep, encoded = value.partition(",")
        if not sep:
            return False
        try:
            raw = (
                base64.b64decode(encoded, validate=True)
                if ";base64" in info
                else unquote_to_bytes(encoded)
            )
            return svg_for_vector(raw.decode("utf8"), depth + 1)
        except (ValueError, UnicodeError):
            return False

    for node in root.iter():
        tag = node.tag.rsplit("}", 1)[-1]
        if (
            tag in ("script", "foreignObject")
            or "{http://www.w3.org/XML/1998/namespace}base" in node.attrib
        ):
            return False
        for key, val in node.attrib.items():
            local_key = key.rsplit("}", 1)[-1]
            if local_key.lower().startswith("on") or (
                local_key == "href" and val and not internal(val)
            ):
                return False
    if re.search(r"@import\b", svg, re.IGNORECASE):
        return False
    for url in re.findall(r"url\(\s*['\"]?([^)'\"\s]+)", svg, re.IGNORECASE):
        if not internal(url):
            return False
    return True


def pdf_stream(options, data):
    return b"<< " + options + f" /Length {len(data)} >>\nstream\n".encode() + data + b"\nendstream"


def raster_pdf(png, w, h):
    iw, ih, rgba = decode_png(png)
    if abs(iw / ih - w / h) > max(0.002, w / h * 0.002):
        raise StudioError("备用 PNG 的宽高比与画布不一致。")
    alpha = rgba[3::4]
    has_alpha = alpha.count(255) != iw * ih
    rgb = bytearray(iw * ih * 3)
    for i in range(3):
        rgb[i::3] = rgba[i::4]
    image = f"/Type /XObject /Subtype /Image /Width {iw} /Height {ih} /BitsPerComponent 8 /Filter /FlateDecode ".encode()
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {w} {h}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>".encode(),
        pdf_stream(
            image + b"/ColorSpace /DeviceRGB" + (b" /SMask 6 0 R" if has_alpha else b""),
            zlib.compress(rgb, 4),
        ),
        pdf_stream(b"", f"q {w} 0 0 {h} 0 0 cm /Im0 Do Q".encode()),
    ]
    if has_alpha:
        objects.append(pdf_stream(image + b"/ColorSpace /DeviceGray", zlib.compress(alpha, 4)))
    dest = io.BytesIO()
    dest.write(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets = [0]
    for i, obj in enumerate(objects, 1):
        offsets.append(dest.tell())
        dest.write(f"{i} 0 obj\n".encode() + obj + b"\nendobj\n")
    position = dest.tell()
    dest.write(f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode())
    for offset in offsets[1:]:
        dest.write(f"{offset:010} 00000 n \n".encode())
    dest.write(
        f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{position}\n%%EOF\n".encode()
    )
    return dest.getvalue()


@lru_cache(maxsize=1)
def headless_browser():
    for name in ("chromium", "chromium-browser", "google-chrome", "microsoft-edge"):
        found = shutil.which(name)
        if found:
            return found
    for app, binary in (
        ("Google Chrome", "Google Chrome"),
        ("Chromium", "Chromium"),
        ("Microsoft Edge", "Microsoft Edge"),
    ):
        path = Path(f"/Applications/{app}.app/Contents/MacOS/{binary}")
        if path.is_file():
            return str(path)
    return None


def browser_pdf(browser, svg, w, h):
    """Print in an ephemeral offline browser to retain SVG textLength, baseline and embedded fonts."""
    with tempfile.TemporaryDirectory(prefix="poster-print-") as directory:
        folder = Path(directory)
        source, output = folder / "art.html", folder / "render.pdf"
        head = (
            "<!doctype html><meta charset=utf-8>"
            '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; '
            "style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'\">"
            f"<style>@page{{size:{w}pt {h}pt;margin:0}}html,body{{margin:0;padding:0;"
            f"width:{w}pt;height:{h}pt;overflow:hidden}}body>svg{{display:block;width:100%;height:100%}}"
            "html{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style>"
        )
        source.write_text(head + svg, encoding="utf8")
        args = [
            browser,
            "--headless=new",
            "--no-first-run",
            "--disable-sync",
            "--disable-extensions",
            "--disable-background-networking",
            "--no-default-browser-check",
            "--no-pdf-header-footer",
            "--no-proxy-server",
            "--host-resolver-rules=MAP * ~NOTFOUND",
            "--disable-component-update",
            f"--user-data-dir={folder / 'profile'}",
            f"--print-to-pdf={output}",
            source.as_uri(),
        ]
        result = subprocess.run(args, capture_output=True, timeout=40, check=False)
        if result.returncode or not output.is_file():
            return None
        pdf = output.read_bytes()

        # Chromium rounds paper sizes to fractional print units. Preserve the exact requested
        # media box without shifting any byte offsets in the PDF's cross-reference table.
        def exact_page(match):
            original = match.group(0)
            exact = f"/MediaBox [0 0 {w} {h}]".encode()
            return exact.ljust(len(original)) if len(exact) <= len(original) else original

        return re.sub(rb"/MediaBox\s*\[\s*0\s+0\s+[\d.]+\s+[\d.]+\s*\]", exact_page, pdf, count=1)


def make_pdf(body):
    w, h = dimensions(body.get("width"), body.get("height"))
    svg = body.get("svg")
    rsvg = shutil.which("rsvg-convert")
    safe = svg_for_vector(svg)
    browser = headless_browser()
    native_typography = safe and re.search(
        r"textLength|dominant-baseline|textPath|@font-face", svg, re.IGNORECASE
    )
    if safe and browser and (native_typography or not rsvg):
        try:
            pdf = browser_pdf(browser, svg, w, h)
            if pdf and pdf.startswith(b"%PDF"):
                return pdf, "vector"
        except (OSError, subprocess.TimeoutExpired):
            pass
    if rsvg and safe and not re.search(r"@font-face", svg, re.IGNORECASE):
        try:
            with tempfile.TemporaryDirectory(prefix="poster-pdf-") as directory:
                process = subprocess.run(
                    [rsvg, "--format=pdf", "--width", f"{w}pt", "--height", f"{h}pt"],
                    input=svg.encode("utf8"),
                    capture_output=True,
                    cwd=directory,
                    timeout=40,
                    check=False,
                )
            if process.returncode == 0 and process.stdout.startswith(b"%PDF"):
                return process.stdout, "vector"
        except (OSError, subprocess.TimeoutExpired):
            pass
    if body.get("png"):
        return raster_pdf(data_bytes(body["png"], {"image/png"}), w, h), "raster"
    raise StudioError("当前 SVG 无法在本机转成矢量 PDF。请传入画布 PNG 作为备用预览。", 422)


def outline_svg(body):
    converter = shutil.which("pdftocairo")
    if not converter or not (shutil.which("rsvg-convert") or headless_browser()):
        raise StudioError(
            "文字转曲需要本机的 pdftocairo，并需要 Chrome 或 rsvg-convert 生成矢量页面。", 503
        )
    # Never substitute a rendered PNG for a vector-outline request.
    pdf, _ = make_pdf({key: body.get(key) for key in ("svg", "width", "height")})
    with tempfile.TemporaryDirectory(prefix="poster-outlines-") as directory:
        folder = Path(directory)
        (folder / "page.pdf").write_bytes(pdf)
        try:
            result = subprocess.run(
                [converter, "-svg", "page.pdf", "art.svg"],
                cwd=folder,
                capture_output=True,
                timeout=40,
                check=False,
            )
        except subprocess.TimeoutExpired:
            raise StudioError("字形转曲超时，请缩小页面后再试。", 422) from None
        output = folder / "art.svg"
        if result.returncode or not output.is_file():
            raise StudioError("本机未能生成转曲 SVG。", 422)
        data = output.read_bytes()
    try:
        root = ET.fromstring(data)
    except ET.ParseError:
        raise StudioError("转曲结果不是有效的 SVG。", 422) from None
    tags = {node.tag.rsplit("}", 1)[-1] for node in root.iter()}
    if {"text", "tspan", "textPath"} & tags:
        raise StudioError("转曲结果仍含文字节点，请使用可编辑文字 SVG。", 422)
    if re.search(r"<(?:\w+:)?text[\s>]", body["svg"]) and "path" not in tags:
        raise StudioError("当前字形未能生成可编辑的轮廓路径。", 422)

    # Keep the editor's CSS pixel dimensions when opening the standalone SVG.
    def size_root(match):
        tag = match.group(0)
        for key in ("width", "height"):
            tag = re.sub(
                rb"\b" + key.encode() + rb'="[^"]+"', f'{key}="{body[key]}"'.encode(), tag, count=1
            )
        return tag

    return re.sub(rb"<svg\b[^>]*>", size_root, data, count=1)


def make_video(body):
    w, h = dimensions(body.get("width"), body.get("height"))
    duration = body.get("duration", 3)
    if type(duration) not in (int, float) or not math.isfinite(duration) or duration <= 0:
        raise StudioError("请输入有效的短片时长。")
    duration = min(3.0, duration)
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise StudioError("本机尚未找到 FFmpeg，无法导出 MP4。", 503)
    data = data_bytes(body.get("video"), {"video/mp4", "video/quicktime", "video/webm", "video/x-m4v"})
    overlay = data_bytes(body.get("overlay"), {"image/png"})
    if png_size(overlay) != (w, h):
        raise StudioError("文字叠层的像素尺寸应与画布一致。")
    # H.264 4:2:0 uses even dimensions. Padding preserves every requested canvas pixel.
    filters = (
        f"[0:v:0]scale={w}:{h}:force_original_aspect_ratio=increase,"
        f"crop={w}:{h},setsar=1[bg];[bg][1:v]overlay=0:0:format=auto,"
        "pad=ceil(iw/2)*2:ceil(ih/2)*2,format=yuv420p[out]"
    )
    with tempfile.TemporaryDirectory(prefix="poster-movie-") as directory:
        folder = Path(directory)
        (folder / "original").write_bytes(data)
        (folder / "overlay.png").write_bytes(overlay)
        args = [
            ffmpeg,
            "-nostdin",
            "-hide_banner",
            "-v",
            "error",
            "-y",
            "-protocol_whitelist",
            "file,pipe",
            "-f",
            "mov" if data[4:8] == b"ftyp" or data[4:8] in (b"moov", b"mdat", b"wide") else "matroska",
            "-i",
            "original",
            "-i",
            "overlay.png",
            "-filter_complex",
            filters,
            "-map",
            "[out]",
            "-map",
            "0:a:0?",
            "-t",
            str(duration),
            "-r",
            "30",
            "-c:v",
            "libx264",
            "-threads",
            "3",
            "-preset",
            "veryfast",
            "-crf",
            "18",
            "-c:a",
            "aac",
            "-movflags",
            "+faststart",
            "poster.mp4",
        ]
        try:
            process = subprocess.run(args, cwd=folder, capture_output=True, timeout=90, check=False)
        except subprocess.TimeoutExpired:
            raise StudioError("视频转换超时，请缩小画幅再试。", 422) from None
        result = folder / "poster.mp4"
        if process.returncode or not result.is_file() or result.stat().st_size < 128:
            raise StudioError("本机无法解码或合成这段视频，请试用 H.264 的 MP4 或 MOV。", 422)
        return result.read_bytes()


def make_motion(body):
    """Package 96 independently composited browser frames into a four-second MP4."""
    w, h = dimensions(body.get("width"), body.get("height"))
    if max(w, h) > 1440:
        raise StudioError("静态动效的最长边为 1440 像素。")
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise StudioError("本机尚未找到 FFmpeg，无法导出静态动效。", 503)
    frames = data_bytes(body.get("frames"), {"video/x-ivf"})
    if len(frames) < 32 or struct.unpack_from("<4sHH4sHHIII", frames) != (
        b"DKIF",
        0,
        32,
        b"VP80",
        w,
        h,
        24,
        1,
        96,
    ):
        raise StudioError("动效帧需要是 24 帧每秒、共 96 帧的本地 VP8 流。")
    offset = 32
    for index in range(96):
        if len(frames) < offset + 12:
            raise StudioError("四秒动效缺少画面帧，请重试。")
        size, timestamp = struct.unpack_from("<IQ", frames, offset)
        offset += 12
        if timestamp != index or not 0 < size <= len(frames) - offset:
            raise StudioError("动效帧次序或长度有误，请重试。")
        if index == 0 and (
            frames[offset + 3 : offset + 6] != b"\x9d\x01\x2a"
            or size < 10
            or struct.unpack_from("<HH", frames, offset + 6) != (w, h)
        ):
            raise StudioError("动效首帧尺寸与画布不一致。")
        offset += size
    if offset != len(frames):
        raise StudioError("动效包含未预期的帧数据。")
    with tempfile.TemporaryDirectory(prefix="poster-motion-") as directory:
        target = Path(directory) / "motion.mp4"
        args = [
            ffmpeg,
            "-nostdin",
            "-hide_banner",
            "-v",
            "error",
            "-xerror",
            "-y",
            "-protocol_whitelist",
            "pipe",
            "-f",
            "ivf",
            "-i",
            "pipe:0",
            "-an",
            "-vf",
            "pad=ceil(iw/2)*2:ceil(ih/2)*2,format=yuv420p",
            "-r",
            "24",
            "-frames:v",
            "96",
            "-c:v",
            "libx264",
            "-threads",
            "3",
            "-preset",
            "veryfast",
            "-crf",
            "16",
            "-movflags",
            "+faststart",
            str(target),
        ]
        try:
            result = subprocess.run(args, input=frames, capture_output=True, timeout=75, check=False)
        except (OSError, subprocess.TimeoutExpired):
            raise StudioError("本机未能完成四秒动效的编码，请重试。", 422) from None
        if result.returncode or not target.is_file() or target.stat().st_size < 128:
            raise StudioError("本机无法转码这些动效帧，请重试。", 422)
        return target.read_bytes()
