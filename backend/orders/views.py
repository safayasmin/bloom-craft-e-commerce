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
from products.models import Product, ProductVariant

from .models import Order, OrderItem, PendingRazorpayCheckout
from .serializers import OrderSerializer


REQUIRED_SHIPPING_FIELDS = (
    "full_name",
    "phone",
    "address",
    "city",
    "state",
    "pincode",
)


def _validate_shipping_data(data):
    """Validate and strip shipping fields shared across COD and Razorpay flows."""
    shipping_data = {}
    for field in REQUIRED_SHIPPING_FIELDS:
        value = data.get(field)
        if not isinstance(value, str) or not value.strip():
            raise ValidationError({field: "This field is required."})
        shipping_data[field] = value.strip()
    return shipping_data


def _prepare_cart_order_lines(cart_items):
    """Validate cart items and compute server-side line totals from DB product/variant prices."""
    if not cart_items:
        raise ValidationError({"detail": "Your cart is empty."})

    total = Decimal("0.00")
    order_lines = []
    for item in cart_items:
        product = item.product
        variant = item.variant
        selected_color = (item.selected_color or "").strip()

        if not product.is_active:
            raise ValidationError(
                {"detail": f"'{product.title}' is no longer available."}
            )
        if item.quantity < 1:
            raise ValidationError({"detail": "Invalid cart quantity."})

        if variant is not None:
            if variant.product_id != product.id or not variant.is_active:
                raise ValidationError(
                    {"detail": f"Selected option for '{product.title}' is no longer available."}
                )
            if item.quantity > variant.stock:
                raise ValidationError(
                    {
                        "detail": (
                            f"Insufficient stock for '{product.title}' ({variant.size})."
                        )
                    }
                )
            price = Decimal(str(variant.price))
            selected_size = variant.size
            selected_flower_count = variant.flower_count
        else:
            if product.stock is not None and item.quantity > product.stock:
                raise ValidationError(
                    {"detail": f"Insufficient stock for '{product.title}'."}
                )
            price = Decimal(str(product.price))
            selected_size = ""
            selected_flower_count = None

        subtotal = price * item.quantity
        total += subtotal
        order_lines.append(
            (
                product,
                variant,
                product.title,
                selected_size,
                selected_flower_count,
                selected_color,
                item.quantity,
                price,
                subtotal,
            )
        )

    if total <= 0:
        raise ValidationError({"detail": "Invalid order amount."})

    return total, order_lines


