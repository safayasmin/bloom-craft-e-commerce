from django.urls import path, include

urlpatterns = [
    path('dashboard/', include('admin_panel.dashboard.urls')),
    path('products/', include('admin_panel.products.urls')),
    path('users/', include('admin_panel.users.urls')),
    path('orders/', include('admin_panel.orders.urls')),
]