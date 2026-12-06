# Rubiq — sitio web

Django, sin base de datos. Una sola página que recorre un día completo al hacer scroll:

| Fase | Sección | Qué pasa |
|---|---|---|
| Alba | `#alba` | El sol oscuro (agujero negro) nace tras el paraje; aparece el logo. |
| Día | `.day` | El sol cruza el cielo. |
| Ocaso | `#ocaso` | Fundido a la explicación del proyecto (seis sensaciones, en el orden de las caras). |
| Medianoche | `#medianoche` | Reproductor conectado a Drive. |
| Alba | `#regreso` | Redes sociales; el sol vuelve a nacer. |

La fase del cielo se ancla a los elementos con `data-phase` en `web/templates/web/index.html`.

## Arranque

```bash
pip install -r requirements.txt
cp .env.example .env      # y rellena DRIVE_FOLDER_URL
python manage.py runserver
```

## Canciones (Google Drive)

1. Comparte la carpeta como **"Cualquier persona con el enlace"**.
2. Pon su URL en `DRIVE_FOLDER_URL`.
3. Opcional, más fiable: `GOOGLE_API_KEY` con la Drive API habilitada. Sin key se lee la vista pública embebida de la carpeta.

El servidor recorre la carpeta (caché de 5 min), crea un espacio por cada archivo de audio y sirve el audio desde `/audio/<id>/`, guardándolo en `.cache/audio/` (necesario para que el navegador pueda analizar frecuencias sin bloqueos CORS).

En el navegador, cada canción se analiza:

- **Tempo** (autocorrelación de ataques, se guarda en `localStorage`):
  `< 92 BPM` → mar a medianoche · `92–138` → estrellas y nebulosas · `> 138` → desierto con oasis.
  Si una canción se detecta mal, fija su BPM en `data/songs.json` (`"bpm": 84`). El título del archivo se empareja por slug (se ignoran prefijos como `01 - `).
- **Graves muy bajos (20–90 Hz)** → rayos (mar, desierto) o supernovas (espacio).
- **Agudos muy altos (6–14 kHz)** → lluvia de meteoros (mar), lluvia de estrellas (espacio) o llamaradas solares (desierto).

## Redes

Variables `SOCIAL_*` en `.env`. Solo se muestran las que tengan URL; sin ninguna, aparece "Las señales se encienden pronto."

## Pendientes / propuestas (según RUBIQ_CONTEXT.md)

- **Logo [pendiente]:** el wordmark actual es una aproximación en CSS de la versión vintage/futurista. Cambia con `RUBIQ_LOGO=vintage|futurista` o `?logo=futurista`. Sustituir por los SVG cuando estén.
- **Tipografía [propuesta]:** Playfair Display (títulos) + IBM Plex Mono (texto).
- **Frase "Un solo origen. Muchas caras." [propuesta]:** derivada de la frase de posicionamiento no aprobada.
- `face_color`, descripción, portada, fechas y links por canción siguen en `null` en `data/songs.json`.

## Producción

`DJANGO_DEBUG=0`, `DJANGO_SECRET_KEY` real, `DJANGO_ALLOWED_HOSTS` con el dominio, y `python manage.py collectstatic` (sirve `staticfiles/` con tu servidor web o WhiteNoise).

## Licencia

El código se distribuye bajo licencia [MIT](LICENSE). El nombre Rubiq, el logo, los textos, las imágenes y el audio son © 2026 José Sánchez, todos los derechos reservados. Detalles en [LICENSE](LICENSE).
