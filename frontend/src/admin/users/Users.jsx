
import { useEffect, useState, useCallback } from "react";
import api from "../../services/authApi";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { setUsers, updateUser } from "../../redux/userSlice";
import toast from "react-hot-toast";
import { getApiErrorMessage } from "../../utils/getApiErrorMessage";

const EMPTY_STATS = {
  total_users: 0,
  admins: 0,
  customers: 0,
  active: 0,
};

const Users = () => {
  const dispatch = useDispatch();
  const users = useSelector((state) => state.users.users);

  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [stats, setStats] = useState(EMPTY_STATS);
  const usersPerPage = 3;

  //Fetch Users
  const getUsers = useCallback(async () => {
    try {
      const res = await api.get("/admin/users/");
      dispatch(setUsers(res.data.users));
      setStats(res.data.stats || EMPTY_STATS);
    } catch (error) {
      console.error("Error fetching users:", error);
      toast.error(
        getApiErrorMessage(
          error,
          "Failed to load users."
        )
      );
    }
  }, [dispatch]);

  useEffect(() => {
    getUsers();
  }, [getUsers]);


  //Block / Unblock
  const handleStatus = async (user) => {
    const nextIsActive = user.status !== "active";

    try {
      const res = await api.patch(
        `/admin/users/${user.id}/status/`,
        { is_active: nextIsActive }
      );

      dispatch(updateUser(res.data.user));
      setStats(res.data.stats || EMPTY_STATS);

      toast.success(
        nextIsActive
          ? "User unblocked successfully."
          : "User blocked successfully."
      );
    } catch (error) {
      console.error("Error updating user status:", error);
      toast.error(
        getApiErrorMessage(
          error,
          "Failed to update user status."
        )
      );
    }
  }; 

   
 const filteredUsers = users.filter((item) => {
  const term = search.trim().toLowerCase();

  if (!term) return true;

  return [item.fullName, item.username, item.email].some(
    (value) =>
      (value || "").toLowerCase().includes(term)
  );
});

  

  const lastIndex = currentPage * usersPerPage;

  const firstIndex = lastIndex - usersPerPage;

  const currentUsers = filteredUsers.slice(firstIndex, lastIndex);

  const totalPages = Math.ceil(
    filteredUsers.length / usersPerPage
  );

 

  const totalUsers = stats.total_users;

  const admins = stats.admins;

  const customers = stats.customers;

  const activeUsers = stats.active;

  return (
    <div className="min-h-screen bg-gradient-to-r from-[#222222] via-[#2d2823] to-[#3a3128] p-8">

      {/* Heading */}

      <h1 className="text-4xl font-bold text-[#d4af37]">
        Users
      </h1>

      <p className="text-gray-400 mt-2">
        Manage all registered users
      </p>

      {/* Cards */}

      <div className="grid grid-cols-4 gap-6 mt-8">

        <div className="bg-[#111] border border-[#d4af37]/20 rounded-2xl p-6">

          <p className="text-gray-400">
            Total Users
          </p>

          <h2 className="text-3xl text-[#d4af37] font-bold mt-2">
            {totalUsers}
          </h2>

        </div>

        <div className="bg-[#111] border border-[#d4af37]/20 rounded-2xl p-6">

          <p className="text-gray-400">
            Admins
          </p>

          <h2 className="text-3xl text-[#d4af37] font-bold mt-2">
            {admins}
          </h2>

        </div>

        <div className="bg-[#111] border border-[#d4af37]/20 rounded-2xl p-6">

          <p className="text-gray-400">
            Customers
          </p>

          <h2 className="text-3xl text-[#d4af37] font-bold mt-2">
            {customers}
          </h2>

        </div>

        <div className="bg-[#111] border border-[#d4af37]/20 rounded-2xl p-6">

          <p className="text-gray-400">
            Active
          </p>

          <h2 className="text-3xl text-green-500 font-bold mt-2">
            {activeUsers}
          </h2>

        </div>

      </div>

      {/* Search */}

      <input
        type="text"
        placeholder="Search Users..."
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setCurrentPage(1);
        }}
        className="mt-8 w-80 bg-[#111] border border-[#d4af37]/30 rounded-xl px-5 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-[#d4af37]"
      />

      {/* Table */}

      <div className="bg-[#111] border border-[#d4af37]/20 rounded-2xl overflow-hidden shadow-xl mt-8">

        <table className="w-full text-center">

          <thead className="bg-black text-[#d4af37]">

            <tr>

              <th className="p-5">
                Name
              </th>

              <th className="p-5">
                Email
              </th>

              <th className="p-5">
                Role
              </th>

              <th className="p-5">
                Status
              </th>

              <th className="p-5">
                Action
              </th>

            </tr>

          </thead>

          <tbody>

            {currentUsers.length === 0 ? (

              <tr>

                <td
                  colSpan="5"
                  className="text-gray-400 p-10"
                >
                  No Users Found
                </td>

              </tr>

            ) : (

              currentUsers.map((item) => (

                <tr
                  key={item.id}
                  className="border-b border-[#d4af37]/10 hover:bg-[#1b1611]"
                >

                  <td className="p-5 text-white">

                    <Link
                      to={`/admin/users/${item.id}`}
                      className="hover:text-[#d4af37]"
                    >
                         @{item.username}

                    </Link>

                  </td>

                  <td className="p-5 text-gray-300">
                    {item.email}
                  </td>

                  <td className="p-5 text-white capitalize">
                    {item.role}
                  </td>

                  <td
                    className={`p-5 font-semibold ${
                      item.status === "active"
                        ? "text-green-500"
                        : "text-red-500"
                    }`}
                  >
                    {item.status}
                  </td>

                  <td className="p-5">
                    
                    <button
                      onClick={() => handleStatus(item)}
                      className={`px-5 py-2 rounded-lg font-semibold ${
                        item.status === "active"
                          ? "bg-red-700 hover:bg-red-800 text-white"
                          : "bg-green-700 hover:bg-green-800 text-white"
                      }`}
                    >
                      {item.status === "active"
                        ? "Block"
                        : "Unblock"}
                    </button>

                  </td>

                </tr>

              ))

            )}

          </tbody>

        </table>

      </div>

      {/* Pagination */}

      <div className="flex justify-center mt-8 gap-3">

        {[...Array(totalPages)].map((_, index) => (

          <button
            key={index}
            onClick={() =>
              setCurrentPage(index + 1)
            }
            className={`px-4 py-2 rounded-lg border font-semibold transition ${
              currentPage === index + 1
                ? "bg-[#d4af37] text-black border-[#d4af37]"
                : "bg-[#1b1611] text-[#d4af37] border-[#d4af37]/40 hover:bg-[#2a2218]"
            }`}
          >
            {index + 1}
          </button>

        ))}

      </div>

    </div>
  );
};

export default Users;












