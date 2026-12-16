import { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  verifyEmail,
  resendEmailOTP,
} from "../services/authApi";

const AUTH_BG_IMAGE =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuDiuZQi8OCaHlBBUW2HLmo0LPm1V0S2mwAdm2vmpFYqFbT8Mp72MasnlEBkoz75T5H43dRq7RayDbyGS-eUwV-TjjYIRjoJ2EewK_Z_ExJehWba_ZYX0khjwyNrAilNaNvMYSXwq8pQvjtewsk_T90O_nTqtF-UMKW6ZlHRqG-tydduW5iqkrlc8rZJFJ8Qyz1n02eRI0V_O9ST4_zbEiCXCkLTH08T5jq-sf0GW7ivybw_nHalMnbHnmM5Pio4jHp-QfxxpyjqdAs";

const VerifyEmail = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const email = location.state?.email || "";

  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const inputRefs = useRef([]);

  const otpDigits = Array.from({ length: 6 }, (_, idx) => otp[idx] || "");

  const handleDigitChange = (index, rawValue) => {
    const cleaned = rawValue.replace(/\D/g, "");
    if (!cleaned) {
      const next = [...otpDigits];
      next[index] = "";
      setOtp(next.join(""));
      return;
    }

    if (cleaned.length > 1) {
      const pasted = cleaned.slice(0, 6);
      setOtp(pasted);
      const focusIdx = Math.min(pasted.length - 1, 5);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[index] = cleaned;
    setOtp(next.join(""));

    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      const next = [...otpDigits];
      if (next[index]) {
        next[index] = "";
        setOtp(next.join(""));
      } else if (index > 0) {
        next[index - 1] = "";
        setOtp(next.join(""));
        inputRefs.current[index - 1]?.focus();
      }
      return;
    }

    if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);

    if (!pasted) return;
    setOtp(pasted);
    const targetIdx = Math.min(pasted.length - 1, 5);
    inputRefs.current[targetIdx]?.focus();
  };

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
      inputRefs.current[0]?.focus();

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
        {/* Left: OTP Form */}
        <div className="p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
          <p className="text-center text-xs uppercase tracking-[0.25em] text-[#d4af37]/80 mb-2">
            BloomCraft
          </p>

          <h2 className="text-3xl sm:text-4xl text-center text-[#d4af37] mb-3">
            Verify Your Email
          </h2>

          <p className="text-center text-sm text-gray-400 mb-1">
            Enter the 6-digit OTP sent to:
          </p>

          <p className="text-center text-sm sm:text-base font-medium text-white break-all mb-6">
            {email}
          </p>

          <form onSubmit={handleVerify}>
            <div
              className="flex items-center justify-center gap-2 sm:gap-2.5 mb-6"
              onPaste={handlePaste}
            >
              {otpDigits.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => {
                    inputRefs.current[index] = el;
                  }}
                  type="text"
                  value={digit}
                  onChange={(e) => handleDigitChange(index, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  onFocus={(e) => e.target.select()}
                  maxLength={1}
                  inputMode="numeric"
                  autoComplete={index === 0 ? "one-time-code" : "off"}
                  aria-label={`OTP digit ${index + 1}`}
                  className="w-10 h-12 sm:w-11 sm:h-13 bg-transparent border border-gray-600 focus:border-[#d4af37] focus:ring-1 focus:ring-[#d4af37] rounded text-center text-xl font-semibold text-white outline-none transition"
                />
              ))}
            </div>

            <button
              type="submit"
              disabled={loading || resending}
              className="w-full bg-[#d4af37] text-black py-3 rounded font-semibold hover:opacity-90 transition disabled:opacity-50"
            >
              {loading ? "Verifying..." : "Verify Email"}
            </button>
          </form>

          <div className="text-center mt-6">
            <p className="text-gray-400 text-sm mb-2">
              Didn&apos;t receive the OTP?
            </p>

            <button
              type="button"
              onClick={handleResendOTP}
              disabled={resending || loading}
              className="text-[#d4af37] font-semibold hover:underline disabled:opacity-50"
            >
              {resending ? "Sending..." : "Resend OTP"}
            </button>
          </div>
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
              Handcrafted Florals
            </p>
            <p className="text-sm text-gray-200 mt-1">
              Timeless arrangements crafted with warmth and elegance.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VerifyEmail;
