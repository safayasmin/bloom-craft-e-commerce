
from rest_framework import generics
from rest_framework.permissions import IsAuthenticated

from .models import Address
from .serializers import AddressSerializer


class AddressListCreateView(generics.ListCreateAPIView):

    serializer_class = AddressSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Address.objects.filter(
            user=self.request.user
        )

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)



class AddressDetailView(generics.RetrieveUpdateDestroyAPIView):

    serializer_class = AddressSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Address.objects.filter(
            user=self.request.user
        )

    def perform_destroy(self, instance):

        was_default = instance.is_default
        user = instance.user

        instance.delete()

        if was_default:
            next_address = Address.objects.filter(
                user=user
            ).order_by('-created_at').first()

            if next_address:
                next_address.is_default = True
                next_address.save(update_fields=['is_default'])
