// import React from "react";
// import CategoryFilter from "./CategoryFilter";
// import PriceFilter from "./PriceFilter";

// const FilterSidebar = ({
//   category,
//   setCategory,
//   price,
//   setPrice,
// }) => {
//   return (
//     <aside className="w-full lg:sticky lg:top-24 h-fit">

//       <div className="bg-[#181818] border border-[#d4af37]/20 rounded-2xl p-5 shadow-lg">

//         <h2
//           className="text-2xl text-white mb-6"
//           style={{
//             fontFamily: "Playfair Display, serif",
//           }}
//         >
//           Filters
//         </h2>

//         <CategoryFilter
//           category={category}
//           setCategory={setCategory}
//         />

//         <PriceFilter
//           price={price}
//           setPrice={setPrice}
//         />

//         {/* Clear Filters */}
//         <button
//           onClick={() => {
//             setCategory("all");
//             setPrice("all");
//           }}
//           className="w-full mt-6 bg-[#d4af37] text-black py-3 rounded-xl font-semibold hover:bg-yellow-500 transition-all duration-300"
//         >
//           Clear Filters
//         </button>

//       </div>

//     </aside>
//   );
// };

// export default FilterSidebar;





import React, { useEffect, useRef } from "react";
import CategoryFilter from "./CategoryFilter";
import PriceFilter from "./PriceFilter";

const FilterSidebar = ({
  category,
  setCategory,
  price,
  setPrice,
}) => {
  const previousFilters = useRef({
    category,
    price,
  });

  useEffect(() => {
    const categoryChanged =
      previousFilters.current.category !== category;

    const priceChanged =
      previousFilters.current.price !== price;

    if (categoryChanged || priceChanged) {
      window.scrollTo({
        top: 0,
        left: 0,
        behavior: "smooth",
      });
    }

    previousFilters.current = {
      category,
      price,
    };
  }, [category, price]);

  const handleClearFilters = () => {
    setCategory("all");
    setPrice("all");
  };

  return (
    <aside className="w-full lg:sticky lg:top-24 h-fit self-start">

      <div className="bg-[#181818] border border-[#d4af37]/20 rounded-2xl p-5 shadow-lg">

        <h2
          className="text-2xl text-white mb-6"
          style={{
            fontFamily: "Playfair Display, serif",
          }}
        >
          Filters
        </h2>

        <CategoryFilter
          category={category}
          setCategory={setCategory}
        />

        <PriceFilter
          price={price}
          setPrice={setPrice}
        />

        {/* Clear Filters */}
        <button
          onClick={handleClearFilters}
          className="w-full mt-6 bg-[#d4af37] text-black py-3 rounded-xl font-semibold hover:bg-yellow-500 transition-all duration-300"
        >
          Clear Filters
        </button>

      </div>

    </aside>
  );
};

export default FilterSidebar;
