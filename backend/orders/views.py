
from decimal import Decimal
import uuid

import razorpay

from django.conf import settings
from django.db import transaction

from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from cart.models import CartItem

from .models import Order, OrderItem
from .serializers import OrderSerializer


class RazorpayCreateOrderView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        key_id = settings.RAZORPAY_KEY_ID
        key_secret = settings.RAZORPAY_KEY_SECRET

        if not key_id or not key_secret:
            return Response(
                {
                    "detail": "Razorpay test credentials are not configured on the server."
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        cart_items = (
            CartItem.objects.filter(user=request.user)
            .select_related("product")
        )

        if not cart_items.exists():
            return Response(
                {"detail": "Your cart is empty."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        total = Decimal("0.00")

        for item in cart_items:
            product = item.product

            if not product.is_active:
                return Response(
                    {"detail": f"'{product.title}' is no longer available."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if item.quantity < 1:
                return Response(
                    {"detail": "Invalid cart quantity."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            total += Decimal(str(product.price)) * item.quantity

        if total <= 0:
            return Response(
                {"detail": "Invalid order amount."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        amount_paise = int(total * 100)

        client = razorpay.Client(auth=(key_id, key_secret))

        try:
            razorpay_order = client.order.create(
                {
                    "amount": amount_paise,
                    "currency": "INR",
                    "payment_capture": 1,
                }
            )
        except Exception:
            return Response(
                {
                    "detail": "Could not create Razorpay order. Please try again."
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        return Response(
            {
                "key_id": key_id,
                "razorpay_order_id": razorpay_order.get("id"),
                "amount": razorpay_order.get("amount", amount_paise),
                "currency": razorpay_order.get("currency", "INR"),
                "amount_rupees": str(total),
                "prefill": {
                    "name": (
                        request.user.get_full_name()
                        or request.user.username
                        or ""
                    ),
                    "email": request.user.email or "",
                },
            },
            status=status.HTTP_201_CREATED,
        )


class CODCreateOrderView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        required_fields = [
            "full_name",
            "phone",
            "address",
            "city",
            "state",
            "pincode",
        ]

        shipping_data = {}

        for field in required_fields:
            value = request.data.get(field)

            if not isinstance(value, str) or not value.strip():
                raise ValidationError({
                    field: "This field is required."
                })

            shipping_data[field] = value.strip()

        cart_items = list(
            CartItem.objects.filter(user=request.user)
            .select_related("product")
        )

        if not cart_items:
            raise ValidationError({"detail": "Your cart is empty."})

        total = Decimal("0.00")

        for item in cart_items:
            product = item.product

            if not product.is_active:
                raise ValidationError({
                    "detail": f"'{product.title}' is no longer available."
                })

            if item.quantity < 1:
                raise ValidationError({
                    "detail": "Invalid cart quantity."
                })

            total += Decimal(str(product.price)) * item.quantity

        if total <= 0:
            raise ValidationError({"detail": "Invalid order amount."})

        with transaction.atomic():
            order = Order.objects.create(
                order_number=f"BC-{uuid.uuid4().hex[:12].upper()}",
                user=request.user,
                full_name=shipping_data["full_name"],
                phone=shipping_data["phone"],
                address=shipping_data["address"],
                city=shipping_data["city"],
                state=shipping_data["state"],
                pincode=shipping_data["pincode"],
                payment_method="cod",
                payment_status="pending",
                order_status="confirmed",
                total_amount=total,
            )

            for item in cart_items:
                product = item.product
                price = Decimal(str(product.price))
                subtotal = price * item.quantity

                OrderItem.objects.create(
                    order=order,
                    product=product,
                    product_name=product.title,
                    quantity=item.quantity,
                    price=price,
                    subtotal=subtotal,
                )

            CartItem.objects.filter(
                user=request.user,
                id__in=[item.id for item in cart_items],
            ).delete()

        serializer = OrderSerializer(order)

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED,
        )


class MyOrdersView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        orders = (
            Order.objects
            .filter(user=request.user)
            .prefetch_related("items__product")
            .order_by("-created_at")
        )

        serializer = OrderSerializer(
            orders,
            many=True,
            context={"request": request},
        )

        return Response(
            serializer.data,
            status=status.HTTP_200_OK,
        )
