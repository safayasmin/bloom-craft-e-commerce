
from rest_framework import generics
from rest_framework.permissions import IsAuthenticated

from .models import CartItem
from .serializers import CartItemSerializer
from rest_framework.exceptions import ValidationError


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

        if product.stock is not None and quantity > product.stock:
            raise ValidationError({
                'quantity': 'Requested quantity exceeds available stock.'
            })

        CartItem.objects.get_or_create(
            user=user,
            product=product,
            defaults={'quantity': quantity}
        )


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