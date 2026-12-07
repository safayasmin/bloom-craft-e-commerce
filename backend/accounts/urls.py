
from django.urls import path
from .views import (
    RegisterView,
    LoginView,
    LogoutView,
    CookieTokenRefreshView,
    CSRFTokenView
)

urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),
    path('login/',LoginView.as_view(),name='login'),
    path('token/refresh/',CookieTokenRefreshView.as_view(),name='token_refresh'),
    path('logout/', LogoutView.as_view(), name='logout'),
    path('csrf/', CSRFTokenView.as_view(), name='csrf_token'),
]
