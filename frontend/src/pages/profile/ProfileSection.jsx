import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { FiCamera, FiCheck, FiEdit2, FiMail, FiPhone, FiUser, FiX } from "../../component/Icons";
import api from "../../services/authApi";

const ProfileSection = ({ profile, onUpdateProfile }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState(profile);
  const [errors, setErrors] = useState({});
  const fileInputRef = useRef(null);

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
    </div>
  );
};

export default ProfileSection;
