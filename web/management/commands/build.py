"""Genera la versión estática del sitio en dist/ (para GitHub Pages).

Usa las mismas vistas y plantillas que `runserver`: renderiza la página,
descarga las canciones de Drive y copia los archivos estáticos.
"""
import shutil

from django.conf import settings
from django.contrib.staticfiles import finders
from django.core.management.base import BaseCommand, CommandError
from django.test import RequestFactory

from web import drive, views


class Command(BaseCommand):
    help = "Genera el sitio estático en dist/."

    def handle(self, *args, **options):
        out = settings.BUILD_DIR
        if out.exists():
            shutil.rmtree(out)
        out.mkdir()

        # Canciones. Si Drive falla se aborta, para no publicar una web sin música.
        try:
            files = drive.list_audio()
        except drive.DriveError as e:
            raise CommandError(e) from e
        if not files:
            raise CommandError("La carpeta de Drive no tiene canciones (¿falta DRIVE_FOLDER_URL?).")
        (out / "audio").mkdir()
        for f in files:
            self.stdout.write(f"  audio  {f['name']}")
            try:
                src = drive.cached_audio(f["id"])
            except drive.DriveError as e:
                raise CommandError(f"{f['name']}: {e}") from e
            shutil.copyfile(src, out / "audio" / f"{f['id']}.{views.audio_ext(f['name'])}")

        # Página.
        response = views.index(RequestFactory().get("/"))
        (out / "index.html").write_bytes(response.content)

        # Archivos estáticos (CSS/JS).
        for finder in finders.get_finders():
            for path, storage in finder.list([]):
                dest = out / "static" / path
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(storage.path(path), dest)

        self.stdout.write(self.style.SUCCESS(f"Sitio generado en {out} ({len(files)} canciones)."))
