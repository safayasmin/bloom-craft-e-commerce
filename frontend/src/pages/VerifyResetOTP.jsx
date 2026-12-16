import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import toast from "react-hot-toast";
import { forgotPassword, verifyForgotPasswordOTP } from "../services/authApi";

const RESET_OTP_SESSION_KEY = "bloomcraft_reset_otp_session";
const RESEND_COOLDOWN_SECONDS = 60;
const AUTH_BG_IMAGE =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuDiuZQi8OCaHlBBUW2HLmo0LPm1V0S2mwAdm2vmpFYqFbT8Mp72MasnlEBkoz75T5H43dRq7RayDbyGS-eUwV-TjjYIRjoJ2EewK_Z_ExJehWba_ZYX0khjwyNrAilNaNvMYSXwq8pQvjtewsk_T90O_nTqtF-UMKW6ZlHRqG-tydduW5iqkrlc8rZJFJ8Qyz1n02eRI0V_O9ST4_zbEiCXCkLTH08T5jq-sf0GW7ivybw_nHalMnbHnmM5Pio4jHp-QfxxpyjqdAs";

const readResetOtpSession = () => {
  try {
    const raw = sessionStorage.getItem(RESET_OTP_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const computeRemainingCooldown = (session, email) => {
  if (!session || !email) return 0;
  if (session.email?.toLowerCase() !== email.toLowerCase()) return 0;
  const remainingMs = Number(session.cooldownUntil) - Date.now();
  return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
};

const VerifyResetOTP = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const storedSession = readResetOtpSession();
  const email = location.state?.email || storedSession?.email || "";

  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(() =>
    computeRemainingCooldown(storedSession, email)
  );

  const inputRefs = useRef([]);
  const verifySubmittingRef = useRef(false);
  const resendSubmittingRef = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (verifySubmittingRef.current || loading || resending) return;

    if (otp.length !== 6) {
      toast.error("Enter a valid 6-digit OTP");
      return;
    }

    verifySubmittingRef.current = true;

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
      verifySubmittingRef.current = false;
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    if (
      resendSubmittingRef.current ||
      resending ||
      loading ||
      cooldown > 0 ||
      !email
    ) {
      return;
    }

    resendSubmittingRef.current = true;

    try {
      setResending(true);

      const response = await forgotPassword(email);
      const nextCooldown =
        Number(response.data?.cooldown_seconds) || RESEND_COOLDOWN_SECONDS;

      sessionStorage.setItem(
        RESET_OTP_SESSION_KEY,
        JSON.stringify({
          email,
          cooldownUntil: Date.now() + nextCooldown * 1000,
        })
      );

      setOtp("");
      setCooldown(nextCooldown);
      inputRefs.current[0]?.focus();

      toast.success(
        response.data?.message || "A new OTP has been sent to your email."
      );
    } catch (error) {
      const retryAfter = Number(error.response?.data?.retry_after);
      if (retryAfter > 0) {
        sessionStorage.setItem(
          RESET_OTP_SESSION_KEY,
          JSON.stringify({
            email,
            cooldownUntil: Date.now() + retryAfter * 1000,
          })
        );
        setCooldown(retryAfter);
      }

      toast.error(
        error.response?.data?.detail ||
          "Unable to resend OTP. Please try again."
      );
    } finally {
      resendSubmittingRef.current = false;
      setResending(false);
    }
  };

  if (!email) {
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
            Email address not found. Please start again.
          </p>
          <Link to="/forgot-password" className="text-[#d4af37] font-medium hover:underline">
            Back to Forgot Password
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
        {/* Left: Reset OTP Form */}
        <div className="p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
          <p className="text-center text-xs uppercase tracking-[0.25em] text-[#d4af37]/80 mb-2">
            BloomCraft
          </p>

          <h2 className="text-3xl sm:text-4xl text-center text-[#d4af37] mb-3">
            Verify OTP
          </h2>

          <p className="text-gray-400 text-sm text-center mb-6 break-all">
            Enter the 6-digit password reset OTP sent to{" "}
            <span className="text-white font-medium">{email}</span>.
          </p>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-300 text-center mb-3">
                OTP Code
              </label>

              <div
                className="flex items-center justify-center gap-2 sm:gap-2.5"
                onPaste={handlePaste}
              >
                {otpDigits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      inputRefs.current[index] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleDigitChange(index, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(index, e)}
                    onFocus={(e) => e.target.select()}
                    autoComplete={index === 0 ? "one-time-code" : "off"}
                    aria-label={`Reset OTP digit ${index + 1}`}
                    disabled={loading}
                    className="w-10 h-12 sm:w-11 sm:h-13 bg-transparent border border-gray-600 focus:border-[#d4af37] focus:ring-1 focus:ring-[#d4af37] rounded text-center text-xl font-semibold text-white outline-none transition disabled:opacity-50"
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || resending || otp.length !== 6}
              className="w-full bg-[#d4af37] text-black py-3 rounded font-semibold hover:opacity-90 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Verifying..." : "Verify OTP"}
            </button>
          </form>

          <div className="text-center mt-6">
            <p className="text-gray-400 text-sm mb-2">
              Didn&apos;t receive the OTP?
            </p>

            <button
              type="button"
              onClick={handleResendOTP}
              disabled={resending || loading || cooldown > 0}
              className="text-sm font-semibold text-[#d4af37] hover:underline disabled:opacity-50 disabled:no-underline disabled:cursor-not-allowed"
            >
              {resending
                ? "Sending..."
                : cooldown > 0
                  ? `Resend OTP in ${cooldown}s`
                  : "Resend OTP"}
            </button>

            <p className="text-center text-xs mt-4 text-gray-400">
              <Link to="/forgot-password" className="text-[#d4af37] font-medium hover:underline">
                Back to Forgot Password
              </Link>
            </p>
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
              Delicate blooms preserved with lasting beauty.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VerifyResetOTP;
