from rest_framework import generics
from rest_framework.permissions import IsAuthenticated

from .models import WishlistItem
from .serializers import WishlistSerializer


class WishlistListCreateView(generics.ListCreateAPIView):

    serializer_class = WishlistSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return WishlistItem.objects.filter(
            user=self.request.user
        ).select_related('product')

    def perform_create(self, serializer):

        wishlist_item, created = WishlistItem.objects.get_or_create(
            user=self.request.user,
            product=serializer.validated_data['product']
        )

        serializer.instance = wishlist_item
        

class WishlistDetailView(generics.RetrieveDestroyAPIView):

    serializer_class = WishlistSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return WishlistItem.objects.filter(
            user=self.request.user
        ).select_related('product')