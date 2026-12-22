from django.conf import settings
from django.db import models
from django.db.models import Q

from products.models import Product, ProductVariant


class CartItem(models.Model):

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='cart_items'
    )

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name='cart_items'
    )

    variant = models.ForeignKey(
        ProductVariant,
        on_delete=models.CASCADE,
        related_name='cart_items',
        null=True,
        blank=True,
    )

    selected_color = models.CharField(
        max_length=80,
        blank=True,
        default='',
    )

    quantity = models.PositiveIntegerField(default=1)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'product', 'selected_color'],
                condition=Q(variant__isnull=True),
                name='unique_user_cart_product_color_no_variant',
            ),
            models.UniqueConstraint(
                fields=['user', 'product', 'variant', 'selected_color'],
                condition=Q(variant__isnull=False),
                name='unique_user_cart_product_variant_color',
            ),
        ]

    def __str__(self):
        if self.variant:
            return f"{self.user} - {self.product.title} ({self.variant.size})"
        return f"{self.user} - {self.product.title}"
