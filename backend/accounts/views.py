
from rest_framework import generics
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny
from django.conf import settings

from rest_framework_simplejwt.serializers import TokenRefreshSerializer

from .models import User, PasswordResetOTP
import math
import smtplib

from django.core.exceptions import ImproperlyConfigured
from rest_framework.throttling import AnonRateThrottle, ScopedRateThrottle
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


from django.core.mail import send_mail
from django.db import transaction
from .models import User, PasswordResetOTP, EmailVerificationOTP
from .models import User, PasswordResetOTP, EmailVerificationOTP

def generate_otp():
    return str(secrets.randbelow(900000) + 100000)

class RegisterView(generics.CreateAPIView):

    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]
    authentication_classes = []

    @transaction.atomic
    def perform_create(self, serializer):

        # Create user
        user = serializer.save()

        # Generate 6-digit OTP
        otp = generate_otp()

        # Save hashed OTP in database
        EmailVerificationOTP.objects.create(
            user=user,
            otp=make_password(otp)
        )

        # Send OTP to registered email
        send_mail(
            subject="Bloomcraft Email Verification",
            message=(
                f"Hello {user.first_name},\n\n"
                f"Your Bloomcraft verification OTP is: {otp}\n\n"
                "This OTP expires in 5 minutes.\n"
                "Please do not share this OTP with anyone."
            ),
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=False
        )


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



