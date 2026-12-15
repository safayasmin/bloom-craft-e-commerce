from datetime import timedelta
from decimal import Decimal
from unittest.mock import MagicMock, patch

import razorpay
from django.contrib.auth import get_user_model
from django.test import override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from cart.models import CartItem
from products.models import Product

from .models import Order, PendingRazorpayCheckout

User = get_user_model()


@override_settings(
    RAZORPAY_KEY_ID="rzp_test_dummy_key",
    RAZORPAY_KEY_SECRET="rzp_test_dummy_secret",
    RAZORPAY_PENDING_EXPIRY_MINUTES=30,
)
class OrdersAndRazorpayTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="buyer1",
            email="buyer1@example.com",
            password="StrongPassword123!",
            first_name="Buyer",
            last_name="One",
        )
        self.other_user = User.objects.create_user(
            username="buyer2",
            email="buyer2@example.com",
            password="StrongPassword123!",
            first_name="Buyer",
            last_name="Two",
        )
        self.product = Product.objects.create(
            title="Rose Bouquet",
            price=Decimal("499.00"),
            img="/images/rose.jpg",
            category="realflower",
            stock=5,
            description="Fresh roses",
            is_active=True,
        )
        self.shipping_payload = {
            "full_name": "Buyer One",
            "phone": "9876543210",
            "address": "123 Flower Street",
            "city": "Kochi",
            "state": "Kerala",
            "pincode": "682001",
        }
        self.cod_url = reverse("cod-create-order")
        self.rp_create_url = reverse("razorpay-create-order")
        self.rp_verify_url = reverse("razorpay-verify-payment")
        self.my_orders_url = reverse("my-orders")

    def test_cod_order_creates_order_deducts_stock_and_clears_cart(self):
        CartItem.objects.create(user=self.user, product=self.product, quantity=2)
        self.client.force_authenticate(user=self.user)

        res = self.client.post(self.cod_url, self.shipping_payload, format="json")

        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 3)
        self.assertEqual(CartItem.objects.filter(user=self.user).count(), 0)

        order = Order.objects.get(order_number=res.data["order_number"])
        self.assertEqual(order.payment_method, "cod")
        self.assertEqual(order.payment_status, "pending")
        self.assertTrue(order.stock_deducted)
        self.assertEqual(order.total_amount, Decimal("998.00"))
        self.assertEqual(order.items.count(), 1)

    def test_cod_rejects_insufficient_stock(self):
        CartItem.objects.create(user=self.user, product=self.product, quantity=6)
        self.client.force_authenticate(user=self.user)

        res = self.client.post(self.cod_url, self.shipping_payload, format="json")

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 5)
        self.assertEqual(Order.objects.count(), 0)
        self.assertEqual(CartItem.objects.filter(user=self.user).count(), 1)

    @patch("orders.views.razorpay.Client")
    def test_razorpay_create_and_verify_payment_flow(self, mock_client_cls):
        mock_client = MagicMock()
        mock_client.order.create.return_value = {
            "id": "order_test_123",
            "amount": 99800,
            "currency": "INR",
        }
        mock_client.utility.verify_payment_signature.return_value = None
        mock_client_cls.return_value = mock_client

        CartItem.objects.create(user=self.user, product=self.product, quantity=2)
        self.client.force_authenticate(user=self.user)

        create_payload = {**self.shipping_payload, "total": 1}
        create_res = self.client.post(self.rp_create_url, create_payload, format="json")
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(create_res.data["razorpay_order_id"], "order_test_123")
        self.assertEqual(create_res.data["amount"], 99800)

        # Stock and cart remain intact before verification
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 5)
        self.assertEqual(CartItem.objects.filter(user=self.user).count(), 1)

        pending = PendingRazorpayCheckout.objects.get(razorpay_order_id="order_test_123")
        self.assertEqual(pending.status, "pending")
        self.assertEqual(pending.amount_paise, 99800)

        verify_payload = {
            "razorpay_order_id": "order_test_123",
            "razorpay_payment_id": "pay_test_123",
            "razorpay_signature": "valid_sig_123",
        }
        verify_res = self.client.post(self.rp_verify_url, verify_payload, format="json")
        self.assertEqual(verify_res.status_code, status.HTTP_200_OK)

        self.product.refresh_from_db()
        pending.refresh_from_db()
        self.assertEqual(self.product.stock, 3)
        self.assertEqual(CartItem.objects.filter(user=self.user).count(), 0)
        self.assertEqual(pending.status, "paid")
        self.assertIsNotNone(pending.order)
        self.assertEqual(pending.order.payment_status, "paid")
        self.assertTrue(pending.order.stock_deducted)

        # Duplicate verification is idempotent and does not deduct stock twice
        dup_res = self.client.post(self.rp_verify_url, verify_payload, format="json")
        self.assertEqual(dup_res.status_code, status.HTTP_200_OK)
        self.assertEqual(dup_res.data["order_number"], verify_res.data["order_number"])
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 3)
        self.assertEqual(Order.objects.count(), 1)

    @patch("orders.views.razorpay.Client")
    def test_razorpay_invalid_signature_rejected(self, mock_client_cls):
        mock_client = MagicMock()
        mock_client.order.create.return_value = {
            "id": "order_bad_sig",
            "amount": 49900,
            "currency": "INR",
        }
        mock_client.utility.verify_payment_signature.side_effect = (
            razorpay.errors.SignatureVerificationError("invalid")
        )
        mock_client_cls.return_value = mock_client

        CartItem.objects.create(user=self.user, product=self.product, quantity=1)
        self.client.force_authenticate(user=self.user)
        self.client.post(self.rp_create_url, self.shipping_payload, format="json")

        res = self.client.post(
            self.rp_verify_url,
            {
                "razorpay_order_id": "order_bad_sig",
                "razorpay_payment_id": "pay_bad_sig",
                "razorpay_signature": "wrong_sig",
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 5)
        self.assertEqual(Order.objects.count(), 0)
        self.assertEqual(CartItem.objects.filter(user=self.user).count(), 1)

    @patch("orders.views.razorpay.Client")
    def test_another_user_cannot_verify_other_users_order(self, mock_client_cls):
        mock_client = MagicMock()
        mock_client.order.create.return_value = {
            "id": "order_owner_check",
            "amount": 49900,
            "currency": "INR",
        }
        mock_client.utility.verify_payment_signature.return_value = None
        mock_client_cls.return_value = mock_client

        CartItem.objects.create(user=self.user, product=self.product, quantity=1)
        self.client.force_authenticate(user=self.user)
        self.client.post(self.rp_create_url, self.shipping_payload, format="json")

        self.client.force_authenticate(user=self.other_user)
        res = self.client.post(
            self.rp_verify_url,
            {
                "razorpay_order_id": "order_owner_check",
                "razorpay_payment_id": "pay_owner_check",
                "razorpay_signature": "sig_ok",
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 5)
        self.assertEqual(Order.objects.count(), 0)

    @patch("orders.views.razorpay.Client")
    def test_expired_pending_checkout_is_rejected(self, mock_client_cls):
        mock_client = MagicMock()
        mock_client.order.create.return_value = {
            "id": "order_expired",
            "amount": 49900,
            "currency": "INR",
        }
        mock_client.utility.verify_payment_signature.return_value = None
        mock_client_cls.return_value = mock_client

        CartItem.objects.create(user=self.user, product=self.product, quantity=1)
        self.client.force_authenticate(user=self.user)
        self.client.post(self.rp_create_url, self.shipping_payload, format="json")

        pending = PendingRazorpayCheckout.objects.get(razorpay_order_id="order_expired")
        PendingRazorpayCheckout.objects.filter(pk=pending.pk).update(
            created_at=timezone.now() - timedelta(minutes=31)
        )

        res = self.client.post(
            self.rp_verify_url,
            {
                "razorpay_order_id": "order_expired",
                "razorpay_payment_id": "pay_expired",
                "razorpay_signature": "sig_ok",
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        pending.refresh_from_db()
        self.assertEqual(pending.status, "failed")
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 5)
        self.assertEqual(Order.objects.count(), 0)
        self.assertEqual(CartItem.objects.filter(user=self.user).count(), 1)

    @patch("orders.views.razorpay.Client")
    def test_razorpay_verify_rejects_when_stock_depleted_before_verification(self, mock_client_cls):
        mock_client = MagicMock()
        mock_client.order.create.return_value = {
            "id": "order_stock_race",
            "amount": 149700,
            "currency": "INR",
        }
        mock_client.utility.verify_payment_signature.return_value = None
        mock_client_cls.return_value = mock_client

        CartItem.objects.create(user=self.user, product=self.product, quantity=3)
        self.client.force_authenticate(user=self.user)
        self.client.post(self.rp_create_url, self.shipping_payload, format="json")

        # Simulate another customer buying remaining stock via COD before verify runs
        self.product.stock = 1
        self.product.save(update_fields=["stock"])

        res = self.client.post(
            self.rp_verify_url,
            {
                "razorpay_order_id": "order_stock_race",
                "razorpay_payment_id": "pay_stock_race",
                "razorpay_signature": "sig_ok",
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 1)
        self.assertEqual(Order.objects.count(), 0)
        self.assertEqual(CartItem.objects.filter(user=self.user).count(), 1)

    def test_my_orders_returns_only_authenticated_users_orders(self):
        CartItem.objects.create(user=self.user, product=self.product, quantity=1)
        self.client.force_authenticate(user=self.user)
        self.client.post(self.cod_url, self.shipping_payload, format="json")

        self.client.force_authenticate(user=self.other_user)
        other_res = self.client.get(self.my_orders_url)
        self.assertEqual(other_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(other_res.data), 0)

        self.client.force_authenticate(user=self.user)
        own_res = self.client.get(self.my_orders_url)
        self.assertEqual(own_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(own_res.data), 1)
