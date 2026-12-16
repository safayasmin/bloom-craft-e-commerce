import { useRef, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import toast from "react-hot-toast";
import { forgotPassword } from "../services/authApi";

const RESET_OTP_SESSION_KEY = "bloomcraft_reset_otp_session";
const AUTH_BG_IMAGE =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuDiuZQi8OCaHlBBUW2HLmo0LPm1V0S2mwAdm2vmpFYqFbT8Mp72MasnlEBkoz75T5H43dRq7RayDbyGS-eUwV-TjjYIRjoJ2EewK_Z_ExJehWba_ZYX0khjwyNrAilNaNvMYSXwq8pQvjtewsk_T90O_nTqtF-UMKW6ZlHRqG-tydduW5iqkrlc8rZJFJ8Qyz1n02eRI0V_O9ST4_zbEiCXCkLTH08T5jq-sf0GW7ivybw_nHalMnbHnmM5Pio4jHp-QfxxpyjqdAs";

const ForgotPassword = () => {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const submittingRef = useRef(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current || loading) return;

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      toast.error("Please enter your email");
      return;
    }

    submittingRef.current = true;

    try {
      setLoading(true);

      const response = await forgotPassword(cleanEmail);
      const cooldownSeconds = Number(response.data?.cooldown_seconds) || 60;

      sessionStorage.setItem(
        RESET_OTP_SESSION_KEY,
        JSON.stringify({
          email: cleanEmail,
          cooldownUntil: Date.now() + cooldownSeconds * 1000,
        })
      );

      toast.success(
        response.data.message || "OTP sent successfully"
      );

      navigate("/verify-reset-otp", {
        state: { email: cleanEmail },
      });
    } catch (error) {
      const retryAfter = Number(error.response?.data?.retry_after);
      if (retryAfter > 0) {
        sessionStorage.setItem(
          RESET_OTP_SESSION_KEY,
          JSON.stringify({
            email: cleanEmail,
            cooldownUntil: Date.now() + retryAfter * 1000,
          })
        );
      }

      const message =
        error.response?.data?.email?.[0] ||
        error.response?.data?.detail ||
        "Unable to send OTP. Please try again.";

      toast.error(message);
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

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
        {/* Left: Forgot Password Form */}
        <div className="p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
          <p className="text-center text-xs uppercase tracking-[0.25em] text-[#d4af37]/80 mb-2">
            BloomCraft
          </p>

          <h2 className="text-3xl sm:text-4xl text-center text-[#d4af37] mb-3">
            Forgot Password?
          </h2>

          <p className="text-gray-400 text-sm text-center mb-6">
            Enter your registered email address. We&apos;ll send you an OTP
            to reset your password.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Email Address
              </label>

              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                disabled={loading}
                className="w-full p-3 bg-transparent border border-gray-600 focus:border-[#d4af37] text-white rounded outline-none transition disabled:opacity-50"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#d4af37] text-black py-3 rounded font-semibold hover:opacity-90 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Sending OTP..." : "Send OTP"}
            </button>
          </form>

          <p className="text-center text-sm mt-6 text-gray-400">
            Remember your password?{" "}
            <Link to="/login" className="text-[#d4af37] font-medium hover:underline">
              Login
            </Link>
          </p>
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
              Artisanal blooms curated for every cherished moment.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
