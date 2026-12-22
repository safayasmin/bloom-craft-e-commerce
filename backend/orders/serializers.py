from rest_framework import serializers

from products.serializers import resolve_product_media_url

from .models import Order, OrderItem


class OrderItemSerializer(serializers.ModelSerializer):
    product_img = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = [
            "id",
            "product",
            "variant",
            "product_name",
            "product_img",
            "selected_size",
            "selected_flower_count",
            "selected_color",
            "quantity",
            "price",
            "subtotal",
        ]

    def get_product_img(self, obj):
        if not obj.product:
            return ""
        return resolve_product_media_url(
            self.context.get("request"),
            obj.product.img or "",
        )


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
