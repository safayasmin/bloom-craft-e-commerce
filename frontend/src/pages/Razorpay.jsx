import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

const Razorpay = () => {
  const navigate = useNavigate();

  useEffect(() => {
    navigate("/checkout", { replace: true });
  }, [navigate]);

  return (
    <div className="min-h-screen bg-[#0f172a] flex items-center justify-center text-white">
      <div className="text-center">
        <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="mt-4">Redirecting to checkout...</p>
      </div>
    </div>
  );
};

export default Razorpay;