class VerifyEmailView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):

        email = request.data.get('email', '').strip()
        otp = request.data.get('otp', '').strip()

        if not email or not otp:
            return Response(
                {"detail": "Email and OTP are required."},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            return Response(
                {"detail": "Invalid email."},
                status=status.HTTP_404_NOT_FOUND
            )

        if user.is_email_verified:
            return Response(
                {"detail": "Email is already verified."},
                status=status.HTTP_400_BAD_REQUEST
            )

        otp_record = EmailVerificationOTP.objects.filter(
            user=user,
            is_verified=False
        ).order_by('-created_at').first()

        if not otp_record:
            return Response(
                {"detail": "No active OTP found. Please register again."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if otp_record.is_expired():
            return Response(
                {"detail": "OTP has expired. Please request a new OTP."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if otp_record.attempts >= 5:
            return Response(
                {"detail": "Maximum OTP attempts exceeded."},
                status=status.HTTP_429_TOO_MANY_REQUESTS
            )

        if not check_password(otp, otp_record.otp):
            otp_record.attempts += 1
            otp_record.save(update_fields=['attempts'])

            return Response(
                {"detail": "Invalid OTP."},
                status=status.HTTP_400_BAD_REQUEST
            )

        otp_record.is_verified = True
        otp_record.save(update_fields=['is_verified'])

        user.is_email_verified = True
        user.save(update_fields=['is_email_verified'])

        return Response(
            {"message": "Email verified successfully. Please login."},
            status=status.HTTP_200_OK
        )


class ResendEmailOTPView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):

        email = request.data.get('email', '').strip()

        if not email:
            return Response(
                {"detail": "Email is required."},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            return Response(
                {"detail": "No account found with this email."},
                status=status.HTTP_404_NOT_FOUND
            )

        if user.is_email_verified:
            return Response(
                {"detail": "Email is already verified. Please login."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Invalidate previous OTPs
        EmailVerificationOTP.objects.filter(
            user=user,
            is_verified=False
        ).update(is_verified=True)

        # Generate new OTP
        otp = generate_otp()

        EmailVerificationOTP.objects.create(
            user=user,
            otp=make_password(otp)
        )

        send_mail(
            subject="Bloomcraft Email Verification",
            message=(
                f"Hello {user.first_name},\n\n"
                f"Your new Bloomcraft verification OTP is: {otp}\n\n"
                "This OTP expires in 5 minutes.\n"
                "Please do not share this OTP with anyone."
            ),
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=False
        )

        return Response(
            {"message": "A new OTP has been sent to your email."},
            status=status.HTTP_200_OK
        )




class _PasswordResetEmailError(Exception):
    """Internal exception to trigger transaction rollback when SMTP delivery fails."""


class ForgotPasswordView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [AnonRateThrottle, ScopedRateThrottle]
    throttle_scope = 'forgot_password'

    def post(self, request):

        serializer = ForgotPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data['email']
        cooldown_seconds = getattr(
            settings, 'PASSWORD_RESET_OTP_COOLDOWN_SECONDS', 60
        )

        try:
            with transaction.atomic():
                # Lock the user row so concurrent double-clicks serialize and only the first sends an OTP.
                user = User.objects.select_for_update().get(email__iexact=email)

                latest_otp = (
                    PasswordResetOTP.objects
                    .filter(user=user)
                    .order_by('-created_at')
                    .first()
                )

                if latest_otp:
                    elapsed = (timezone.now() - latest_otp.created_at).total_seconds()
                    if elapsed < cooldown_seconds:
                        retry_after = max(1, math.ceil(cooldown_seconds - elapsed))
                        return Response(
                            {
                                "detail": f"Please wait {retry_after} seconds before requesting a new OTP.",
                                "retry_after": retry_after,
                            },
                            status=status.HTTP_429_TOO_MANY_REQUESTS,
                        )

                # Delete all prior reset OTPs instead of setting is_verified=True so old OTPs cannot reset the password.
                PasswordResetOTP.objects.filter(user=user).delete()

                otp = generate_otp()
                PasswordResetOTP.objects.create(
                    user=user,
                    otp=make_password(otp),
                )

                smtp_backend = getattr(settings, "EMAIL_BACKEND", "").endswith("smtp.EmailBackend")
                if smtp_backend and (not settings.EMAIL_HOST_USER or not settings.EMAIL_HOST_PASSWORD):
                    raise _PasswordResetEmailError(
                        "Email service is not configured. Unable to send OTP."
                    )

                try:
                    sent_count = send_mail(
                        subject="Bloomcraft Password Reset OTP",
                        message=(
                            f"Hello {user.first_name or user.username},\n\n"
                            f"Your password reset OTP is: {otp}\n\n"
                            "This OTP expires in 5 minutes.\n"
                            "Please do not share this OTP with anyone."
                        ),
                        from_email=settings.DEFAULT_FROM_EMAIL or settings.EMAIL_HOST_USER,
                        recipient_list=[user.email],
                        fail_silently=False,
                    )
                    if sent_count < 1:
                        raise _PasswordResetEmailError(
                            "Unable to send password reset OTP email."
                        )
                except (smtplib.SMTPException, OSError, ImproperlyConfigured) as exc:
                    raise _PasswordResetEmailError(
                        "Unable to send password reset OTP email right now. Please try again."
                    ) from exc
        except _PasswordResetEmailError as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(
            {
                "message": "Password reset OTP sent successfully.",
                "cooldown_seconds": cooldown_seconds,
            },
            status=status.HTTP_200_OK,
        )



class VerifyForgotPasswordOTPView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):

        email = request.data.get('email', '').strip()
        otp = request.data.get('otp', '').strip()

        if not email or not otp:
            return Response(
                {"detail": "Email and OTP are required."},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            return Response(
                {"detail": "Invalid email."},
                status=status.HTTP_404_NOT_FOUND
            )

        with transaction.atomic():
            otp_record = (
                PasswordResetOTP.objects
                .select_for_update()
                .filter(user=user, is_verified=False)
                .order_by('-created_at')
                .first()
            )

            if not otp_record:
                return Response(
                    {"detail": "No active OTP found. Request a new OTP."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if otp_record.is_expired():
                return Response(
                    {"detail": "OTP has expired. Request a new OTP."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if otp_record.attempts >= 5:
                return Response(
                    {"detail": "Maximum OTP attempts exceeded."},
                    status=status.HTTP_429_TOO_MANY_REQUESTS
                )

            if not check_password(otp, otp_record.otp):
                otp_record.attempts += 1
                otp_record.save(update_fields=['attempts'])

                return Response(
                    {"detail": "Invalid OTP."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            otp_record.is_verified = True
            otp_record.save(update_fields=['is_verified'])

        return Response(
            {"message": "OTP verified successfully."},
            status=status.HTTP_200_OK
        )


class ResetPasswordView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        email = request.data.get('email', '').strip()
        otp = request.data.get('otp', '').strip()
        new_password = request.data.get('new_password', '')
        confirm_password = request.data.get('confirm_password', '')

        if not all([email, otp, new_password, confirm_password]):
            return Response(
                {"detail": "All fields are required."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if new_password != confirm_password:
            return Response(
                {"detail": "Passwords do not match."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if len(new_password) < 8:
            return Response(
                {"detail": "Password must be at least 8 characters."},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            return Response(
                {"detail": "Invalid request."},
                status=status.HTTP_400_BAD_REQUEST
            )

        with transaction.atomic():
            otp_record = (
                PasswordResetOTP.objects
                .select_for_update()
                .filter(user=user, is_verified=True)
                .order_by('-created_at')
                .first()
            )

            if not otp_record or otp_record.is_expired():
                return Response(
                    {"detail": "OTP verification expired. Request a new OTP."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if not check_password(otp, otp_record.otp):
                return Response(
                    {"detail": "Invalid OTP."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            user.set_password(new_password)
            user.save(update_fields=['password'])

            otp_record.delete()

        return Response(
            {"message": "Password reset successful. Please login."},
            status=status.HTTP_200_OK
        )