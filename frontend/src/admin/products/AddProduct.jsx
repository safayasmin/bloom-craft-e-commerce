import React, { useState } from "react";
import api from "../../services/authApi";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { addProduct } from "../../redux/productSlice";
import toast from "react-hot-toast";
import { getApiErrorMessage } from "../../utils/getApiErrorMessage";

const PRODUCT_CATEGORIES = ["realflower", "crochet", "wedding"];

const AddProduct = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: "",
    category: "",
    price: "",
    // stock: "",
    img: "",
    
  });

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };


const handleSubmit = async (e) => {
  e.preventDefault();

  const title = form.title.trim();
  const category = form.category.trim();
  const img = form.img.trim();

  if (
    !title ||
    !category ||
    !form.price ||
    // !form.stock ||
    !img 
    
  ) {
    toast.error("Please fill all fields");
    return;
  }

  if (!PRODUCT_CATEGORIES.includes(category)) {
    toast.error(
      "Category must be realflower, crochet, or wedding"
    );
    return;
  }

  if (Number(form.price) <= 0) {
    toast.error("Price must be greater than zero");
    return;
  }

  try {
    setSaving(true);

    const res = await api.post(
      "/products/admin/",
      {
        title,
        category,
        price: form.price,
        img,
      }
    );

    dispatch(addProduct(res.data));

    toast.success("Product Added Successfully");

    navigate("/admin/products");
  } catch (error) {
    console.error("Error adding product:", error);
    toast.error(
      getApiErrorMessage(
        error,
        "Failed to add product."
      )
    );
  } finally {
    setSaving(false);
  }
};



  return (
    <div className="min-h-screen bg-gradient-to-r from-[#222222] via-[#2d2823] to-[#3a3128] p-8">

      <div className="max-w-3xl mx-auto bg-[#111] border border-[#d4af37]/20 rounded-2xl shadow-xl p-8">

        <h1 className="text-3xl font-bold text-yellow-600 mb-8">
          Add New Product
        </h1>

        <form onSubmit={handleSubmit} className="space-y-6">

          {/* Product Name */}

          <div>

            <label className="block mb-2 font-semibold text-[#d4af37]">
              Product Name
            </label>

            <input
              type="text"
              name="title"
              value={form.title}
              onChange={handleChange}
              className="w-full bg-[#1b1611] border border-[#d4af37]/30 text-white placeholder-gray-500 rounded-xl p-3 focus:outline-none focus:border-[#d4af37] transition"
              placeholder="Enter Product Name"
            />

          </div>

          {/* Category */}

          <div>

            <label className="block mb-2 font-semibold text-[#d4af37]">
              Category
            </label>

            <input
              type="text"
              name="category"
              value={form.category}
              onChange={handleChange}
              className="w-full bg-[#1b1611] border border-[#d4af37]/30 text-white placeholder-gray-500 rounded-xl p-3 focus:outline-none focus:border-[#d4af37] transition"
              placeholder="realflower / crochet / wedding"
            />

          </div>

          {/* Price */}

          <div>

            <label className="block mb-2 font-semibold text-[#d4af37]">
              Price
            </label>

            <input
              type="number"
              name="price"
              value={form.price}
              onChange={handleChange}
              className="w-full bg-[#1b1611] border border-[#d4af37]/30 text-white placeholder-gray-500 rounded-xl p-3 focus:outline-none focus:border-[#d4af37] transition"
              placeholder="Enter Price"
            />

          </div>

          {/* Stock */}

          {/* <div>

            <label className="block mb-2 font-semibold text-[#d4af37]">
              Stock
            </label>

            <input
              type="number"
              name="stock"
              value={form.stock}
              onChange={handleChange}
              className="w-full bg-[#1b1611] border border-[#d4af37]/30 text-white placeholder-gray-500 rounded-xl p-3 focus:outline-none focus:border-[#d4af37] transition"
              placeholder="Available Stock"
            />

          </div> */}

          {/* Image */}

          <div>

            <label className="block mb-2 font-semibold text-[#d4af37]">
              Image URL
            </label>

            <input
              type="text"
              name="img"
              value={form.img}
              onChange={handleChange}
              className="w-full bg-[#1b1611] border border-[#d4af37]/30 text-white placeholder-gray-500 rounded-xl p-3 focus:outline-none focus:border-[#d4af37] transition"
              placeholder="Paste Image URL"
            />

          </div>

 

          <div className="flex justify-end gap-4">

            <button
              type="button"
              onClick={() => navigate("/admin/products")}
              className="bg-[#1b1611] border border-[#d4af37]/30 text-[#d4af37] px-6 py-3 rounded-xl hover:bg-[#2a2218] transition"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className={`bg-[#d4af37] hover:bg-[#c19a2b] text-black font-semibold px-6 py-3 rounded-xl transition ${
                saving ? "opacity-60 cursor-not-allowed" : ""
              }`}
            >
              {saving ? "Adding..." : "Add Product"}
            </button>

          </div>

        </form>

      </div>

    </div>
  );
};

export default AddProduct;