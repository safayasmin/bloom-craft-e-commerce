
import { useState } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import toast from "react-hot-toast";
import { verifyForgotPasswordOTP } from "../services/authApi";

const VerifyResetOTP = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const email = location.state?.email || "";

  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (otp.length !== 6) {
      toast.error("Enter a valid 6-digit OTP");
      return;
    }

    try {
      setLoading(true);

      const response = await verifyForgotPasswordOTP(email, otp);

      toast.success(
        response.data.message || "OTP verified successfully"
      );

      navigate("/reset-password", {
        state: { email, otp },
      });
    } catch (error) {
      toast.error(
        error.response?.data?.detail || "Invalid OTP. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  if (!email) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center">
        <p className="text-gray-600 mb-4">
          Email address not found. Please start again.
        </p>
        <Link to="/forgot-password" className="text-[#b38b20]">
          Back to Forgot Password
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-white p-8 rounded-xl shadow-md">
        <h2 className="text-2xl font-semibold text-center mb-3">
          Verify OTP
        </h2>

        <p className="text-gray-500 text-center mb-6">
          Enter the 6-digit password reset OTP sent to {email}.
        </p>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-medium mb-2">
              OTP
            </label>

            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) =>
                setOtp(e.target.value.replace(/\D/g, ""))
              }
              placeholder="Enter 6-digit OTP"
              className="w-full border rounded-lg px-4 py-3 text-center tracking-[0.5em] outline-none focus:ring-2 focus:ring-[#d4af37]"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading || otp.length !== 6}
            className="w-full bg-[#d4af37] text-white py-3 rounded-lg font-medium disabled:opacity-50"
          >
            {loading ? "Verifying..." : "Verify OTP"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default VerifyResetOTP;
