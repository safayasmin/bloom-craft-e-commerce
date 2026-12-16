import { useState } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import toast from "react-hot-toast";
import { resetPassword } from "../services/authApi";

const AUTH_BG_IMAGE =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuDiuZQi8OCaHlBBUW2HLmo0LPm1V0S2mwAdm2vmpFYqFbT8Mp72MasnlEBkoz75T5H43dRq7RayDbyGS-eUwV-TjjYIRjoJ2EewK_Z_ExJehWba_ZYX0khjwyNrAilNaNvMYSXwq8pQvjtewsk_T90O_nTqtF-UMKW6ZlHRqG-tydduW5iqkrlc8rZJFJ8Qyz1n02eRI0V_O9ST4_zbEiCXCkLTH08T5jq-sf0GW7ivybw_nHalMnbHnmM5Pio4jHp-QfxxpyjqdAs";

const ResetPassword = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const email = location.state?.email || "";
  const otp = location.state?.otp || "";

  const [form, setForm] = useState({
    newPassword: "",
    confirmPassword: "",
  });

  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (form.newPassword.length < 8) {
      toast.error("Password must contain at least 8 characters");
      return;
    }

    if (form.newPassword !== form.confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    try {
      setLoading(true);

      const response = await resetPassword(
        email,
        otp,
        form.newPassword,
        form.confirmPassword
      );

      toast.success(
        response.data.message || "Password reset successful"
      );

      sessionStorage.removeItem("bloomcraft_reset_otp_session");
      navigate("/login");
    } catch (error) {
      toast.error(
        error.response?.data?.detail ||
        "Unable to reset password. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  if (!email || !otp) {
    return (
      <div className="min-h-screen relative flex items-center justify-center overflow-hidden px-4">
        <div className="absolute inset-0">
          <img
            src={AUTH_BG_IMAGE}
            alt="bg"
            className="w-full h-full object-cover opacity-40"
          />
          <div className="absolute inset-0 bg-black/80" />
        </div>
        <div className="relative z-10 w-full max-w-md bg-black/50 backdrop-blur-xl border border-[#d4af37]/20 rounded-xl p-8 text-center">
          <p className="text-gray-300 mb-4">
            Invalid password reset session. Please start again.
          </p>

          <Link to="/forgot-password" className="text-[#d4af37] font-medium hover:underline">
            Forgot Password
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative flex items-center justify-center overflow-hidden px-4 py-10">
      {/* Background */}
      <div className="absolute inset-0">
        <img
          src={AUTH_BG_IMAGE}
          alt="bg"
          className="w-full h-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-black/80" />
      </div>

      {/* Glassmorphic Split Card */}
      <div className="relative z-10 w-full max-w-4xl bg-black/50 backdrop-blur-xl border border-[#d4af37]/20 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-2 shadow-2xl">
        {/* Left: Reset Password Form */}
        <div className="p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
          <p className="text-center text-xs uppercase tracking-[0.25em] text-[#d4af37]/80 mb-2">
            BloomCraft
          </p>

          <h2 className="text-3xl sm:text-4xl text-center text-[#d4af37] mb-3">
            Reset Password
          </h2>

          <p className="text-gray-400 text-sm text-center mb-6">
            Create a new password for your account.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                New Password
              </label>

              <input
                type="password"
                name="newPassword"
                value={form.newPassword}
                onChange={handleChange}
                placeholder="Enter new password"
                className="w-full p-3 bg-transparent border border-gray-600 focus:border-[#d4af37] text-white rounded outline-none transition"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Confirm Password
              </label>

              <input
                type="password"
                name="confirmPassword"
                value={form.confirmPassword}
                onChange={handleChange}
                placeholder="Confirm new password"
                className="w-full p-3 bg-transparent border border-gray-600 focus:border-[#d4af37] text-white rounded outline-none transition"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#d4af37] text-black py-3 rounded font-semibold hover:opacity-90 transition disabled:opacity-50"
            >
              {loading ? "Resetting..." : "Reset Password"}
            </button>
          </form>
        </div>

        {/* Right: Floral Visual */}
        <div className="relative min-h-[220px] sm:min-h-[260px] md:min-h-full border-t md:border-t-0 md:border-l border-[#d4af37]/20">
          <img
            src="/images/Boutique.webp"
            alt="BloomCraft floral arrangement"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/30" />
          <div className="absolute bottom-5 left-5 right-5">
            <p className="text-xs uppercase tracking-[0.2em] text-[#d4af37]">
              BloomCraft Boutique
            </p>
            <p className="text-sm text-gray-200 mt-1">
              Luxury floral keepsakes crafted to last.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;
