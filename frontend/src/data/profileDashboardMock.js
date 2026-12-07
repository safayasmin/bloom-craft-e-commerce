/**
 * Temporary mock data for the Customer Profile Dashboard UI.
 * Clearly separated from backend/JSON Server state so Django API endpoints
 * can be plugged in cleanly later without rewriting UI components.
 */

export const MOCK_PROFILE = {
  username: "Safa Yasmin",
  email: "safayasmin@bloomcraft.com",
  phone: "+91 98765 43210",
  avatar: "/images/Boutique.webp",
};

export const MOCK_ADDRESSES = [
  {
    id: "addr-1",
    fullName: "Safa Yasmin",
    phone: "+91 98765 43210",
    houseName: "Rosewood Villa, Flat 4B",
    street: "14 Blossom Avenue, Indiranagar",
    city: "Bengaluru",
    state: "Karnataka",
    pinCode: "560038",
    country: "India",
    isDefault: true,
  },
  {
    id: "addr-2",
    fullName: "Safa Yasmin",
    phone: "+91 91234 56789",
    houseName: "Petals Studio, 2nd Floor",
    street: "88 MG Road, Camp Area",
    city: "Kochi",
    state: "Kerala",
    pinCode: "682016",
    country: "India",
    isDefault: false,
  },
];

export const MOCK_WISHLIST = [
  {
    id: "wish-1",
    productId: "1",
    title: "White Anemones Bouquet",
    price: 1499,
    img: "/images/rflower1.webp",
    category: "Real Flowers",
    description:
      "Handpicked snow-white anemones arranged with subtle eucalyptus foliage, wrapped in BloomCraft's signature satin ribbon.",
  },
  {
    id: "wish-2",
    productId: "9",
    title: "Artisan Crochet Sunflower",
    price: 1299,
    img: "/images/cflower3.webp",
    category: "Crochet",
    description:
      "Forever-lasting hand-knitted sunflower bouquet crafted from soft combed cotton yarn for timeless gifting.",
  },
  {
    id: "wish-3",
    productId: "3",
    title: "Velvet Pink Roses",
    price: 3099,
    img: "/images/rflower3.webp",
    category: "Real Flowers",
    description:
      "A lush arrangement of long-stemmed pink roses selected at peak bloom for romantic celebrations.",
  },
  {
    id: "wish-4",
    productId: "18",
    title: "Bridal Ivory Cascade",
    price: 4499,
    img: "/images/wflower2.webp",
    category: "Wedding",
    description:
      "Bespoke bridal bouquet composed of ivory garden roses and delicate pearl-toned blooms.",
  },
];

export const MOCK_ORDERS = [
  {
    id: "BC-2026-1048",
    orderDate: "2026-12-05",
    totalAmount: 3099,
    paymentStatus: "Paid",
    paymentMethod: "Razorpay (UPI)",
    orderStatus: "Delivered",
    items: [
      {
        id: "3",
        title: "Velvet Pink Roses",
        price: 3099,
        quantity: 1,
        img: "/images/rflower3.webp",
        category: "Real Flowers",
      },
    ],
    shippingAddress: {
      fullName: "Safa Yasmin",
      phone: "+91 98765 43210",
      houseName: "Rosewood Villa, Flat 4B",
      street: "14 Blossom Avenue, Indiranagar",
      city: "Bengaluru",
      state: "Karnataka",
      pinCode: "560038",
      country: "India",
    },
  },
  {
    id: "BC-2026-1045",
    orderDate: "2026-12-03",
    totalAmount: 2798,
    paymentStatus: "Paid",
    paymentMethod: "Credit Card",
    orderStatus: "Shipped",
    items: [
      {
        id: "1",
        title: "White Anemones Bouquet",
        price: 1499,
        quantity: 1,
        img: "/images/rflower1.webp",
        category: "Real Flowers",
      },
      {
        id: "9",
        title: "Artisan Crochet Sunflower",
        price: 1299,
        quantity: 1,
        img: "/images/cflower3.webp",
        category: "Crochet",
      },
    ],
    shippingAddress: {
      fullName: "Safa Yasmin",
      phone: "+91 98765 43210",
      houseName: "Rosewood Villa, Flat 4B",
      street: "14 Blossom Avenue, Indiranagar",
      city: "Bengaluru",
      state: "Karnataka",
      pinCode: "560038",
      country: "India",
    },
  },
  {
    id: "BC-2026-1039",
    orderDate: "2026-12-01",
    totalAmount: 4499,
    paymentStatus: "Paid",
    paymentMethod: "Net Banking",
    orderStatus: "Processing",
    items: [
      {
        id: "18",
        title: "Bridal Ivory Cascade",
        price: 4499,
        quantity: 1,
        img: "/images/wflower2.webp",
        category: "Wedding",
      },
    ],
    shippingAddress: {
      fullName: "Safa Yasmin",
      phone: "+91 91234 56789",
      houseName: "Petals Studio, 2nd Floor",
      street: "88 MG Road, Camp Area",
      city: "Kochi",
      state: "Kerala",
      pinCode: "682016",
      country: "India",
    },
  },
  {
    id: "BC-2026-1034",
    orderDate: "2026-11-28",
    totalAmount: 1799,
    paymentStatus: "Pending",
    paymentMethod: "Cash on Delivery",
    orderStatus: "Pending",
    items: [
      {
        id: "2",
        title: "Golden Wildflowers",
        price: 1799,
        quantity: 1,
        img: "/images/rflower2.webp",
        category: "Real Flowers",
      },
    ],
    shippingAddress: {
      fullName: "Safa Yasmin",
      phone: "+91 98765 43210",
      houseName: "Rosewood Villa, Flat 4B",
      street: "14 Blossom Avenue, Indiranagar",
      city: "Bengaluru",
      state: "Karnataka",
      pinCode: "560038",
      country: "India",
    },
  },
  {
    id: "BC-2026-1021",
    orderDate: "2026-11-18",
    totalAmount: 1599,
    paymentStatus: "Refunded",
    paymentMethod: "Razorpay (Card)",
    orderStatus: "Cancelled",
    items: [
      {
        id: "5",
        title: "Blue Hydrangeas Bouquet",
        price: 1599,
        quantity: 1,
        img: "/images/rflower5.webp",
        category: "Real Flowers",
      },
    ],
    shippingAddress: {
      fullName: "Safa Yasmin",
      phone: "+91 98765 43210",
      houseName: "Rosewood Villa, Flat 4B",
      street: "14 Blossom Avenue, Indiranagar",
      city: "Bengaluru",
      state: "Karnataka",
      pinCode: "560038",
      country: "India",
    },
  },
];