def _lock_and_deduct_stock(items_with_qty):
    """Lock products & variants in deterministic PK order, verify stock, and deduct quantities."""
    qty_by_product = {}
    qty_by_variant = {}
    all_product_ids = set()

    for entry in items_with_qty:
        if len(entry) == 2:
            product_id, qty = entry
            variant_id = None
        else:
            product_id, variant_id, qty = entry

        all_product_ids.add(product_id)
        if variant_id is not None:
            qty_by_variant[variant_id] = qty_by_variant.get(variant_id, 0) + qty
        else:
            qty_by_product[product_id] = qty_by_product.get(product_id, 0) + qty

    ordered_product_ids = sorted(all_product_ids)
    locked_products = {
        product.id: product
        for product in Product.objects.select_for_update().filter(id__in=ordered_product_ids)
    }

    ordered_variant_ids = sorted(qty_by_variant.keys())
    locked_variants = {
        variant.id: variant
        for variant in ProductVariant.objects.select_for_update().filter(
            id__in=ordered_variant_ids
        )
    }

    for entry in items_with_qty:
        product_id = entry[0]
        variant_id = entry[1] if len(entry) > 2 else None
        qty = entry[-1]

        product = locked_products.get(product_id)
        if not product or not product.is_active:
            title = product.title if product else f"Product {product_id}"
            return False, f"'{title}' is no longer available.", locked_products, locked_variants
        if qty < 1:
            return False, "Invalid order quantity.", locked_products, locked_variants

        if variant_id is not None:
            variant = locked_variants.get(variant_id)
            if not variant or variant.product_id != product_id or not variant.is_active:
                return (
                    False,
                    f"Selected variant for '{product.title}' is no longer available.",
                    locked_products,
                    locked_variants,
                )

    for product_id, qty in qty_by_product.items():
        product = locked_products[product_id]
        if product.stock is not None and qty > product.stock:
            return (
                False,
                f"Insufficient stock for '{product.title}'.",
                locked_products,
                locked_variants,
            )

    for variant_id, qty in qty_by_variant.items():
        variant = locked_variants[variant_id]
        if qty > variant.stock:
            product = locked_products[variant.product_id]
            return (
                False,
                f"Insufficient stock for '{product.title}' ({variant.size}).",
                locked_products,
                locked_variants,
            )

    for product_id, qty in qty_by_product.items():
        product = locked_products[product_id]
        if product.stock is not None:
            product.stock -= qty
            product.save(update_fields=["stock"])

    for variant_id, qty in qty_by_variant.items():
        variant = locked_variants[variant_id]
        variant.stock -= qty
        variant.save(update_fields=["stock"])

    return True, "", locked_products, locked_variants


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

        shipping_data = _validate_shipping_data(request.data)

        cart_items = list(
            CartItem.objects.filter(user=request.user).select_related("product", "variant")
        )
        total, order_lines = _prepare_cart_order_lines(cart_items)

        checkout_items = [
            {
                "product_id": product.id,
                "variant_id": variant.id if variant else None,
                "product_name": title,
                "selected_size": selected_size,
                "selected_flower_count": selected_flower_count,
                "selected_color": selected_color,
                "quantity": qty,
                "price": str(price),
                "subtotal": str(subtotal),
            }
            for (
                product,
                variant,
                title,
                selected_size,
                selected_flower_count,
                selected_color,
                qty,
                price,
                subtotal,
            ) in order_lines
        ]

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

        currency = razorpay_order.get("currency", "INR")
        PendingRazorpayCheckout.objects.create(
            user=request.user,
            razorpay_order_id=razorpay_order_id,
            amount_paise=amount_paise,
            total_amount=total,
            currency=currency,
            full_name=shipping_data["full_name"],
            phone=shipping_data["phone"],
            address=shipping_data["address"],
            city=shipping_data["city"],
            state=shipping_data["state"],
            pincode=shipping_data["pincode"],
            items_snapshot=checkout_items,
            status="pending",
        )

        return Response(
            {
                "key_id": key_id,
                "razorpay_order_id": razorpay_order_id,
                "amount": razorpay_order.get("amount", amount_paise),
                "currency": currency,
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

        # Verify HMAC signature on backend before updating or creating any order.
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

        with transaction.atomic():
            pending = (
                PendingRazorpayCheckout.objects.select_for_update()
                .filter(razorpay_order_id=razorpay_order_id)
                .first()
            )
            if not pending:
                return Response(
                    {"detail": "Pending checkout not found for this payment. Please try again."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if pending.user_id != request.user.id:
                return Response(
                    {"detail": "You do not have permission to verify this payment."},
                    status=status.HTTP_403_FORBIDDEN,
                )

            # Idempotent return when the same Razorpay order was already verified.
            if pending.status == "paid" and pending.order_id:
                existing_order = pending.order
                return Response(
                    {
                        "detail": "Payment already verified.",
                        "order_number": existing_order.order_number,
                        "total_amount": str(existing_order.total_amount),
                        "payment_method": "Razorpay",
                    },
                    status=status.HTTP_200_OK,
                )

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
                        {"detail": "You do not have permission to verify this payment."},
                        status=status.HTTP_403_FORBIDDEN,
                    )
                pending.status = "paid"
                pending.razorpay_payment_id = pending.razorpay_payment_id or razorpay_payment_id
                pending.order = existing
                pending.save(update_fields=["status", "razorpay_payment_id", "order", "updated_at"])
                return Response(
                    {
                        "detail": "Payment already verified.",
                        "order_number": existing.order_number,
                        "total_amount": str(existing.total_amount),
                        "payment_method": "Razorpay",
                    },
                    status=status.HTTP_200_OK,
                )

            if pending.status == "failed" or pending.is_expired():
                if pending.status == "pending":
                    pending.status = "failed"
                    pending.save(update_fields=["status", "updated_at"])
                return Response(
                    {"detail": "Checkout session expired. Please initiate payment again."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            items = pending.items_snapshot or []
            if not items:
                return Response(
                    {"detail": "Pending checkout is invalid. Please try again."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            cart_items = list(
                CartItem.objects.select_for_update()
                .filter(user=request.user)
                .select_related("product", "variant")
            )
            if not cart_items:
                return Response(
                    {"detail": "Your cart is empty. Unable to create order."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            cart_map = {
                (ci.product_id, ci.variant_id, (ci.selected_color or "").strip()): ci
                for ci in cart_items
            }
            if len(cart_map) != len(items):
                return Response(
                    {"detail": "Cart changed after payment was started. Please place the order again."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            items_with_snapshot = []
            for snap in items:
                product_id = snap.get("product_id")
                variant_id = snap.get("variant_id")
                selected_color = (snap.get("selected_color") or "").strip()
                cart_item = cart_map.get((product_id, variant_id, selected_color))
                qty = int(snap.get("quantity", 0))
                if not cart_item or cart_item.quantity != qty or qty < 1:
                    return Response(
                        {"detail": "Cart changed after payment was started. Please place the order again."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                items_with_snapshot.append((product_id, variant_id, selected_color, qty))

            stock_ok, stock_err, locked_products, locked_variants = _lock_and_deduct_stock(
                [(pid, vid, qty) for pid, vid, _color, qty in items_with_snapshot]
            )
            if not stock_ok:
                return Response({"detail": stock_err}, status=status.HTTP_400_BAD_REQUEST)

            total = Decimal("0.00")
            order_items_data = []
            for product_id, variant_id, selected_color, qty in items_with_snapshot:
                product = locked_products[product_id]
                variant = locked_variants.get(variant_id) if variant_id else None
                if variant is not None:
                    price = Decimal(str(variant.price))
                    selected_size = variant.size
                    selected_flower_count = variant.flower_count
                else:
                    price = Decimal(str(product.price))
                    selected_size = ""
                    selected_flower_count = None
                subtotal = price * qty
                total += subtotal
                order_items_data.append(
                    (
                        product,
                        variant,
                        product.title,
                        selected_size,
                        selected_flower_count,
                        selected_color,
                        qty,
                        price,
                        subtotal,
                    )
                )

            if total <= 0 or int(total * 100) != int(pending.amount_paise):
                transaction.set_rollback(True)
                return Response(
                    {"detail": "Order amount mismatch. Please place the order again."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            order = Order.objects.create(
                order_number=f"BC-{uuid.uuid4().hex[:12].upper()}",
                user=request.user,
                full_name=pending.full_name,
                phone=pending.phone,
                address=pending.address,
                city=pending.city,
                state=pending.state,
                pincode=pending.pincode,
                payment_method="razorpay",
                payment_status="paid",
                order_status="confirmed",
                total_amount=total,
                razorpay_order_id=razorpay_order_id,
                razorpay_payment_id=razorpay_payment_id,
                stock_deducted=True,
            )

            for (
                product,
                variant,
                product_name,
                selected_size,
                selected_flower_count,
                selected_color,
                qty,
                price,
                subtotal,
            ) in order_items_data:
                OrderItem.objects.create(
                    order=order,
                    product=product,
                    variant=variant,
                    product_name=product_name,
                    selected_size=selected_size,
                    selected_flower_count=selected_flower_count,
                    selected_color=selected_color,
                    quantity=qty,
                    price=price,
                    subtotal=subtotal,
                )

            pending.status = "paid"
            pending.razorpay_payment_id = razorpay_payment_id
            pending.order = order
            pending.save(update_fields=["status", "razorpay_payment_id", "order", "updated_at"])

            CartItem.objects.filter(user=request.user).delete()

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
        shipping_data = _validate_shipping_data(request.data)

        with transaction.atomic():
            cart_items = list(
                CartItem.objects.select_for_update()
                .filter(user=request.user)
                .select_related("product", "variant")
            )
            total, _ = _prepare_cart_order_lines(cart_items)

            items_with_qty = [
                (item.product_id, item.variant_id, item.quantity)
                for item in cart_items
            ]
            stock_ok, stock_err, locked_products, locked_variants = _lock_and_deduct_stock(
                items_with_qty
            )
            if not stock_ok:
                raise ValidationError({"detail": stock_err})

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
                stock_deducted=True,
            )

            for item in cart_items:
                product = locked_products[item.product_id]
                variant = (
                    locked_variants.get(item.variant_id) if item.variant_id else None
                )
                if variant is not None:
                    price = Decimal(str(variant.price))
                    selected_size = variant.size
                    selected_flower_count = variant.flower_count
                else:
                    price = Decimal(str(product.price))
                    selected_size = ""
                    selected_flower_count = None
                subtotal = price * item.quantity
                OrderItem.objects.create(
                    order=order,
                    product=product,
                    variant=variant,
                    product_name=product.title,
                    selected_size=selected_size,
                    selected_flower_count=selected_flower_count,
                    selected_color=(item.selected_color or "").strip(),
                    quantity=item.quantity,
                    price=price,
                    subtotal=subtotal,
                )

            CartItem.objects.filter(
                user=request.user,
                id__in=[item.id for item in cart_items],
            ).delete()

        serializer = OrderSerializer(order, context={"request": request})
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class MyOrdersView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        orders = (
            Order.objects
            .filter(user=request.user)
            .prefetch_related("items__product", "items__variant")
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
