from django.db.models import Q, Sum
from django.shortcuts import get_object_or_404

from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from admin_panel.permissions import IsAdminPanelUser
from orders.models import Order

from .serializers import (
    AdminOrderDetailSerializer,
    AdminOrderListSerializer,
    AdminOrderStatusSerializer,
)


def get_admin_orders_list_queryset():
    return (
        Order.objects
        .select_related("user")
        .annotate(item_count=Sum("items__quantity"))
        .order_by("-created_at", "-id")
    )


def get_admin_orders_detail_queryset():
    return get_admin_orders_list_queryset().prefetch_related(
        "items__product",
        "items__variant",
    )


class AdminOrderListView(APIView):
    permission_classes = [IsAuthenticated, IsAdminPanelUser]

    def get(self, request):
        queryset = get_admin_orders_list_queryset()

        search = request.query_params.get(
            "search",
            "",
        ).strip()

        if search:
            queryset = queryset.filter(
                Q(order_number__icontains=search)
                | Q(full_name__icontains=search)
                | Q(user__username__icontains=search)
                | Q(user__email__icontains=search)
            )

        serializer = AdminOrderListSerializer(
            queryset,
            many=True,
        )

        return Response(serializer.data)


class AdminOrderDetailView(APIView):
    permission_classes = [IsAuthenticated, IsAdminPanelUser]

    def get(self, request, pk):
        order = get_object_or_404(
            get_admin_orders_detail_queryset(),
            pk=pk,
        )

        serializer = AdminOrderDetailSerializer(
            order,
            context={"request": request},
        )

        return Response(serializer.data)


class AdminOrderStatusUpdateView(APIView):
    permission_classes = [IsAuthenticated, IsAdminPanelUser]

    def patch(self, request, pk):
        order = get_object_or_404(
            get_admin_orders_detail_queryset(),
            pk=pk,
        )

        serializer = AdminOrderStatusSerializer(
            data=request.data,
        )
        serializer.is_valid(raise_exception=True)

        order.order_status = serializer.validated_data[
            "order_status"
        ]
        order.save(
            update_fields=["order_status", "updated_at"]
        )

        response_serializer = AdminOrderDetailSerializer(order)

        return Response(response_serializer.data)
