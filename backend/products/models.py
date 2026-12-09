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

    description = models.TextField()

    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return self.title