from django.db.models.deletion import ProtectedError

from rest_framework import generics, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from admin_panel.permissions import IsAdminPanelUser

from .models import Product
from .serializers import AdminProductSerializer, ProductSerializer


class ProductListView(generics.ListAPIView):

    serializer_class = ProductSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        queryset = Product.objects.filter(is_active=True).prefetch_related('variants')

        category = self.request.query_params.get('category')

        if category:
            queryset = queryset.filter(category=category)

        return queryset


class ProductDetailView(generics.RetrieveAPIView):

    queryset = Product.objects.filter(is_active=True).prefetch_related('variants')
    serializer_class = ProductSerializer
    permission_classes = [AllowAny]


class AdminProductListCreateView(generics.ListCreateAPIView):
    queryset = Product.objects.all().prefetch_related('variants')
    serializer_class = AdminProductSerializer
    permission_classes = [IsAuthenticated, IsAdminPanelUser]
    parser_classes = [MultiPartParser, FormParser, JSONParser]


class AdminProductDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Product.objects.all().prefetch_related('variants')
    serializer_class = AdminProductSerializer
    permission_classes = [IsAuthenticated, IsAdminPanelUser]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()

        try:
            instance.delete()
        except ProtectedError:
            return Response(
                {
                    'detail': (
                        'This product is referenced by existing orders '
                        'and cannot be deleted. You can mark it inactive '
                        'instead.'
                    )
                },
                status=status.HTTP_409_CONFLICT,
            )

        return Response(status=status.HTTP_204_NO_CONTENT)
