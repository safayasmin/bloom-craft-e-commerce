from django.urls import path

from .views import (
    AdminUserListView,
    AdminUserStatusUpdateView,
)

urlpatterns = [
    path(
        '',
        AdminUserListView.as_view(),
        name='admin-users',
    ),
    path(
        '<int:pk>/status/',
        AdminUserStatusUpdateView.as_view(),
        name='admin-user-status-update',
    ),
]
