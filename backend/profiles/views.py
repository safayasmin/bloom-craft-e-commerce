from rest_framework import generics
from rest_framework.permissions import IsAuthenticated
from rest_framework.parsers import (
    JSONParser,
    MultiPartParser,
    FormParser,
)

from .models import Profile
from .serializers import ProfileSerializer


class ProfileView(generics.RetrieveUpdateAPIView):

    serializer_class = ProfileSerializer
    permission_classes = [IsAuthenticated]

    parser_classes = [JSONParser, MultiPartParser, FormParser]
    def get_object(self):
        profile, created = Profile.objects.get_or_create(
            user=self.request.user
        )

        return profile