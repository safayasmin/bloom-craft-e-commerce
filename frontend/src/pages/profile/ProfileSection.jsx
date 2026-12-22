import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  FiCamera,
  FiCheck,
  FiEdit2,
  FiMail,
  FiPhone,
  FiUser,
  FiX,
} from "../../component/Icons";
import api, {
  confirmChangePassword,
  requestChangePasswordOTP,
  verifyChangePasswordOTP,
} from "../../services/authApi";

const maskEmailAddress = (email) => {
  if (!email || !email.includes("@")) return "***";
  const [local, domain] = email.split("@");
  if (local.length <= 1) return `*@${domain}`;
  if (local.length === 2) return `${local[0]}*@${domain}`;
  const stars = "*".repeat(Math.min(local.length - 2, 4));
  return `${local[0]}${stars}${local[local.length - 1]}@${domain}`;
};

const formatCountdown = (seconds) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
};

const getApiDetail = (error, fallback) =>
  error?.response?.data?.detail ||
  error?.response?.data?.errors?.[0] ||
  fallback;

const ProfileSection = ({ profile, onUpdateProfile }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState(profile);
  const [errors, setErrors] = useState({});
  const fileInputRef = useRef(null);

  // Change Password via Email OTP state
  const [pwdStep, setPwdStep] = useState("idle"); // idle | request | otp | password
  const [maskedEmail, setMaskedEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [expirySeconds, setExpirySeconds] = useState(0);
  const [requestingOtp, setRequestingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [pwdFeedback, setPwdFeedback] = useState({ type: "", text: "" });
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const otpInputRefs = useRef([]);

  useEffect(() => {
    if (resendCooldown <= 0 && expirySeconds <= 0) return undefined;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
      setExpirySeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown, expirySeconds]);

  const otpDigits = Array.from({ length: 6 }, (_, idx) => otp[idx] || "");

  const resetChangePasswordFlow = (preserveFeedback = false) => {
    setPwdStep("idle");
    setOtp("");
    setResendCooldown(0);
    setExpirySeconds(0);
    setNewPassword("");
    setConfirmPassword("");
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    if (!preserveFeedback) {
      setPwdFeedback({ type: "", text: "" });
    }
  };

  const handleOpenChangePassword = () => {
    setPwdFeedback({ type: "", text: "" });
    setMaskedEmail(maskEmailAddress(profile.email));
    setPwdStep("request");
  };

  const handleSendPasswordOtp = async (isResend = false) => {
    if (requestingOtp || (isResend && resendCooldown > 0)) return;
    setRequestingOtp(true);
    setPwdFeedback({ type: "", text: "" });

    try {
      const data = await requestChangePasswordOTP();
      setMaskedEmail(data.masked_email || maskEmailAddress(profile.email));
      setResendCooldown(Number(data.cooldown_seconds) || 60);
      setExpirySeconds(Number(data.expires_in_seconds) || 300);
      setOtp("");
      setPwdStep("otp");
      const msg =
        data.message || "Verification OTP sent to your registered email.";
      setPwdFeedback({ type: "success", text: msg });
      toast.success(msg);
      setTimeout(() => otpInputRefs.current[0]?.focus(), 50);
    } catch (error) {
      const retryAfter = Number(error?.response?.data?.retry_after);
      if (retryAfter > 0) {
        setResendCooldown(retryAfter);
      }
      const msg = getApiDetail(error, "Unable to send OTP. Please try again.");
      setPwdFeedback({ type: "error", text: msg });
      toast.error(msg);
    } finally {
      setRequestingOtp(false);
    }
  };

  const handleOtpDigitChange = (index, rawValue) => {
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
      otpInputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[index] = cleaned;
    setOtp(next.join(""));

    if (index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      const next = [...otpDigits];
      if (next[index]) {
        next[index] = "";
        setOtp(next.join(""));
      } else if (index > 0) {
        next[index - 1] = "";
        setOtp(next.join(""));
        otpInputRefs.current[index - 1]?.focus();
      }
      return;
    }

    if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      e.preventDefault();
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);
    if (!pasted) return;
    setOtp(pasted);
    const focusIdx = Math.min(pasted.length - 1, 5);
    otpInputRefs.current[focusIdx]?.focus();
  };

  const handleVerifyPasswordOtp = async (e) => {
    e.preventDefault();
    if (verifyingOtp) return;

    if (!/^\d{6}$/.test(otp)) {
      const msg = "Please enter the complete 6-digit numeric OTP.";
      setPwdFeedback({ type: "error", text: msg });
      toast.error(msg);
      return;
    }

    setVerifyingOtp(true);
    setPwdFeedback({ type: "", text: "" });

    try {
      const data = await verifyChangePasswordOTP(otp);
      const msg = data.message || "OTP verified successfully.";
      setPwdStep("password");
      setPwdFeedback({ type: "success", text: msg });
      toast.success(msg);
    } catch (error) {
      const msg = getApiDetail(error, "Invalid or expired OTP.");
      setPwdFeedback({ type: "error", text: msg });
      toast.error(msg);
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleSaveNewPassword = async (e) => {
    e.preventDefault();
    if (updatingPassword) return;

    if (newPassword.length < 8) {
      const msg = "Password must be at least 8 characters.";
      setPwdFeedback({ type: "error", text: msg });
      toast.error(msg);
      return;
    }

    if (newPassword.length > 128) {
      const msg = "Password must not exceed 128 characters.";
      setPwdFeedback({ type: "error", text: msg });
      toast.error(msg);
      return;
    }

    if (newPassword !== confirmPassword) {
      const msg = "New password and confirm password do not match.";
      setPwdFeedback({ type: "error", text: msg });
      toast.error(msg);
      return;
    }

    setUpdatingPassword(true);
    setPwdFeedback({ type: "", text: "" });

    try {
      const data = await confirmChangePassword(
        otp,
        newPassword,
        confirmPassword
      );
      const msg = data.message || "Password changed successfully.";
      resetChangePasswordFlow(true);
      setPwdFeedback({ type: "success", text: msg });
      toast.success(msg);
    } catch (error) {
      const msg = getApiDetail(error, "Unable to update password.");
      setPwdFeedback({ type: "error", text: msg });
      toast.error(msg);
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleStartEdit = () => {
    setForm(profile);
    setErrors({});
    setIsEditing(true);
  };

  const handleCancel = () => {
    setForm(profile);
    setErrors({});
    setIsEditing(false);
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.username?.trim()) {
      nextErrors.username = "Username is required";
    }
    if (!form.email?.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      nextErrors.email = "Please enter a valid email address";
    }
    if (!form.phone?.trim() || form.phone.replace(/\D/g, "").length < 7) {
      nextErrors.phone = "Please enter a valid phone number";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSave = async (e) => {
    e.preventDefault();

    if (!validate()) return;

    try {
      const response = await api.patch("/profiles/me/", {
        phone: form.phone.trim(),
      });

      onUpdateProfile({
        ...profile,
        ...response.data,
      });

      setForm((prev) => ({
        ...prev,
        ...response.data,
      }));

      setIsEditing(false);
      toast.success("Profile updated successfully");
    } catch (error) {
      console.error("Profile update failed:", error);
      toast.error("Failed to update profile");
    }
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image size should be less than 5MB");
      return;
    }

    try {
      const formData = new FormData();
      formData.append("avatar", file);

      const response = await api.patch("/profiles/me/", formData);

      onUpdateProfile({
        ...profile,
        ...response.data,
      });

      setForm((prev) => ({
        ...prev,
        ...response.data,
      }));

      toast.success("Profile photo updated successfully");
    } catch (error) {
      console.error("Avatar upload failed:", error);
      toast.error(
        error.response?.data?.avatar?.[0] || "Failed to upload profile photo"
      );
    } finally {
      e.target.value = "";
    }
  };

  const currentAvatar = isEditing ? form.avatar : profile.avatar;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-[#e9c349]/15">
        <div>
          <p className="text-xs uppercase tracking-[3px] text-[#e9c349] mb-1">
            Personal Sanctuary
          </p>
          <h2
            className="text-2xl sm:text-3xl text-white font-semibold"
            style={{ fontFamily: "Playfair Display, serif" }}
          >
            Profile Details
          </h2>
        </div>

        {!isEditing && (
          <button
            type="button"
            onClick={handleStartEdit}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full border border-[#e9c349] text-[#e9c349] hover:bg-[#e9c349] hover:text-black transition duration-300 text-xs uppercase tracking-[2px] font-semibold cursor-pointer self-start sm:self-auto"
          >
            <FiEdit2 size={15} />
            Edit Profile
          </button>
        )}
      </div>

      {/* Avatar & Identity Card */}
      <div className="bg-[#181818]/80 border border-[#e9c349]/15 rounded-2xl p-6 flex flex-col sm:flex-row items-center gap-6">
        <div className="relative group shrink-0">
          <div className="w-28 h-28 rounded-full overflow-hidden border-2 border-[#e9c349]/60 shadow-[0_0_25px_rgba(233,195,73,0.18)] bg-[#0f0f0f]">
            {currentAvatar ? (
              <img
                src={currentAvatar}
                alt={`${profile.username} profile`}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[#e9c349]">
                <FiUser size={40} />
              </div>
            )}
          </div>

          <button
            type="button"
            aria-label="Change profile picture"
            onClick={() => fileInputRef.current?.click()}
            className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-[#e9c349] text-black flex items-center justify-center shadow-lg hover:bg-[#f5d76e] transition cursor-pointer"
          >
            <FiCamera size={16} />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleAvatarChange}
            className="hidden"
          />
        </div>

        <div className="text-center sm:text-left flex-1 min-w-0">
          <h3
            className="text-xl sm:text-2xl text-white font-semibold truncate"
            style={{ fontFamily: "Playfair Display, serif" }}
          >
            {profile.username}
          </h3>
          <p className="text-sm text-gray-400 mt-1 truncate">{profile.email}</p>

          <div className="mt-3 flex flex-wrap items-center justify-center sm:justify-start gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-xs uppercase tracking-[1.5px] text-[#e9c349] hover:text-[#f5e6d3] underline underline-offset-4 transition cursor-pointer"
            >
              Change Photo
            </button>
          </div>
        </div>
      </div>

      {/* Details / Edit Form */}
      {isEditing ? (
        <form
          onSubmit={handleSave}
          className="bg-[#181818]/80 border border-[#e9c349]/25 rounded-2xl p-6 space-y-5"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Username */}
            <div>
              <label
                htmlFor="profile-username"
                className="block text-xs uppercase tracking-[2px] text-[#c9a66b] mb-2"
              >
                Username
              </label>
              <input
                id="profile-username"
                type="text"
                value={form.username}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, username: e.target.value }))
                }
                placeholder="Enter your username"
                className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-[#e9c349]/25 text-white placeholder-gray-500 focus:outline-none focus:border-[#e9c349] transition"
              />
              {errors.username && (
                <p className="text-xs text-red-400 mt-1.5">{errors.username}</p>
              )}
            </div>

            {/* Email */}
            <div>
              <label
                htmlFor="profile-email"
                className="block text-xs uppercase tracking-[2px] text-[#c9a66b] mb-2"
              >
                Email Address
              </label>
              <input
                id="profile-email"
                type="email"
                value={form.email}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, email: e.target.value }))
                }
                placeholder="Enter your email"
                className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-[#e9c349]/25 text-white placeholder-gray-500 focus:outline-none focus:border-[#e9c349] transition"
              />
              {errors.email && (
                <p className="text-xs text-red-400 mt-1.5">{errors.email}</p>
              )}
            </div>

            {/* Phone */}
            <div className="md:col-span-2">
              <label
                htmlFor="profile-phone"
                className="block text-xs uppercase tracking-[2px] text-[#c9a66b] mb-2"
              >
                Phone Number
              </label>
              <input
                id="profile-phone"
                type="tel"
                value={form.phone}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, phone: e.target.value }))
                }
                placeholder="+91 98765 43210"
                className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-[#e9c349]/25 text-white placeholder-gray-500 focus:outline-none focus:border-[#e9c349] transition"
              />
              {errors.phone && (
                <p className="text-xs text-red-400 mt-1.5">{errors.phone}</p>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={handleCancel}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full border border-white/15 text-gray-300 hover:border-white/40 hover:text-white transition text-xs uppercase tracking-[2px] font-semibold cursor-pointer"
            >
              <FiX size={15} />
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-7 py-2.5 rounded-full bg-[#e9c349] text-black hover:bg-[#f5d76e] transition text-xs uppercase tracking-[2px] font-bold shadow-[0_0_20px_rgba(233,195,73,0.25)] cursor-pointer"
            >
              <FiCheck size={15} />
              Save Changes
            </button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[#181818]/80 border border-[#e9c349]/15 rounded-2xl p-5 hover:border-[#e9c349]/35 transition">
            <div className="flex items-center gap-2.5 text-[#e9c349] text-xs uppercase tracking-[2px] mb-2">
              <FiUser size={15} />
              <span>Username</span>
            </div>
            <p className="text-white font-medium text-base break-words">
              {profile.username}
            </p>
          </div>

          <div className="bg-[#181818]/80 border border-[#e9c349]/15 rounded-2xl p-5 hover:border-[#e9c349]/35 transition">
            <div className="flex items-center gap-2.5 text-[#e9c349] text-xs uppercase tracking-[2px] mb-2">
              <FiMail size={15} />
              <span>Email Address</span>
            </div>
            <p className="text-white font-medium text-base break-all">
              {profile.email}
            </p>
          </div>

          <div className="bg-[#181818]/80 border border-[#e9c349]/15 rounded-2xl p-5 hover:border-[#e9c349]/35 transition">
            <div className="flex items-center gap-2.5 text-[#e9c349] text-xs uppercase tracking-[2px] mb-2">
              <FiPhone size={15} />
              <span>Phone Number</span>
            </div>
            <p className="text-white font-medium text-base">
              {profile.phone || "Not provided"}
            </p>
          </div>
        </div>
      )}

      {/* Account Security - Change Password using Email OTP */}
      <div className="pt-4 border-t border-[#e9c349]/15">
        <div className="bg-[#181818]/80 border border-[#e9c349]/15 rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-[#e9c349]/10 border border-[#e9c349]/30 flex items-center justify-center text-[#e9c349] shrink-0">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
                </svg>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[2px] text-[#e9c349]">
                  Account Security
                </p>
                <h3
                  className="text-xl text-white font-semibold"
                  style={{ fontFamily: "Playfair Display, serif" }}
                >
                  Change Password
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Verify your identity with a one-time code sent to your
                  registered email ({maskEmailAddress(profile.email)}).
                </p>
              </div>
            </div>

            {pwdStep === "idle" ? (
              <button
                type="button"
                onClick={handleOpenChangePassword}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full border border-[#e9c349] text-[#e9c349] hover:bg-[#e9c349] hover:text-black transition duration-300 text-xs uppercase tracking-[2px] font-semibold cursor-pointer self-start sm:self-auto shrink-0"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                Change Password
              </button>
            ) : (
              <button
                type="button"
                onClick={() => resetChangePasswordFlow(false)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full border border-white/15 text-gray-300 hover:border-white/40 hover:text-white transition text-xs uppercase tracking-[1.5px] font-semibold cursor-pointer self-start sm:self-auto shrink-0"
              >
                <FiX size={14} />
                Cancel
              </button>
            )}
          </div>

          {pwdFeedback.text && (
            <div
              role="status"
              className={`rounded-xl px-4 py-3 text-sm border ${
                pwdFeedback.type === "error"
                  ? "bg-red-500/10 border-red-500/35 text-red-400"
                  : "bg-emerald-500/10 border-emerald-500/35 text-emerald-300"
              }`}
            >
              {pwdFeedback.text}
            </div>
          )}

          {pwdStep === "request" && (
            <div className="bg-[#111111] border border-[#e9c349]/20 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[1.5px] text-[#c9a66b]">
                  Registered Email
                </p>
                <p className="text-sm font-semibold text-white mt-1">
                  {maskedEmail || maskEmailAddress(profile.email)}
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  A 6-digit verification code valid for 5 minutes will be sent.
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleSendPasswordOtp(false)}
                disabled={requestingOtp}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-[#e9c349] text-black hover:bg-[#f5d76e] transition text-xs uppercase tracking-[2px] font-bold shadow-[0_0_20px_rgba(233,195,73,0.25)] cursor-pointer disabled:opacity-55 shrink-0"
              >
                {requestingOtp ? "Sending OTP..." : "Send OTP"}
              </button>
            </div>
          )}

          {pwdStep === "otp" && (
            <form
              onSubmit={handleVerifyPasswordOtp}
              className="bg-[#111111] border border-[#e9c349]/25 rounded-2xl p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-400">
                <span>
                  OTP sent to{" "}
                  <strong className="text-white">{maskedEmail}</strong>
                </span>
                <span
                  className={`font-semibold px-2.5 py-1 rounded-full border ${
                    expirySeconds > 0
                      ? "bg-[#e9c349]/10 border-[#e9c349]/35 text-[#e9c349]"
                      : "bg-red-500/10 border-red-500/35 text-red-400"
                  }`}
                >
                  {expirySeconds > 0
                    ? `Expires in ${formatCountdown(expirySeconds)}`
                    : "OTP expired"}
                </span>
              </div>

              <div
                className="flex items-center justify-center gap-2 sm:gap-3"
                onPaste={handleOtpPaste}
              >
                {otpDigits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      otpInputRefs.current[index] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) =>
                      handleOtpDigitChange(index, e.target.value)
                    }
                    onKeyDown={(e) => handleOtpKeyDown(index, e)}
                    onFocus={(e) => e.target.select()}
                    autoComplete={index === 0 ? "one-time-code" : "off"}
                    aria-label={`Change password OTP digit ${index + 1}`}
                    disabled={verifyingOtp}
                    className="w-10 h-12 sm:w-12 sm:h-13 bg-[#181818] border border-[#e9c349]/25 focus:border-[#e9c349] focus:ring-1 focus:ring-[#e9c349] rounded-xl text-center text-lg sm:text-xl font-bold text-white outline-none transition disabled:opacity-50"
                  />
                ))}
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => handleSendPasswordOtp(true)}
                  disabled={requestingOtp || verifyingOtp || resendCooldown > 0}
                  className="text-xs font-semibold text-[#e9c349] hover:text-[#f5e6d3] hover:underline disabled:opacity-50 disabled:no-underline cursor-pointer disabled:cursor-not-allowed transition"
                >
                  {requestingOtp
                    ? "Sending..."
                    : resendCooldown > 0
                    ? `Resend OTP in ${resendCooldown}s`
                    : "Resend OTP"}
                </button>

                <button
                  type="submit"
                  disabled={verifyingOtp || requestingOtp || otp.length !== 6}
                  className="w-full sm:w-auto px-7 py-2.5 rounded-full bg-[#e9c349] hover:bg-[#f5d76e] text-black text-xs uppercase tracking-[2px] font-bold shadow-[0_0_20px_rgba(233,195,73,0.25)] transition cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
                >
                  {verifyingOtp ? "Verifying OTP..." : "Verify OTP"}
                </button>
              </div>
            </form>
          )}

          {pwdStep === "password" && (
            <form
              onSubmit={handleSaveNewPassword}
              className="bg-[#111111] border border-[#e9c349]/25 rounded-2xl p-5 sm:p-6 space-y-5"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="change-new-password"
                    className="block text-xs uppercase tracking-[2px] text-[#c9a66b] mb-2"
                  >
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      id="change-new-password"
                      type={showNewPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new password"
                      disabled={updatingPassword}
                      className="w-full px-4 py-3 pr-16 rounded-xl bg-[#181818] border border-[#e9c349]/25 text-white placeholder-gray-500 focus:outline-none focus:border-[#e9c349] transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      className="absolute right-3.5 top-3.5 text-xs font-semibold text-gray-400 hover:text-[#e9c349] cursor-pointer transition"
                    >
                      {showNewPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="change-confirm-password"
                    className="block text-xs uppercase tracking-[2px] text-[#c9a66b] mb-2"
                  >
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <input
                      id="change-confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm new password"
                      disabled={updatingPassword}
                      className="w-full px-4 py-3 pr-16 rounded-xl bg-[#181818] border border-[#e9c349]/25 text-white placeholder-gray-500 focus:outline-none focus:border-[#e9c349] transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      className="absolute right-3.5 top-3.5 text-xs font-semibold text-gray-400 hover:text-[#e9c349] cursor-pointer transition"
                    >
                      {showConfirmPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>
              </div>

              <p className="text-xs text-gray-400">
                Password must be between 8 and 128 characters and match in both
                fields.
              </p>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={updatingPassword}
                  className="inline-flex items-center justify-center gap-2 px-7 py-2.5 rounded-full bg-[#e9c349] hover:bg-[#f5d76e] text-black text-xs uppercase tracking-[2px] font-bold shadow-[0_0_20px_rgba(233,195,73,0.25)] transition cursor-pointer disabled:opacity-55"
                >
                  <FiCheck size={15} />
                  {updatingPassword ? "Updating Password..." : "Update Password"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProfileSection;
