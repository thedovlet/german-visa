from django.urls import re_path
from . import views

urlpatterns = [
    # Exclude 'static/' strings from the proxy catch-all to allow Django to serve them
    re_path(r'^(?!static/)(?P<path>.*)$', views.ProxyView.as_view(), name='proxy'),
]
