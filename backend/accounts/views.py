
from rest_framework import generics
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny
from django.conf import settings

from rest_framework_simplejwt.serializers import TokenRefreshSerializer

from .models import User, PasswordResetOTP
from rest_framework.throttling import AnonRateThrottle
from rest_framework_simplejwt.views import TokenRefreshView
from rest_framework_simplejwt.tokens import RefreshToken

from .serializers import (
    RegisterSerializer,
    LoginSerializer,
    LogoutSerializer,
    ForgotPasswordSerializer
)

from django.contrib.auth.hashers import make_password, check_password
from django.utils import timezone
from datetime import timedelta

from rest_framework_simplejwt.exceptions import TokenError

import secrets
from django.middleware.csrf import get_token

from django.views.decorators.csrf import csrf_protect
from django.utils.decorators import method_decorator


def generate_otp():
    return str(secrets.randbelow(900000) + 100000)

class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]
    authentication_classes = []


@method_decorator(csrf_protect, name='dispatch')
class LoginView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [AnonRateThrottle]

    def post(self, request):

        serializer = LoginSerializer(data=request.data)

        serializer.is_valid(raise_exception=True)

        data = serializer.validated_data

        refresh_token = data.pop('refresh')

        response = Response(
            data,
            status=status.HTTP_200_OK
        )

        response.set_cookie(
            key='refresh_token',
            value=refresh_token,
            httponly=True,
            secure=not settings.DEBUG,
            samesite='Lax',
            path='/api/accounts/',
            max_age=int(
                settings.SIMPLE_JWT[
                    'REFRESH_TOKEN_LIFETIME'
                ].total_seconds()
            )
        )

        return response




@method_decorator(csrf_protect, name='dispatch')
class CookieTokenRefreshView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):

        refresh_token = request.COOKIES.get('refresh_token')

        if not refresh_token:
            return Response(
                {"detail": "Refresh token not found"},
                status=status.HTTP_401_UNAUTHORIZED
            )

        serializer = TokenRefreshSerializer(
            data={'refresh': refresh_token}
        )

        serializer.is_valid(raise_exception=True)

        data = serializer.validated_data

        response = Response(
            {'access': data['access']},
            status=status.HTTP_200_OK
        )

        if 'refresh' in data:
            response.set_cookie(
                key='refresh_token',
                value=data['refresh'],
                httponly=True,
                secure=not settings.DEBUG,
                samesite='Lax',
                path='/api/accounts/',
                max_age=int(
                    settings.SIMPLE_JWT[
                        'REFRESH_TOKEN_LIFETIME'
                    ].total_seconds()
                )
            )

        return response



@method_decorator(csrf_protect, name='dispatch')
class LogoutView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):

        refresh_token = request.COOKIES.get('refresh_token')

        response = Response(
            {"message": "Logout successful"},
            status=status.HTTP_200_OK
        )

        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()

            except TokenError:
                pass

        response.delete_cookie(
            key='refresh_token',
            path='/api/accounts/',
            samesite='Lax'
        )

        return response


class CSRFTokenView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        csrf_token = get_token(request)

        return Response({
            "csrfToken": csrf_token
        })