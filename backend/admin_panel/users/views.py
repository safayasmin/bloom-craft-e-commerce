
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404

from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from admin_panel.permissions import IsAdminPanelUser

from .serializers import (
    AdminUserSerializer,
    AdminUserStatusSerializer,
)


def get_user_stats():
    return User.objects.aggregate(
        total_users=Count('id'),
        admins=Count(
            'id',
            filter=Q(is_staff=True) | Q(is_superuser=True),
        ),
        customers=Count(
            'id',
            filter=Q(
                is_staff=False,
                is_superuser=False,
            ),
        ),
        active=Count(
            'id',
            filter=Q(is_active=True),
        ),
    )


class AdminUserListView(APIView):

    permission_classes = [IsAuthenticated, IsAdminPanelUser]

    def get(self, request):
        queryset = (
            User.objects
            .only(
                'id',
                'username',
                'email',
                'first_name',
                'last_name',
                'is_staff',
                'is_superuser',
                'is_active',
            )
            .order_by('id')
        )

        search = request.query_params.get(
            'search',
            '',
        ).strip()

        if search:
            queryset = queryset.filter(
                Q(username__icontains=search)
                | Q(email__icontains=search)
                | Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
            )

        serializer = AdminUserSerializer(
            queryset,
            many=True,
        )

        return Response({
            'users': serializer.data,
            'stats': get_user_stats(),
        })


class AdminUserStatusUpdateView(APIView):

    permission_classes = [IsAuthenticated, IsAdminPanelUser]

    def patch(self, request, pk):
        target_user = get_object_or_404(
            User,
            pk=pk,
        )

        if target_user.pk == request.user.pk:
            return Response(
                {
                    'detail': (
                        'You cannot change your own account status.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if target_user.is_staff or target_user.is_superuser:
            return Response(
                {
                    'detail': (
                        'Only customer accounts can be blocked '
                        'or unblocked.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = AdminUserStatusSerializer(
            data=request.data,
        )
        serializer.is_valid(raise_exception=True)

        is_active = serializer.validated_data['is_active']

        if target_user.is_active != is_active:
            target_user.is_active = is_active
            target_user.save(update_fields=['is_active'])

        return Response({
            'user': AdminUserSerializer(target_user).data,
            'stats': get_user_stats(),
        })
