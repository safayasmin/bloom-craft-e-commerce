
const StatCard = ({ title, value = 0, color, isCurrency = false }) => {
  const formattedValue = isCurrency
    ? `₹${Number(value).toLocaleString("en-IN")}`
    : Number(value).toLocaleString("en-IN");

  return (
    <div className="bg-[#1F1F1F] rounded-xl p-6 shadow-lg border border-[#2e2e2e]">
      <h3 className="text-gray-400 text-lg">{title}</h3>

      <h2
        className="text-4xl font-bold mt-4"
        style={{ color }}
      >
        {formattedValue}
      </h2>
    </div>
  );
};

export default StatCard;
