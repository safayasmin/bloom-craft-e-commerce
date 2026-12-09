import { useState } from "react";
import toast from "react-hot-toast";
import { FiCheck, FiEdit2, FiMapPin, FiPlus, FiTrash2, FiX } from "../../component/Icons";
import { addAddress, updateAddress ,deleteAddress} from "../../services/addressApi";

const EMPTY_FORM = {
  fullName: "",
  phone: "",
  houseName: "",
  street: "",
  city: "",
  state: "",
  pinCode: "",
  country: "India",
  isDefault: false,
};

const AddressSection = ({ addresses, onUpdateAddresses }) => {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});

  const openAddForm = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      isDefault: addresses.length === 0,
    });
    setErrors({});
    setShowForm(true);
  };

  const openEditForm = (addr) => {
    setEditingId(addr.id);
    setForm({ ...addr });
    setErrors({});
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setErrors({});
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.fullName.trim()) nextErrors.fullName = "Full name is required";
    if (!form.phone.trim() || form.phone.replace(/\D/g, "").length < 7)
      nextErrors.phone = "Valid phone number is required";
    if (!form.houseName.trim())
      nextErrors.houseName = "House name / building is required";
    if (!form.street.trim())
      nextErrors.street = "Street / locality is required";
    if (!form.city.trim()) nextErrors.city = "City is required";
    if (!form.state.trim()) nextErrors.state = "State is required";
    if (!form.pinCode.trim()) nextErrors.pinCode = "PIN code is required";
    if (!form.country.trim()) nextErrors.country = "Country is required";

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };


// ----------------backend cnct for addrss

const handleSave = async (e) => {
  e.preventDefault();
  if (!validate()) return;

  const cleanAddress = {
    ...form,
    fullName: form.fullName.trim(),
    phone: form.phone.trim(),
    houseName: form.houseName.trim(),
    street: form.street.trim(),
    city: form.city.trim(),
    state: form.state.trim(),
    pinCode: form.pinCode.trim(),
    country: form.country.trim(),
  };

  const payload = {
    full_name: cleanAddress.fullName,
    phone: cleanAddress.phone,
    house_name: cleanAddress.houseName,
    street: cleanAddress.street,
    city: cleanAddress.city,
    state: cleanAddress.state,
    pincode: cleanAddress.pinCode,
    country: cleanAddress.country,
    is_default: addresses.length === 0
      ? true
      : cleanAddress.isDefault,
  };

  try {
    if (editingId) {
      const response = await updateAddress(editingId, payload);

      const updatedAddress = {
        id: response.id,
        fullName: response.full_name,
        phone: response.phone,
        houseName: response.house_name,
        street: response.street,
        city: response.city,
        state: response.state,
        pinCode: response.pincode,
        country: response.country,
        isDefault: response.is_default,
      };

      onUpdateAddresses((prev) =>
        prev.map((item) =>
          item.id === editingId
            ? updatedAddress
            : {
                ...item,
                isDefault: updatedAddress.isDefault
                  ? false
                  : item.isDefault,
              }
        )
      );

      toast.success("Address updated");
    } else {
      const response = await addAddress(payload);

      const newAddress = {
        id: response.id,
        fullName: response.full_name,
        phone: response.phone,
        houseName: response.house_name,
        street: response.street,
        city: response.city,
        state: response.state,
        pinCode: response.pincode,
        country: response.country,
        isDefault: response.is_default,
      };

      onUpdateAddresses((prev) => [
        ...prev.map((item) => ({
          ...item,
          isDefault: newAddress.isDefault ? false : item.isDefault,
        })),
        newAddress,
      ]);

      toast.success("New delivery address added");
    }

    closeForm();
  } catch (error) {
    console.error("Address save failed:", error.response?.data || error);
    toast.error("Failed to save address. Please try again.");
  }
};




