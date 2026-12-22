from rest_framework import serializers

from products.models import Product, ProductVariant
from products.serializers import ProductSerializer, ProductVariantSerializer

from .models import CartItem


class CartItemSerializer(serializers.ModelSerializer):

    product = ProductSerializer(read_only=True)

    product_id = serializers.PrimaryKeyRelatedField(
        queryset=Product.objects.filter(is_active=True),
        source='product',
        write_only=True
    )

    variant = ProductVariantSerializer(read_only=True)

    variant_id = serializers.PrimaryKeyRelatedField(
        queryset=ProductVariant.objects.filter(is_active=True),
        source='variant',
        write_only=True,
        required=False,
        allow_null=True,
    )

    selected_color = serializers.CharField(
        max_length=80,
        required=False,
        allow_blank=True,
        default='',
    )

    quantity = serializers.IntegerField(
        min_value=1,
        default=1
    )

    unit_price = serializers.SerializerMethodField()
    available_stock = serializers.SerializerMethodField()

    class Meta:
        model = CartItem
        fields = [
            'id',
            'product',
            'product_id',
            'variant',
            'variant_id',
            'selected_color',
            'quantity',
            'unit_price',
            'available_stock',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'unit_price', 'available_stock', 'created_at', 'updated_at']

    def get_unit_price(self, obj):
        if obj.variant:
            return str(obj.variant.price)
        return str(obj.product.price)

    def get_available_stock(self, obj):
        if obj.variant:
            return obj.variant.stock
        return obj.product.stock

    def validate_selected_color(self, value):
        return (value or '').strip()

    def validate(self, attrs):
        product = attrs.get('product') or (
            self.instance.product if self.instance is not None else None
        )
        variant = attrs.get('variant') if 'variant' in attrs else (
            self.instance.variant if self.instance is not None else None
        )

        if variant is not None and product is not None:
            if variant.product_id != product.id:
                raise serializers.ValidationError({
                    'variant_id': 'Selected variant does not belong to this product.'
                })
            if not variant.is_active:
                raise serializers.ValidationError({
                    'variant_id': 'Selected variant is no longer available.'
                })

        return attrs
