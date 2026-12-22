from rest_framework import serializers

from orders.models import Order, OrderItem
from products.serializers import resolve_product_media_url


class AdminOrderItemSerializer(serializers.ModelSerializer):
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
        read_only_fields = fields

    def get_product_img(self, obj):
        if not obj.product:
            return ""
        return resolve_product_media_url(
            self.context.get("request"),
            obj.product.img or "",
        )


class AdminOrderListSerializer(serializers.ModelSerializer):
    username = serializers.CharField(
        source="user.username",
        read_only=True,
    )
    email = serializers.EmailField(
        source="user.email",
        read_only=True,
    )
    customer_name = serializers.CharField(
        source="full_name",
        read_only=True,
    )
    item_count = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "username",
            "email",
            "customer_name",
            "full_name",
            "payment_method",
            "payment_status",
            "order_status",
            "total_amount",
            "item_count",
            "created_at",
        ]
        read_only_fields = fields

    def get_item_count(self, obj):
        if hasattr(obj, "item_count"):
            return obj.item_count or 0

        return sum(
            item.quantity for item in obj.items.all()
        )


class AdminOrderDetailSerializer(AdminOrderListSerializer):
    items = AdminOrderItemSerializer(
        many=True,
        read_only=True,
    )

    class Meta(AdminOrderListSerializer.Meta):
        fields = AdminOrderListSerializer.Meta.fields + [
            "phone",
            "address",
            "city",
            "state",
            "pincode",
            "razorpay_order_id",
            "razorpay_payment_id",
            "items",
            "updated_at",
        ]
        read_only_fields = fields


class AdminOrderStatusSerializer(serializers.Serializer):
    order_status = serializers.ChoiceField(
        choices=Order.ORDER_STATUS_CHOICES,
    )

    def validate(self, attrs):
        unexpected_fields = set(
            self.initial_data.keys()
        ) - {"order_status"}

        if unexpected_fields:
            raise serializers.ValidationError(
                {
                    field: "This field cannot be updated."
                    for field in sorted(unexpected_fields)
                }
            )

        return attrs
