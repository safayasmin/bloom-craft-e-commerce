
from rest_framework import serializers
from .models import Product


class ProductSerializer(serializers.ModelSerializer):

    class Meta:
        model = Product

        fields = [
            'id',
            'title',
            'price',
            'img',
            'category',
            'stock',
            'description',
            'is_active',
            'created_at',
            'updated_at',
        ]

        read_only_fields = [
            'id',
            'created_at',
            'updated_at',
        ]


class AdminProductSerializer(serializers.ModelSerializer):

    description = serializers.CharField(
        required=False,
        allow_blank=True,
        default='',
    )

    stock = serializers.IntegerField(
        required=False,
        allow_null=True,
        min_value=0,
    )

    class Meta:
        model = Product

        fields = [
            'id',
            'title',
            'price',
            'img',
            'category',
            'description',
            'stock',
            'is_active',
            'created_at',
            'updated_at',
        ]

        read_only_fields = [
            'id',
            'created_at',
            'updated_at',
        ]

    def validate_title(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                'Product name is required.'
            )

        return value

    def validate_img(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                'Image URL is required.'
            )

        return value

    def validate_price(self, value):
        if value <= 0:
            raise serializers.ValidationError(
                'Price must be greater than zero.'
            )

        return value
