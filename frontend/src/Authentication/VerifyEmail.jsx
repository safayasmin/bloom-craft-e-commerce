
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  verifyEmail,
  resendEmailOTP,
} from "../services/authApi";

const VerifyEmail = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const email = location.state?.email || "";

  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  // VERIFY OTP
  const handleVerify = async (e) => {
    e.preventDefault();

    if (!email) {
      toast.error("Email not found. Please register again.");
      navigate("/register");
      return;
    }

    if (!/^\d{6}$/.test(otp)) {
      toast.error("Please enter a valid 6-digit OTP.");
      return;
    }

    try {
      setLoading(true);

      const response = await verifyEmail(email, otp);

      toast.success(
        response.message || "Email verified successfully!"
      );

      navigate("/login");
    } catch (error) {
      toast.error(
        error.response?.data?.detail ||
        "OTP verification failed."
      );
    } finally {
      setLoading(false);
    }
  };

  // RESEND OTP
  const handleResendOTP = async () => {
    if (!email) {
      toast.error("Email not found. Please register again.");
      navigate("/register");
      return;
    }

    try {
      setResending(true);

      const response = await resendEmailOTP(email);

      setOtp("");

      toast.success(
        response.message || "New OTP sent successfully!"
      );
    } catch (error) {
      toast.error(
        error.response?.data?.detail ||
        "Unable to resend OTP."
      );
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-gray-100">

      <div className="w-full max-w-md bg-white shadow-lg rounded-xl p-8">

        <h2 className="text-3xl font-semibold text-center mb-4">
          Verify Your Email
        </h2>

        <p className="text-center text-gray-600 mb-2">
          Enter the 6-digit OTP sent to:
        </p>

        <p className="text-center font-medium mb-6">
          {email}
        </p>

        <form onSubmit={handleVerify}>

          <input
            type="text"
            value={otp}
            onChange={(e) =>
              setOtp(
                e.target.value.replace(/\D/g, "").slice(0, 6)
              )
            }
            placeholder="Enter 6-digit OTP"
            maxLength={6}
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            className="w-full border border-gray-300 rounded-lg p-3 mb-4 text-center tracking-widest text-xl"
          />

          <button
            type="submit"
            disabled={loading || resending}
            className="w-full bg-[#d4af37] text-black py-3 rounded-lg font-semibold disabled:opacity-50"
          >
            {loading ? "Verifying..." : "Verify Email"}
          </button>

        </form>

        <div className="text-center mt-6">

          <p className="text-gray-600 mb-2">
            Didn't receive the OTP?
          </p>

          <button
            type="button"
            onClick={handleResendOTP}
            disabled={resending || loading}
            className="text-[#b89525] font-semibold disabled:opacity-50"
          >
            {resending ? "Sending..." : "Resend OTP"}
          </button>

        </div>

      </div>

    </div>
  );
};

export default VerifyEmail;