const handleDelete = async (id) => {
  try {
    // Backend-il ninn delete cheyyuka
    await deleteAddress(id);

    const target = addresses.find((a) => a.id === id);
    const remaining = addresses.filter((a) => a.id !== id);

    if (target?.isDefault && remaining.length > 0) {
      remaining[0] = { ...remaining[0], isDefault: true };
    }

    onUpdateAddresses(remaining);
    toast.success("Address removed");
  } catch (error) {
    console.error("Address delete failed:", error.response?.data || error);
    toast.error("Failed to delete address");
  }
};



 const handleSetDefault = async (id) => {
  try {
    // Backend-il default address update cheyyuka
    await updateAddress(id, { is_default: true });

    const updated = addresses.map((a) => ({
      ...a,
      isDefault: a.id === id,
    }));

    onUpdateAddresses(updated);
    toast.success("Default delivery address updated");
  } catch (error) {
    console.error("Default address update failed:", error.response?.data || error);
    toast.error("Failed to update default address");
  }
};



const fieldConfigs = [
  {
    name: "fullName",
    label: "Full Name",
    placeholder: "Enter your full name",
  },
  {
    name: "phone",
    label: "Phone Number",
    placeholder: "Enter 10-digit phone number",
  },
  {
    name: "houseName",
    label: "House Name / Building",
    placeholder: "Enter house or building name",
  },
  {
    name: "street",
    label: "Street / Locality",
    placeholder: "Enter street or locality",
  },
  {
    name: "city",
    label: "City",
    placeholder: "Enter your city",
  },
  {
    name: "state",
    label: "State",
    placeholder: "Enter your state",
  },
  {
    name: "pinCode",
    label: "PIN Code",
    placeholder: "Enter 6-digit PIN code",
  },
  {
    name: "country",
    label: "Country",
    placeholder: "Enter your country",
  },
];

  // Sort default address to the top for clarity
  const sortedAddresses = [...addresses].sort(
    (a, b) => Number(b.isDefault) - Number(a.isDefault)
  );

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-[#e9c349]/15">
        <div>
          <p className="text-xs uppercase tracking-[3px] text-[#e9c349] mb-1">
            Delivery Locations
          </p>
          <h2
            className="text-2xl sm:text-3xl text-white font-semibold"
            style={{ fontFamily: "Playfair Display, serif" }}
          >
            Saved Addresses
          </h2>
        </div>

        {!showForm && (
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#e9c349] text-black hover:bg-[#f5d76e] transition duration-300 text-xs uppercase tracking-[2px] font-bold shadow-[0_0_20px_rgba(233,195,73,0.2)] cursor-pointer self-start sm:self-auto"
          >
            <FiPlus size={16} />
            Add New Address
          </button>
        )}
      </div>

      {/* Add / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleSave}
          className="bg-[#181818]/90 border border-[#e9c349]/30 rounded-2xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <h3
              className="text-xl text-white font-semibold"
              style={{ fontFamily: "Playfair Display, serif" }}
            >
              {editingId ? "Edit Delivery Address" : "Add New Delivery Address"}
            </h3>
            <button
              type="button"
              aria-label="Close address form"
              onClick={closeForm}
              className="p-2 text-gray-400 hover:text-white transition cursor-pointer"
            >
              <FiX size={18} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {fieldConfigs.map((field) => (
              <div key={field.name}>
                <label
                  htmlFor={`addr-${field.name}`}
                  className="block text-xs uppercase tracking-[2px] text-[#c9a66b] mb-2"
                >
                  {field.label}
                </label>
                <input
                  id={`addr-${field.name}`}
                  type="text"
                  value={form[field.name]}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      [field.name]: e.target.value,
                    }))
                  }
                  placeholder={field.placeholder}
                  className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-[#e9c349]/25 text-white placeholder-gray-500 focus:outline-none focus:border-[#e9c349] transition"
                />
                {errors[field.name] && (
                  <p className="text-xs text-red-400 mt-1">
                    {errors[field.name]}
                  </p>
                )}
              </div>
            ))}
          </div>

          <label className="flex items-center gap-3 cursor-pointer select-none pt-1">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, isDefault: e.target.checked }))
              }
              className="w-4 h-4 accent-[#e9c349] rounded cursor-pointer"
            />
            <span className="text-sm text-[#f5e6d3]">
              Set as default delivery address
            </span>
          </label>

          <div className="flex flex-col sm:flex-row justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={closeForm}
              className="px-6 py-2.5 rounded-full border border-white/15 text-gray-300 hover:border-white/40 hover:text-white transition text-xs uppercase tracking-[2px] font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-7 py-2.5 rounded-full bg-[#e9c349] text-black hover:bg-[#f5d76e] transition text-xs uppercase tracking-[2px] font-bold cursor-pointer"
            >
              {editingId ? "Update Address" : "Save Address"}
            </button>
          </div>
        </form>
      )}

      {/* Address Cards or Empty State */}
      {sortedAddresses.length === 0 ? (
        <div className="bg-[#181818]/70 border border-dashed border-[#e9c349]/30 rounded-2xl p-12 text-center">
          <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-[#e9c349]/10 border border-[#e9c349]/30 flex items-center justify-center text-[#e9c349]">
            <FiMapPin size={26} />
          </div>
          <h3
            className="text-xl text-white mb-2"
            style={{ fontFamily: "Playfair Display, serif" }}
          >
            No Saved Addresses Yet
          </h3>
          <p className="text-sm text-gray-400 max-w-md mx-auto mb-6">
            Add your home or studio delivery address for faster luxury bouquet
            deliveries.
          </p>
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#e9c349] text-black text-xs uppercase tracking-[2px] font-bold hover:bg-[#f5d76e] transition cursor-pointer"
          >
            <FiPlus size={15} />
            Add New Address
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {sortedAddresses.map((addr) => (
            <div
              key={addr.id}
              className={`relative rounded-2xl p-6 transition duration-300 flex flex-col justify-between ${
                addr.isDefault
                  ? "bg-gradient-to-br from-[#1f1b12] via-[#181818] to-[#151515] border-2 border-[#e9c349] shadow-[0_0_30px_rgba(233,195,73,0.12)]"
                  : "bg-[#181818]/80 border border-[#e9c349]/15 hover:border-[#e9c349]/40"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`p-2 rounded-full shrink-0 ${
                        addr.isDefault
                          ? "bg-[#e9c349] text-black"
                          : "bg-white/5 text-[#e9c349]"
                      }`}
                    >
                      <FiMapPin size={16} />
                    </span>
                    <h3 className="text-white font-semibold text-base truncate">
                      {addr.fullName}
                    </h3>
                  </div>

                  {addr.isDefault && (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#e9c349] text-black text-[11px] font-bold uppercase tracking-wider shrink-0">
                      <FiCheck size={12} />
                      Default
                    </span>
                  )}
                </div>

                <div className="text-sm text-gray-300 space-y-1 leading-relaxed pl-1">
                  <p className="text-[#f5e6d3] font-medium">{addr.houseName}</p>
                  <p>{addr.street}</p>
                  <p>
                    {addr.city}, {addr.state} — {addr.pinCode}
                  </p>
                  <p className="text-gray-400">{addr.country}</p>
                  <p className="pt-1.5 text-xs text-[#c9a66b]">
                    Phone: <span className="text-white">{addr.phone}</span>
                  </p>
                </div>
              </div>

              {/* Action Footer */}
              <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditForm(addr)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#e9c349]/30 text-[#f5e6d3] hover:border-[#e9c349] hover:text-[#e9c349] text-xs font-medium transition cursor-pointer"
                  >
                    <FiEdit2 size={13} />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(addr.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-red-500/30 text-red-400 hover:bg-red-500/10 text-xs font-medium transition cursor-pointer"
                  >
                    <FiTrash2 size={13} />
                    Delete
                  </button>
                </div>

                {!addr.isDefault && (
                  <button
                    type="button"
                    onClick={() => handleSetDefault(addr.id)}
                    className="text-xs uppercase tracking-[1.5px] text-[#e9c349] hover:text-[#f5e6d3] font-semibold transition cursor-pointer"
                  >
                    Set as Default
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AddressSection;
