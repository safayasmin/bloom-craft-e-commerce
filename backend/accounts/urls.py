from django.urls import path

from .views import (
    RegisterView,
    VerifyEmailView,
    ResendEmailOTPView,
    LoginView,
    LogoutView,
    CookieTokenRefreshView,
    CSRFTokenView,
    ForgotPasswordView,
    VerifyForgotPasswordOTPView,
    ResetPasswordView,
)

urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),
    path('verify-email/', VerifyEmailView.as_view(), name='verify_email'),
    path('resend-email-otp/', ResendEmailOTPView.as_view(), name='resend_email_otp'),
    path('login/', LoginView.as_view(), name='login'),
    path('token/refresh/', CookieTokenRefreshView.as_view(), name='token_refresh'),
    path('logout/', LogoutView.as_view(), name='logout'),
    path('csrf/', CSRFTokenView.as_view(), name='csrf_token'),

    path('forgot-password/', ForgotPasswordView.as_view(), name='forgot_password'),
    path('verify-forgot-password-otp/', VerifyForgotPasswordOTPView.as_view(), name='verify_forgot_password_otp'),
    path('reset-password/', ResetPasswordView.as_view(), name='reset_password'),
]
