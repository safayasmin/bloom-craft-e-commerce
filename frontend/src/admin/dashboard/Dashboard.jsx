
import React, { useEffect, useState } from "react";
import StatCard from "./StatCard";
import RevenueChart from "./RevenueChart";
import RecentOrders from "./RecentOrders";
import api from "../../services/authApi";

const Dashboard = () => {
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const response = await api.get("/admin/dashboard/");
        console.log("Admin Dashboard Data:", response.data);
        setDashboardData(response.data);
      } catch (error) {
        console.error(
          "Dashboard API Error:",
          error.response?.data || error.message
        );

        setError(
          error.response?.data?.detail ||
          "Failed to load dashboard data."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="text-center text-white py-10">
        Loading dashboard...
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center text-red-400 py-10">
        {error}
      </div>
    );
  }

  if (!dashboardData) return null;

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Products"
          value={dashboardData.total_products}
          color="#EAB308"
        />

        <StatCard
          title="Total Customers"
          value={dashboardData.total_customers}
          color="#3B82F6"
        />

        <StatCard
          title="Total Orders"
          value={dashboardData.total_orders}
          color="#22C55E"
        />

        <StatCard
          title="Revenue"
          value={dashboardData.total_revenue}
          color="#EF4444"
          isCurrency
        />
      </div>

      <RevenueChart data={dashboardData.monthly_revenue} />

      <RecentOrders orders={dashboardData.recent_orders} />
    </div>
  );
};

export default Dashboard;
