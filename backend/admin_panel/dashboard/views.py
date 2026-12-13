
from datetime import datetime, time

from django.db.models import Sum
from django.db.models.functions import TruncMonth
from django.utils import timezone

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from products.models import Product
from accounts.models import User
from orders.models import Order

from admin_panel.permissions import IsAdminPanelUser


class AdminDashboardView(APIView):
    permission_classes = [IsAuthenticated, IsAdminPanelUser]

    LOW_STOCK_THRESHOLD = 5

    def get(self, request):

        # Product statistics
        total_products = Product.objects.count()

        active_products = Product.objects.filter(
            is_active=True
        ).count()

        low_stock_products = Product.objects.filter(
            is_active=True,
            stock__lte=self.LOW_STOCK_THRESHOLD
        ).values(
            "id", "title", "stock"
        ).order_by("stock")[:5]

        # Customer statistics
        total_customers = User.objects.filter(
            is_staff=False,
            is_superuser=False
        ).count()

        # Order statistics
        total_orders = Order.objects.count()

        # Revenue: paid orders excluding cancelled orders
        paid_orders = Order.objects.filter(
            payment_status="paid"
        ).exclude(
            order_status="cancelled"
        )

        revenue = paid_orders.aggregate(
            total=Sum("total_amount")
        )["total"] or 0

        # Monthly revenue for the last 7 months
        today = timezone.localdate()
        current_month = today.year * 12 + today.month - 1

        month_starts = []

        for offset in reversed(range(7)):
            month_number = current_month - offset
            year = month_number // 12
            month = month_number % 12 + 1

            month_starts.append(
                today.replace(year=year, month=month, day=1)
            )

        current_timezone = timezone.get_current_timezone()

        start_datetime = timezone.make_aware(
            datetime.combine(month_starts[0], time.min),
            current_timezone
        )

        monthly_revenue_rows = paid_orders.filter(
            created_at__gte=start_datetime
        ).annotate(
            month=TruncMonth(
                "created_at",
                tzinfo=current_timezone
            )
        ).values(
            "month"
        ).annotate(
            total=Sum("total_amount")
        ).order_by("month")

        monthly_revenue_map = {
            row["month"].strftime("%Y-%m"): float(row["total"] or 0)
            for row in monthly_revenue_rows
        }

        monthly_revenue = [
            {
                "month": month.strftime("%b"),
                "revenue": monthly_revenue_map.get(
                    month.strftime("%Y-%m"), 0
                )
            }
            for month in month_starts
        ]

        # Recent orders
        # Recent orders
        recent_orders = Order.objects.prefetch_related(
            "items"
        ).order_by("-created_at")[:5]

        recent_orders_data = [
            {
                "id": order.id,
                "order_number": order.order_number,
                "customer": order.full_name,
                "item_count": sum(
                    item.quantity for item in order.items.all()
                ),
                "total_amount": float(order.total_amount),
                "payment_method": order.payment_method,
                "payment_status": order.payment_status,
                "order_status": order.order_status,
                "created_at": order.created_at,
            }
            for order in recent_orders
        ]

        return Response({
            "total_products": total_products,
            "active_products": active_products,
            "total_customers": total_customers,
            "total_orders": total_orders,
            "total_revenue": float(revenue),
            "monthly_revenue": monthly_revenue,
            "recent_orders": recent_orders_data,
            "low_stock_products": list(low_stock_products),
        })