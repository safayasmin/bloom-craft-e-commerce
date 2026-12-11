
from rest_framework import serializers

from .models import Order, OrderItem


class OrderItemSerializer(serializers.ModelSerializer):
    product_img = serializers.CharField(
        source="product.img",
        read_only=True,
    )

    class Meta:
        model = OrderItem
        fields = [
            "id",
            "product",
            "product_name",
            "product_img",
            "quantity",
            "price",
            "subtotal",
        ]


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "full_name",
            "phone",
            "address",
            "city",
            "state",
            "pincode",
            "payment_method",
            "payment_status",
            "order_status",
            "total_amount",
            "razorpay_order_id",
            "razorpay_payment_id",
            "items",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields
