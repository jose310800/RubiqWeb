import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def _load_env(path):
    """Lee KEY=VALUE de .env sin dependencias extra."""
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


_load_env(BASE_DIR / ".env")

SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "dev-insecure-cambia-esto")
DEBUG = os.environ.get("DJANGO_DEBUG", "1") == "1"
ALLOWED_HOSTS = os.environ.get("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1").split(",")

INSTALLED_APPS = ["django.contrib.staticfiles", "web"]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.common.CommonMiddleware",
]
ROOT_URLCONF = "rubiq_site.urls"
WSGI_APPLICATION = "rubiq_site.wsgi.application"
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "APP_DIRS": True,
        "OPTIONS": {"context_processors": ["django.template.context_processors.request"]},
    }
]
DATABASES = {}  # El sitio no necesita base de datos.

LANGUAGE_CODE = "es"
TIME_ZONE = "UTC"
USE_I18N = False
USE_TZ = True

# Ruta base del sitio: "/" en local; "/RubiqWeb/" en GitHub Pages (la pone el workflow).
SITE_BASE_PATH = "/" + os.environ.get("SITE_BASE_PATH", "/").strip("/")
STATIC_URL = SITE_BASE_PATH.rstrip("/") + "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

# --- Rubiq ---
DRIVE_FOLDER_URL = os.environ.get("DRIVE_FOLDER_URL", "")
GOOGLE_API_KEY = os.environ.get("GOOGLE_API_KEY", "")  # opcional
AUDIO_CACHE_DIR = BASE_DIR / ".cache" / "audio"
BUILD_DIR = BASE_DIR / "dist"  # salida de `manage.py build`
SONGS_META_FILE = BASE_DIR / "data" / "songs.json"
LOGO_VARIANT = os.environ.get("RUBIQ_LOGO", "vintage")  # vintage | futurista

# (clave en .env, etiqueta visible). Solo se muestran las que tengan URL.
SOCIAL_LINKS = [
    ("SOCIAL_SPOTIFY", "Spotify"),
    ("SOCIAL_APPLE_MUSIC", "Apple Music"),
    ("SOCIAL_YOUTUBE", "YouTube"),
    ("SOCIAL_BANDCAMP", "Bandcamp"),
    ("SOCIAL_SOUNDCLOUD", "SoundCloud"),
    ("SOCIAL_INSTAGRAM", "Instagram"),
    ("SOCIAL_TIKTOK", "TikTok"),
    ("SOCIAL_X", "X"),
    ("SOCIAL_FACEBOOK", "Facebook"),
    ("SOCIAL_EMAIL", "Correo"),
]
