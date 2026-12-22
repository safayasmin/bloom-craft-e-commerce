from django.db import transaction

from rest_framework import generics
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated

from .models import CartItem
from .serializers import CartItemSerializer


class CartListCreateView(generics.ListCreateAPIView):

    serializer_class = CartItemSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return (
            CartItem.objects.filter(user=self.request.user)
            .select_related('product', 'variant')
            .prefetch_related('product__variants')
        )

    def perform_create(self, serializer):
        user = self.request.user
        product = serializer.validated_data['product']
        variant = serializer.validated_data.get('variant')
        selected_color = (serializer.validated_data.get('selected_color') or '').strip()
        quantity = serializer.validated_data.get('quantity', 1)

        if (
            variant is None
            and product.variants.filter(is_active=True).exists()
        ):
            raise ValidationError({
                'variant_id': 'Please select a size variant before adding to cart.'
            })

        with transaction.atomic():
            existing_qs = CartItem.objects.select_for_update().filter(
                user=user,
                product=product,
                selected_color=selected_color,
            )
            if variant is not None:
                existing_qs = existing_qs.filter(variant=variant)
            else:
                existing_qs = existing_qs.filter(variant__isnull=True)

            existing_item = existing_qs.first()
            target_quantity = (
                existing_item.quantity + quantity if existing_item else quantity
            )

            if variant is not None:
                if variant.stock <= 0:
                    raise ValidationError({
                        'quantity': 'Selected variant is currently out of stock.'
                    })
                if target_quantity > variant.stock:
                    raise ValidationError({
                        'quantity': (
                            f'Only {variant.stock} available for the selected variant.'
                        )
                    })
            elif product.stock is not None:
                if product.stock <= 0:
                    raise ValidationError({
                        'quantity': 'This product is currently out of stock.'
                    })
                if target_quantity > product.stock:
                    raise ValidationError({
                        'quantity': 'Requested quantity exceeds available stock.'
                    })

            if existing_item:
                existing_item.quantity = target_quantity
                existing_item.save(update_fields=['quantity', 'updated_at'])
                serializer.instance = existing_item
            else:
                cart_item = CartItem.objects.create(
                    user=user,
                    product=product,
                    variant=variant,
                    selected_color=selected_color,
                    quantity=quantity,
                )
                serializer.instance = cart_item


class CartDetailView(generics.RetrieveUpdateDestroyAPIView):

    serializer_class = CartItemSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return (
            CartItem.objects.filter(user=self.request.user)
            .select_related('product', 'variant')
            .prefetch_related('product__variants')
        )

    def perform_update(self, serializer):
        product = serializer.instance.product
        variant = serializer.instance.variant
        quantity = serializer.validated_data.get(
            'quantity',
            serializer.instance.quantity
        )

        if variant is not None:
            if not variant.is_active:
                raise ValidationError({
                    'variant_id': 'Selected variant is no longer available.'
                })
            if quantity > variant.stock:
                raise ValidationError({
                    'quantity': f'Only {variant.stock} available for the selected variant.'
                })
        elif product.stock is not None and quantity > product.stock:
            raise ValidationError({
                'quantity': 'Requested quantity exceeds available stock.'
            })

        serializer.save()
