"""
Page Views
"""
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from .models import Page, PageButton
from .serializers import PageSerializer, PageListSerializer, PageButtonSerializer


class PageViewSet(viewsets.ModelViewSet):
    queryset = Page.objects.filter(is_active=True)
    permission_classes = [AllowAny]
    lookup_field = 'slug'

    def get_serializer_class(self):
        if self.action == 'list':
            return PageListSerializer
        return PageSerializer

    def get_queryset(self):
        queryset = super().get_queryset()

        # Filter for menu
        if self.request.query_params.get('menu') == 'true':
            queryset = queryset.filter(is_visible_in_menu=True)

        return queryset.order_by('order', 'title')

    @action(detail=True, methods=['get'])
    def data(self, request, slug=None):
        """
        Get page data with applied filters
        Proxy to the underlying table data endpoint
        """
        page = self.get_object()

        # Get table data with page's default filters
        from apps.metadata.views import TableMetadataViewSet

        table_view = TableMetadataViewSet()
        table_view.request = request
        table_view.kwargs = {'table_name': page.base_table.table_name}

        # Merge page filters with request filters
        filters = page.default_filters.copy()
        if request.query_params.get('filters'):
            import json
            user_filters = json.loads(request.query_params.get('filters'))
            filters.update(user_filters)

        # Override request params
        request._request.GET = request._request.GET.copy()
        if filters:
            import json
            request._request.GET['filters'] = json.dumps(filters)

        return table_view.get_table_data(request, page.base_table.table_name)


class PageButtonViewSet(viewsets.ModelViewSet):
    queryset = PageButton.objects.all()
    serializer_class = PageButtonSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        queryset = super().get_queryset()

        # Filter by page
        page_id = self.request.query_params.get('page')
        if page_id:
            queryset = queryset.filter(page_id=page_id)

        return queryset.filter(is_active=True).order_by('order')
