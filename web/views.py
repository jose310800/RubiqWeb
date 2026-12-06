import json
import mimetypes
import os
import re

from django.conf import settings
from django.http import FileResponse, Http404, HttpResponse
from django.shortcuts import render
from django.utils.text import slugify

from . import drive


def _songs_meta():
    try:
        return {m["slug"]: m for m in json.loads(settings.SONGS_META_FILE.read_text(encoding="utf-8"))}
    except (OSError, ValueError):
        return {}


def _clean_title(filename):
    stem = os.path.splitext(filename)[0]
    return re.sub(r"^\s*\d+\s*[-._)]\s*", "", stem).strip() or stem


def audio_ext(filename):
    return os.path.splitext(filename)[1].lstrip(".").lower() or "mp3"


def index(request):
    error = None
    try:
        files = drive.list_audio()
    except drive.DriveError as e:
        files, error = [], str(e)

    meta = _songs_meta()
    songs = []
    for number, f in enumerate(files, 1):
        title = _clean_title(f["name"])
        m = meta.get(slugify(title), {})
        songs.append({
            "n": number,
            "id": f["id"],
            # Relativa a la página: vale en local ("/") y en GitHub Pages ("/RubiqWeb/").
            "src": f"audio/{f['id']}.{audio_ext(f['name'])}",
            "title": m.get("title") or title,
            "style": m.get("style"),
            "face_color": m.get("face_color"),
            "bpm": m.get("bpm"),
        })

    socials = []
    for env_key, label in settings.SOCIAL_LINKS:
        url = os.environ.get(env_key, "").strip()
        if url.startswith(("https://", "http://", "mailto:")):
            socials.append({"label": label, "url": url})
        elif env_key == "SOCIAL_EMAIL" and "@" in url:
            socials.append({"label": label, "url": f"mailto:{url}"})

    logo = request.GET.get("logo", settings.LOGO_VARIANT)
    return render(request, "web/index.html", {
        "songs": songs,
        "song_count": len(songs),
        "drive_configured": bool(drive.folder_id()),
        "drive_error": error if settings.DEBUG else None,
        "socials": socials,
        "logo_variant": logo if logo in ("vintage", "futurista") else "vintage",
    })


def audio(request, file_id, ext=None):
    try:
        allowed = {f["id"]: f["name"] for f in drive.list_audio()}
    except drive.DriveError:
        allowed = {}
    if file_id not in allowed:
        raise Http404
    try:
        path = drive.cached_audio(file_id)
    except drive.DriveError as e:
        return HttpResponse(str(e), status=502, content_type="text/plain; charset=utf-8")
    content_type = mimetypes.guess_type(allowed[file_id])[0] or "audio/mpeg"
    response = FileResponse(open(path, "rb"), content_type=content_type)
    response["Cache-Control"] = "public, max-age=86400"
    return response
