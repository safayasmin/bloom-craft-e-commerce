from django.contrib import admin

from .models import Order, OrderItem, PendingRazorpayCheckout


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = (
        "product",
        "variant",
        "product_name",
        "selected_size",
        "selected_flower_count",
        "selected_color",
        "quantity",
        "price",
        "subtotal",
    )


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        "order_number",
        "user",
        "payment_method",
        "payment_status",
        "order_status",
        "stock_deducted",
        "total_amount",
        "created_at",
    )
    list_filter = ("payment_method", "payment_status", "order_status", "stock_deducted")
    search_fields = ("order_number", "user__email", "razorpay_order_id", "razorpay_payment_id")
    readonly_fields = ("order_number", "created_at", "updated_at")
    inlines = [OrderItemInline]


@admin.register(OrderItem)
class OrderItemAdmin(admin.ModelAdmin):
    list_display = (
        "order",
        "product_name",
        "selected_size",
        "selected_flower_count",
        "selected_color",
        "quantity",
        "price",
        "subtotal",
    )
    search_fields = ("order__order_number", "product_name")


@admin.register(PendingRazorpayCheckout)
class PendingRazorpayCheckoutAdmin(admin.ModelAdmin):
    list_display = (
        "razorpay_order_id",
        "user",
        "status",
        "total_amount",
        "order",
        "created_at",
    )
    list_filter = ("status", "currency")
    search_fields = ("razorpay_order_id", "razorpay_payment_id", "user__email")
    readonly_fields = ("created_at", "updated_at")
