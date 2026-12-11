
from django.urls import path

from .views import (
    CODCreateOrderView,
    MyOrdersView,
    RazorpayCreateOrderView,
)

urlpatterns = [
    path(
        "cod/create/",
        CODCreateOrderView.as_view(),
        name="cod-create-order",
    ),
    path(
        "razorpay/create/",
        RazorpayCreateOrderView.as_view(),
        name="razorpay-create-order",
    ),
    path(
        "my/",
        MyOrdersView.as_view(),
        name="my-orders",
    ),
]
