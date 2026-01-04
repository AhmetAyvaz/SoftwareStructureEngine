"""
Page Serializers
"""
from rest_framework import serializers
from .models import Page, PageButton
from apps.metadata.serializers import TableMetadataSerializer


class PageButtonSerializer(serializers.ModelSerializer):
    class Meta:
        model = PageButton
        fields = '__all__'


class PageSerializer(serializers.ModelSerializer):
    custom_buttons = PageButtonSerializer(many=True, read_only=True)
    base_table_info = TableMetadataSerializer(source='base_table', read_only=True)

    class Meta:
        model = Page
        fields = [
            'id',
            'title',
            'slug',
            'description',
            'icon',
            'base_table',
            'base_table_info',
            'default_filters',
            'visible_columns',
            'default_sort',
            'default_sort_order',
            'page_size',
            'allow_create',
            'allow_edit',
            'allow_delete',
            'allow_export',
            'custom_buttons',
            'order',
            'is_active',
            'is_visible_in_menu',
            'created_at',
            'updated_at',
        ]


class PageListSerializer(serializers.ModelSerializer):
    """Simplified for menu/list views"""
    table_name = serializers.CharField(source='base_table.table_name', read_only=True)

    class Meta:
        model = Page
        fields = ['id', 'title', 'slug', 'icon', 'description', 'table_name', 'order']
