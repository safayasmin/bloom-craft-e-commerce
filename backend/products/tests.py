from decimal import Decimal
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Product


User = get_user_model()


class ProductDetailAPITests(APITestCase):
    def setUp(self):
        self.active_product = Product.objects.create(
            title="Velvet Rose Bouquet",
            price=Decimal("1299.00"),
            img="/assets/rose.webp",
            category="realflower",
            stock=7,
            description="Handcrafted velvet crimson roses wrapped in gold satin ribbon.",
            is_active=True,
        )
        self.out_of_stock_product = Product.objects.create(
            title="Ivory Lily Basket",
            price=Decimal("1599.00"),
            img="/assets/lily.webp",
            category="wedding",
            stock=0,
            description="White lilies styled for wedding ceremonies.",
            is_active=True,
        )
        self.inactive_product = Product.objects.create(
            title="Archived Orchid Box",
            price=Decimal("1899.00"),
            img="/assets/orchid.webp",
            category="crochet",
            stock=5,
            description="Seasonal discontinued arrangement.",
            is_active=False,
        )

    def test_retrieve_active_product_returns_full_details_including_stock(self):
        response = self.client.get(f"/api/products/{self.active_product.id}/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["id"], self.active_product.id)
        self.assertEqual(response.data["title"], "Velvet Rose Bouquet")
        self.assertEqual(response.data["price"], "1299.00")
        self.assertEqual(response.data["img"], "/assets/rose.webp")
        self.assertEqual(response.data["category"], "realflower")
        self.assertEqual(response.data["stock"], 7)
        self.assertEqual(
            response.data["description"],
            "Handcrafted velvet crimson roses wrapped in gold satin ribbon.",
        )
        self.assertTrue(response.data["is_active"])

    def test_retrieve_out_of_stock_active_product_returns_zero_stock(self):
        response = self.client.get(f"/api/products/{self.out_of_stock_product.id}/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["stock"], 0)
        self.assertTrue(response.data["is_active"])

    def test_retrieve_inactive_product_returns_404_for_public_users(self):
        response = self.client.get(f"/api/products/{self.inactive_product.id}/")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_retrieve_nonexistent_and_invalid_product_id_returns_404(self):
        missing_response = self.client.get("/api/products/999999/")
        invalid_response = self.client.get("/api/products/invalid-id/")

        self.assertEqual(missing_response.status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(invalid_response.status_code, status.HTTP_404_NOT_FOUND)

    def test_public_product_list_excludes_inactive_and_includes_stock(self):
        response = self.client.get("/api/products/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        returned_ids = {item["id"] for item in response.data}
        self.assertIn(self.active_product.id, returned_ids)
        self.assertIn(self.out_of_stock_product.id, returned_ids)
        self.assertNotIn(self.inactive_product.id, returned_ids)
        for item in response.data:
            self.assertIn("stock", item)

    def test_admin_product_detail_still_accessible_to_admin_even_if_inactive(self):
        admin_user = User.objects.create_superuser(
            username="admin_tester",
            email="admin_tester@bloomcraft.test",
            password="StrongPassword123!",
        )
        self.client.force_authenticate(user=admin_user)

        response = self.client.get(f"/api/products/admin/{self.inactive_product.id}/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["id"], self.inactive_product.id)
        self.assertFalse(response.data["is_active"])
