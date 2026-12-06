from django.urls import path

from . import views

urlpatterns = [
    path("", views.index, name="index"),
    path("audio/<str:file_id>/", views.audio, name="audio"),
]
