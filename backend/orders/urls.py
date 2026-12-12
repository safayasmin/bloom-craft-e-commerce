
from django.urls import path

from .views import (
    CODCreateOrderView,
    MyOrdersView,
    RazorpayCreateOrderView,
    RazorpayVerifyPaymentView,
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
        "razorpay/verify/",
        RazorpayVerifyPaymentView.as_view(),
        name="razorpay-verify-payment",
    ),
    path(
        "my/",
        MyOrdersView.as_view(),
        name="my-orders",
    ),
]
