"""
URL Configuration for Metadata-Driven Dynamic Application Engine
"""
from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/', include('apps.authentication.urls')),
    path('api/metadata/', include('apps.metadata.urls')),
    path('api/database/', include('apps.database_manager.urls')),
    path('api/actions/', include('apps.action_dispatcher.urls')),
    path('api/errors/', include('apps.error_logging.urls')),
    path('api/schema/', include('apps.schema_builder.urls')),
    path('api/', include('apps.pages.urls')),  # Pages API
]

# Serve media and PDF files in development
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    from django.views.static import serve
    urlpatterns += [
        path('pdfs/<path:path>', serve, {'document_root': settings.PDF_ROOT}),
    ]
