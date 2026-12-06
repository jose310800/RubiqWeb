"""Lectura de una carpeta pública de Google Drive y caché local del audio."""
import html
import json
import os
import re
import tempfile
import urllib.parse
import urllib.request

from django.conf import settings
from django.core.cache import cache

AUDIO_EXT = (".mp3", ".wav", ".m4a", ".aac", ".ogg", ".oga", ".opus", ".flac", ".webm")
HEADERS = {"User-Agent": "Mozilla/5.0 (Rubiq)"}


class DriveError(Exception):
    pass


def folder_id():
    url = settings.DRIVE_FOLDER_URL.strip()
    m = re.search(r"folders/([\w-]+)", url) or re.search(r"[?&]id=([\w-]+)", url)
    if m:
        return m.group(1)
    return url if re.fullmatch(r"[\w-]{10,}", url) else None


def _open(url, timeout):
    return urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=timeout)


def _is_audio(name, mime=""):
    return mime.startswith("audio/") or name.lower().endswith(AUDIO_EXT)


def _list_api(fid):
    files, token = [], None
    while True:
        params = {
            "q": f"'{fid}' in parents and trashed = false",
            "fields": "nextPageToken,files(id,name,mimeType)",
            "pageSize": 1000,
            "key": settings.GOOGLE_API_KEY,
        }
        if token:
            params["pageToken"] = token
        with _open("https://www.googleapis.com/drive/v3/files?" + urllib.parse.urlencode(params), 10) as r:
            data = json.load(r)
        files += [{"id": f["id"], "name": f["name"]} for f in data.get("files", []) if _is_audio(f["name"], f["mimeType"])]
        token = data.get("nextPageToken")
        if not token:
            return files


def _list_embed(fid):
    # Vista embebida pública: no requiere API key si la carpeta es "cualquiera con el enlace".
    with _open(f"https://drive.google.com/embeddedfolderview?id={fid}", 10) as r:
        page = r.read().decode("utf-8", "replace")
    pattern = r'id="entry-([\w-]+)".*?class="flip-entry-title">([^<]*)<'
    found = [{"id": i, "name": html.unescape(n).strip()} for i, n in re.findall(pattern, page, re.S)]
    return [f for f in found if _is_audio(f["name"])]


def list_audio():
    """Itera la carpeta de Drive y devuelve sus canciones ordenadas por nombre."""
    fid = folder_id()
    if not fid:
        return []
    key = f"drive-folder:{fid}"
    files = cache.get(key)
    if files is None:
        try:
            files = _list_api(fid) if settings.GOOGLE_API_KEY else _list_embed(fid)
        except OSError as e:
            raise DriveError(f"No se pudo leer la carpeta de Drive: {e}") from e
        files.sort(key=lambda f: f["name"].lower())
        cache.set(key, files, 300)
    return files


def cached_audio(file_id):
    """Descarga el archivo una sola vez a disco y devuelve su ruta."""
    path = settings.AUDIO_CACHE_DIR / file_id
    if path.exists():
        return path
    if settings.GOOGLE_API_KEY:
        url = f"https://www.googleapis.com/drive/v3/files/{file_id}?alt=media&key={settings.GOOGLE_API_KEY}"
    else:
        url = f"https://drive.usercontent.google.com/download?id={file_id}&export=download&confirm=t"
    path.parent.mkdir(parents=True, exist_ok=True)
    try:
        with _open(url, 60) as r:
            if "text/html" in r.headers.get("Content-Type", ""):
                raise DriveError("Drive devolvió una página en lugar del audio. ¿El archivo es público?")
            with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
                while chunk := r.read(1 << 20):
                    tmp.write(chunk)
        os.replace(tmp.name, path)
    except OSError as e:
        raise DriveError(f"No se pudo descargar el audio: {e}") from e
    return path
