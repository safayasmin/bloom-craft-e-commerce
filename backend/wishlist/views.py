
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import WishlistItem
from .serializers import WishlistSerializer


class WishlistListCreateView(generics.ListCreateAPIView):

    serializer_class = WishlistSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return WishlistItem.objects.filter(
            user=self.request.user
        ).select_related('product')

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        product = serializer.validated_data['product']

        wishlist_item, created = WishlistItem.objects.get_or_create(
            user=request.user,
            product=product
        )

        response_serializer = self.get_serializer(wishlist_item)

        if created:
            return Response(
                {
                    'message': 'Added to wishlist',
                    'item': response_serializer.data
                },
                status=status.HTTP_201_CREATED
            )

        return Response(
            {
                'message': 'Already in wishlist',
                'item': response_serializer.data
            },
            status=status.HTTP_200_OK
        )


class WishlistDetailView(generics.RetrieveDestroyAPIView):

    serializer_class = WishlistSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return WishlistItem.objects.filter(
            user=self.request.user
        ).select_related('product')
