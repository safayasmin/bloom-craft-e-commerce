from django.db import models


class Product(models.Model):

    CATEGORY_CHOICES = [
        ('realflower', 'Real Flower'),
        ('crochet', 'Crochet'),
        ('wedding', 'Wedding'),
    ]

    title = models.CharField(max_length=200)

    price = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    img = models.CharField(
        max_length=255
    )

    side_image = models.ImageField(
        upload_to='products/side/',
        null=True,
        blank=True,
    )

    back_image = models.ImageField(
        upload_to='products/back/',
        null=True,
        blank=True,
    )

    category = models.CharField(
        max_length=20,
        choices=CATEGORY_CHOICES
    )

    # Old JSON Server product ID preserve cheyyan
    legacy_id = models.CharField(
        max_length=50,
        unique=True,
        null=True,
        blank=True
    )

    # Available product quantity
    stock = models.PositiveIntegerField(
        null=True,
        blank=True
    )

    colors = models.JSONField(
        default=list,
        blank=True,
    )

    description = models.TextField()

    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return self.title


class ProductVariant(models.Model):

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name='variants',
    )

    size = models.CharField(max_length=40)

    flower_count = models.PositiveIntegerField(
        null=True,
        blank=True,
    )

    price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
    )

    stock = models.PositiveIntegerField(default=0)

    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['price', 'id']
        constraints = [
            models.UniqueConstraint(
                fields=['product', 'size'],
                name='unique_product_variant_size',
            )
        ]

    def __str__(self):
        if self.flower_count:
            return f"{self.product.title} - {self.size} ({self.flower_count} Flowers)"
        return f"{self.product.title} - {self.size}"
