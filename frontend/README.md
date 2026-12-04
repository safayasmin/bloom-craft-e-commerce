# 🌸 BloomCraft — Luxury Artisanal Flower Boutique

![BloomCraft Banner](/my-project/public/images/cflowerhero.webp)

**BloomCraft** is a modern, high-performance e-commerce web application for a boutique flower shop, offering fresh farm-picked roses, handmade crochet flower bouquets, and bespoke wedding floral arrangements.

Built with **React 19**, **Vite**, **Tailwind CSS**, **Redux Toolkit**, and **JSON Server**, BloomCraft is designed for seamless user experience, fast load times, and complete responsiveness across mobile, tablet, and desktop devices.

---

## 🌟 Key Features

### 🛍️ Customer Experience & Shopping
* **Interactive 3D Cylinder Carousel**: Smooth, responsive 3D rotating showcase featuring handcrafted bouquets with adaptive perspective scaling.
* **Product Discovery & Exploration**: Instant multi-criteria filtering by category (Real Flowers, Crochet, Weddings) and price tiers with live search.
* **Shopping Cart & Wishlist**: Real-time state synchronized with Redux Toolkit and REST API backend.
* **Streamlined Checkout & Payment**: Integrated Razorpay checkout gateway simulation and instant order confirmation tracking.
* **User Authentication**: Secure role-based login and registration system with protected routes for user carts, wishlists, and order histories.

### 🛠️ Comprehensive Admin Panel
* **Live Analytics Dashboard**: Visual revenue charts (powered by Recharts), quick KPI summary cards, and latest order logs.
* **Product Inventory Management**: Complete CRUD functionality to add, edit, preview, and delete products.
* **Order Tracking & Fulfillment**: Manage status flow (`Pending` ➔ `Shipped` ➔ `Delivered` ➔ `Cancelled`) with customer detail views.
* **User Control**: User monitoring with active/blocked status toggles and account protections.

---

## ⚡ Performance & Core Web Vitals Optimization

The project has undergone deep performance optimization and clean code refactoring:

| Optimization | Description | Result |
| :--- | :--- | :--- |
| **Asset Compression** | Converted 31 high-resolution images to modern `.webp` format. | **94.9% file size reduction** (from 30.92 MB to 1.58 MB). |
| **Code Splitting** | Dynamic route-level splitting with `React.lazy()` and `<Suspense>` with a custom branded loader. | Minified JS bundle reduced from **869 kB** to **317 kB** base bundle + on-demand micro-chunks. |
| **Image Loading** | Prioritized initial hero elements with `fetchpriority="high"`, explicit dimensions to prevent CLS, and `loading="lazy"` across grids. | Drastically reduced LCP and zero Cumulative Layout Shift. |
| **Clean React Architecture** | Replaced external icons with zero-dependency inline SVGs; resolved ESLint Rules of Hooks and hoisting issues. | **0 lint errors, 0 warnings**. |
| **SEO & Crawling** | Comprehensive Open Graph and Twitter Card metadata, semantic tags, `robots.txt`, and XML sitemap. | 100% SEO audit compliance. |

---

## 💻 Tech Stack

* **Frontend**: React 19, Vite, Tailwind CSS v4, Framer Motion
* **State Management**: Redux Toolkit (`@reduxjs/toolkit`), React Redux
* **Routing**: React Router DOM v7
* **Data Visualization**: Recharts
* **Notifications**: React Hot Toast
* **HTTP Client**: Axios
* **Mock Backend**: JSON Server (REST API)

---

## 📁 Project Structure

```text
E-COMMERCE/
└── my-project/
    ├── public/
    │   ├── images/          # Optimized WebP product & hero images
    │   ├── robots.txt       # Search engine crawler policies
    │   └── sitemap.xml      # XML sitemap for store routes
    ├── src/
    │   ├── about/           # About BloomCraft story & heritage
    │   ├── admin/           # Admin layout, dashboard, products, users & orders
    │   ├── Authentication/  # Login and registration forms
    │   ├── category/        # Category listings and collection pages
    │   ├── component/       # Navbar, Footer, Hero 3D carousel, UI components
    │   ├── contexts/        # AuthContext with persistent user session
    │   ├── explore/         # Product grid, search, and dynamic filter sidebars
    │   ├── pages/           # Cart, Checkout, Wishlist, Orders, Razorpay
    │   ├── redux/           # Slices for cart, wishlist, orders, products, users
    │   ├── routes/          # ProtectedRoute and AdminProtectedRoute
    │   ├── App.jsx          # Route splitting, lazy loading, and suspense
    │   └── main.jsx         # App bootstrap with Redux & Auth providers
    ├── db.json              # Mock database for JSON Server
    ├── package.json
    └── vite.config.js
```

---

## 🚀 Getting Started

### 1. Prerequisites
* **Node.js** (v18.x or later recommended)
* **npm** or **pnpm**

### 2. Installation
Clone the repository and install the dependencies:

```bash
git clone https://github.com/safayasmin/bloom-craft-e-commerce.git
cd bloom-craft-e-commerce/my-project
npm install
```

### 3. Start Mock Backend (JSON Server)
In a separate terminal window, launch the JSON Server:

```bash
npx json-server --watch db.json --port 5000
```

### 4. Start Development Server
Run the Vite development server:

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## 🧪 Build & Linting

Verify lint rules:
```bash
npm run lint
```

Create production build:
```bash
npm run build
```

Preview production build:
```bash
npm run preview
```

---

## 👩‍💻 Author
**Safa Yasmin**
* GitHub: [@safayasmin](https://github.com/safayasmin)
