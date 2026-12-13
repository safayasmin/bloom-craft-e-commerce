import React from "react";
import { useAuth } from "../../contexts/AuthContext";

const Header = () => {
  const { user, loading } = useAuth();

  const username = !loading && user?.username ? user.username : "";
  const email = !loading && user?.email ? user.email : "";
  const initial = username ? username.charAt(0).toUpperCase() : "";

  return (
    <header className="h-20 bg-black border-b border-gray-700 flex items-center justify-between px-8">

      {/* Left Side */}
      <div>
        <h2 className="text-3xl font-bold text-yellow-400">
          Dashboard
        </h2>
      </div>

      {/* Right Side */}
      <div className="flex items-center gap-4">

        <div className="text-right">
          <h3 className="text-white font-semibold">
            {username}
          </h3>
          <p className="text-gray-400 text-sm">
            {email}
          </p>
        </div>

        <div className="w-12 h-12 rounded-full bg-yellow-500 flex items-center justify-center text-black font-bold text-lg">
          {initial}
        </div>

      </div>

    </header>
  );
};

export default Header;