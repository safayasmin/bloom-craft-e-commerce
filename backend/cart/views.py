
from rest_framework import generics
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import ValidationError

from .models import CartItem
from .serializers import CartItemSerializer


class CartListCreateView(generics.ListCreateAPIView):

    serializer_class = CartItemSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return CartItem.objects.filter(
            user=self.request.user
        ).select_related('product')

    def perform_create(self, serializer):
        user = self.request.user
        product = serializer.validated_data['product']
        quantity = serializer.validated_data.get('quantity', 1)

        cart_item = CartItem.objects.filter(
            user=user,
            product=product
        ).first()

        if cart_item:
            raise ValidationError({
                'product': 'This product is already in your cart.'
            })

        if product.stock is not None and quantity > product.stock:
            raise ValidationError({
                'quantity': 'Requested quantity exceeds available stock.'
            })

        cart_item = CartItem.objects.create(
            user=user,
            product=product,
            quantity=quantity
        )

        serializer.instance = cart_item


class CartDetailView(generics.RetrieveUpdateDestroyAPIView):

    serializer_class = CartItemSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return CartItem.objects.filter(
            user=self.request.user
        ).select_related('product')

    def perform_update(self, serializer):
        product = serializer.instance.product
        quantity = serializer.validated_data.get(
            'quantity',
            serializer.instance.quantity
        )

        if product.stock is not None and quantity > product.stock:
            raise ValidationError({
                'quantity': 'Requested quantity exceeds available stock.'
            })

        serializer.save()
