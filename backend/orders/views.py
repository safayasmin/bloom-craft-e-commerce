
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


RAZORPAY_PENDING_SESSION_KEY = "pending_razorpay_checkout"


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
                raise ValidationError({field: "This field is required."})
            shipping_data[field] = value.strip()

        cart_items = list(
            CartItem.objects.filter(user=request.user).select_related("product")
        )

        if not cart_items:
            return Response(
                {"detail": "Your cart is empty."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        total = Decimal("0.00")
        checkout_items = []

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

            if product.stock is not None and item.quantity > product.stock:
                return Response(
                    {"detail": f"Insufficient stock for '{product.title}'."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            price = Decimal(str(product.price))
            subtotal = price * item.quantity
            total += subtotal
            checkout_items.append(
                {
                    "product_id": product.id,
                    "product_name": product.title,
                    "quantity": item.quantity,
                    "price": str(price),
                    "subtotal": str(subtotal),
                }
            )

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
        except razorpay.errors.BadRequestError as e:
            # Surface real Razorpay rejection (e.g. invalid/inactive credentials) instead of masking as 502.
            return Response(
                {"detail": f"Razorpay order creation failed: {str(e)}"},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except (razorpay.errors.GatewayError, razorpay.errors.ServerError):
            return Response(
                {"detail": "Could not create Razorpay order. Please try again."},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        except Exception:
            return Response(
                {"detail": "Could not create Razorpay order. Please try again."},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        razorpay_order_id = razorpay_order.get("id")
        if not razorpay_order_id:
            return Response(
                {"detail": "Could not create Razorpay order. Please try again."},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        # Store pending checkout server-side (not a paid/saved order) for verification.
        request.session[RAZORPAY_PENDING_SESSION_KEY] = {
            "razorpay_order_id": razorpay_order_id,
            "amount_paise": amount_paise,
            "amount_rupees": str(total),
            "currency": razorpay_order.get("currency", "INR"),
            "shipping": shipping_data,
            "items": checkout_items,
        }
        request.session.modified = True

        return Response(
            {
                "key_id": key_id,
                "razorpay_order_id": razorpay_order_id,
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


class RazorpayVerifyPaymentView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        key_id = settings.RAZORPAY_KEY_ID
        key_secret = settings.RAZORPAY_KEY_SECRET

        if not key_id or not key_secret:
            return Response(
                {"detail": "Razorpay test credentials are not configured on the server."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        razorpay_order_id = request.data.get("razorpay_order_id")
        razorpay_payment_id = request.data.get("razorpay_payment_id")
        razorpay_signature = request.data.get("razorpay_signature")

        if not all(
            isinstance(v, str) and v.strip()
            for v in [razorpay_order_id, razorpay_payment_id, razorpay_signature]
        ):
            return Response(
                {"detail": "Missing payment verification details."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        razorpay_order_id = razorpay_order_id.strip()
        razorpay_payment_id = razorpay_payment_id.strip()
        razorpay_signature = razorpay_signature.strip()

        # Idempotent: if this payment was already verified and order created, return it.
        existing = Order.objects.filter(
            user=request.user,
            razorpay_order_id=razorpay_order_id,
            razorpay_payment_id=razorpay_payment_id,
            payment_method="razorpay",
            payment_status="paid",
        ).first()
        if existing:
            return Response(
                {
                    "detail": "Payment already verified.",
                    "order_number": existing.order_number,
                    "total_amount": str(existing.total_amount),
                    "payment_method": "Razorpay",
                },
                status=status.HTTP_200_OK,
            )

        pending = request.session.get(RAZORPAY_PENDING_SESSION_KEY)
        if (
            not isinstance(pending, dict)
            or pending.get("razorpay_order_id") != razorpay_order_id
        ):
            return Response(
                {"detail": "Pending checkout not found for this payment. Please try again."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Verify signature securely on backend.
        client = razorpay.Client(auth=(key_id, key_secret))
        try:
            client.utility.verify_payment_signature(
                {
                    "razorpay_order_id": razorpay_order_id,
                    "razorpay_payment_id": razorpay_payment_id,
                    "razorpay_signature": razorpay_signature,
                }
            )
        except razorpay.errors.SignatureVerificationError:
            return Response(
                {"detail": "Payment verification failed."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except Exception:
            return Response(
                {"detail": "Could not verify payment right now. Please try again."},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        shipping = pending.get("shipping") or {}
        items = pending.get("items") or []
        if not items:
            return Response(
                {"detail": "Pending checkout is invalid. Please try again."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            # Duplicate verification/payment guard (race-safe check inside transaction).
            existing = (
                Order.objects.select_for_update()
                .filter(
                    razorpay_order_id=razorpay_order_id,
                    payment_method="razorpay",
                    payment_status="paid",
                )
                .first()
            )
            if existing:
                if existing.user_id != request.user.id:
                    return Response(
                        {"detail": "Payment verification failed."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                return Response(
                    {
                        "detail": "Payment already verified.",
                        "order_number": existing.order_number,
                        "total_amount": str(existing.total_amount),
                        "payment_method": "Razorpay",
                    },
                    status=status.HTTP_200_OK,
                )

            # Re-validate current cart/products and compute total from DB (never trust frontend).
            cart_items = list(
                CartItem.objects.select_for_update()
                .filter(user=request.user)
                .select_related("product")
            )
            if not cart_items:
                return Response(
                    {"detail": "Your cart is empty. Unable to create order."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Ensure cart still matches the pending checkout snapshot.
            cart_map = {ci.product_id: ci for ci in cart_items}
            if len(cart_map) != len(items):
                return Response(
                    {"detail": "Cart changed after payment was started. Please place the order again."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            total = Decimal("0.00")
            order_items_data = []
            for snap in items:
                product_id = snap.get("product_id")
                cart_item = cart_map.get(product_id)
                if not cart_item:
                    return Response(
                        {"detail": "Cart changed after payment was started. Please place the order again."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                product = cart_item.product
                if not product.is_active:
                    return Response(
                        {"detail": f"'{product.title}' is no longer available."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                qty = int(snap.get("quantity", 0))
                if cart_item.quantity != qty or qty < 1:
                    return Response(
                        {"detail": "Cart changed after payment was started. Please place the order again."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                if product.stock is not None and qty > product.stock:
                    return Response(
                        {"detail": f"Insufficient stock for '{product.title}'."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                price = Decimal(str(product.price))
                # Also ensure price matches snapshot amount context (server-side source of truth is DB).
                subtotal = price * qty
                total += subtotal
                order_items_data.append((product, product.title, qty, price, subtotal))

            if total <= 0:
                return Response(
                    {"detail": "Invalid order amount."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Validate amount against the pending Razorpay order amount we created.
            expected_paise = int(total * 100)
            if expected_paise != int(pending.get("amount_paise", -1)):
                return Response(
                    {"detail": "Order amount mismatch. Please place the order again."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            order = Order.objects.create(
                order_number=f"BC-{uuid.uuid4().hex[:12].upper()}",
                user=request.user,
                full_name=str(shipping.get("full_name", "")).strip(),
                phone=str(shipping.get("phone", "")).strip(),
                address=str(shipping.get("address", "")).strip(),
                city=str(shipping.get("city", "")).strip(),
                state=str(shipping.get("state", "")).strip(),
                pincode=str(shipping.get("pincode", "")).strip(),
                payment_method="razorpay",
                payment_status="paid",
                order_status="confirmed",
                total_amount=total,
                razorpay_order_id=razorpay_order_id,
                razorpay_payment_id=razorpay_payment_id,
            )

            for product, product_name, qty, price, subtotal in order_items_data:
                OrderItem.objects.create(
                    order=order,
                    product=product,
                    product_name=product_name,
                    quantity=qty,
                    price=price,
                    subtotal=subtotal,
                )

            CartItem.objects.filter(user=request.user).delete()

        # Clear pending checkout only after successful DB commit.
        request.session.pop(RAZORPAY_PENDING_SESSION_KEY, None)
        request.session.modified = True

        return Response(
            {
                "detail": "Payment verified successfully.",
                "order_number": order.order_number,
                "total_amount": str(order.total_amount),
                "payment_method": "Razorpay",
            },
            status=status.HTTP_200_OK,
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
