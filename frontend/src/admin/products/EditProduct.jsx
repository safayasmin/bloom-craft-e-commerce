import { useEffect, useState } from "react";
import api from "../../services/authApi";
import toast from "react-hot-toast";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch } from "react-redux";
import { updateProduct } from "../../redux/productSlice";
import { getApiErrorMessage } from "../../utils/getApiErrorMessage";

const PRODUCT_CATEGORIES = ["realflower", "crochet", "wedding"];

const EditProduct = () => {
  const { id } = useParams();

  const navigate = useNavigate();
  const dispatch = useDispatch();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: "",
    category: "",
    price: "",
    stock: "",
    img: "",
  });

  useEffect(() => {
    let isMounted = true;
    const getProduct = async () => {
      try {
        setLoading(true);
        const res = await api.get(
          `/products/admin/${id}/`
        );
        if (isMounted && res.data) {
          setForm({
            title: res.data.title ?? "",
            category: res.data.category ?? "",
            price: res.data.price ?? "",
            stock: res.data.stock ?? "",
            img: res.data.img ?? "",
          });
        }
      } catch (error) {
        console.error("Error fetching product:", error);
        if (isMounted) {
          toast.error(
            getApiErrorMessage(
              error,
              "Failed to load product."
            )
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    getProduct();
    return () => {
      isMounted = false;
    };
  }, [id]);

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

    const stock =
      form.stock === "" ||
      form.stock === null ||
      form.stock === undefined
        ? null
        : Number(form.stock);

    if (
      stock !== null &&
      (!Number.isInteger(stock) || stock < 0)
    ) {
      toast.error("Stock must be a whole number of 0 or more");
      return;
    }

    try {
      setSaving(true);

      const res = await api.patch(
        `/products/admin/${id}/`,
        {
          title,
          category,
          price: form.price,
          stock,
          img,
        }
      );

      dispatch(updateProduct(res.data));

      toast.success("Product Updated");

      navigate("/admin/products");
    } catch (error) {
      console.error("Error updating product:", error);
      toast.error(
        getApiErrorMessage(
          error,
          "Failed to update product."
        )
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-r from-[#222222] via-[#2d2823] to-[#3a3128] p-8">

      <div className="max-w-3xl mx-auto bg-[#111] border border-[#d4af37]/20 rounded-2xl shadow-xl p-8">

        <h1 className="text-4xl font-bold text-[#d4af37] mb-8">
          Edit Product
        </h1>

        <form
          onSubmit={handleSubmit}
          className="space-y-6"
        >

          <input
            type="text"
            name="title"
            value={form.title}
            onChange={handleChange}
            placeholder="Product Name"
            className="w-full bg-[#1b1611] border border-[#d4af37]/30 text-white placeholder-gray-500 rounded-xl p-3 focus:outline-none focus:border-[#d4af37] transition"
          />

          <input
            type="text"
            name="category"
            value={form.category}
            onChange={handleChange}
            placeholder="realflower / crochet / wedding"
            className="w-full bg-[#1b1611] border border-[#d4af37]/30 text-white placeholder-gray-500 rounded-xl p-3 focus:outline-none focus:border-[#d4af37] transition"
          />

          <input
            type="number"
            name="price"
            value={form.price}
            onChange={handleChange}
            placeholder="Price"
            className="w-full bg-[#1b1611] border border-[#d4af37]/30 text-white placeholder-gray-500 rounded-xl p-3 focus:outline-none focus:border-[#d4af37] transition"
          />

          <input
            type="number"
            name="stock"
            value={form.stock}
            onChange={handleChange}
            placeholder="Stock"
           className="w-full bg-[#1b1611] border border-[#d4af37]/30 text-white placeholder-gray-500 rounded-xl p-3 focus:outline-none focus:border-[#d4af37] transition"
          />

          <input
            type="text"
            name="img"
            value={form.img}
            onChange={handleChange}
            placeholder="Image URL"
            className="w-full bg-[#1b1611] border border-[#d4af37]/30 text-white placeholder-gray-500 rounded-xl p-3 focus:outline-none focus:border-[#d4af37] transition"
          />

        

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
              disabled={loading || saving}
              className={`bg-[#d4af37] hover:bg-[#c19a2b] text-black font-semibold px-6 py-3 rounded-xl transition ${
                loading || saving
                  ? "opacity-60 cursor-not-allowed"
                  : ""
              }`}
            >
              {saving ? "Updating..." : "Update Product"}
            </button>

          </div>

        </form>

      </div>

    </div>
  );
};

export default EditProduct;