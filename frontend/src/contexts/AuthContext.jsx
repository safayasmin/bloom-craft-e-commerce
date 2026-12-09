

import { createContext, useContext, useEffect, useState } from "react";
import {
  loginUser,
  getCurrentUser,
  refreshAccessToken,
  logoutUser,
  setAccessToken,
} from "../services/authApi";

const AuthContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // LOAD USER WHEN APP STARTS
  useEffect(() => {
    const loadUser = async () => {
      try {
        await refreshAccessToken();

        const profile = await getCurrentUser();
        setUser(profile);
      } catch (error) {
        setAccessToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    loadUser();
  }, []);

  // LOGIN
  const login = async (email, password) => {
    await loginUser(email, password);

    const profile = await getCurrentUser();
    setUser(profile);

    return profile;
  };


  // LOGOUT
  const logout = async () => {
    try {
      await logoutUser();
    } finally {
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}














// import { createContext, useContext, useEffect, useState } from "react";
// import { loginUser, getCurrentUser, logoutUser } from "../services/authApi";

// const AuthContext = createContext();

// // eslint-disable-next-line react-refresh/only-export-components
// export const useAuth = () => useContext(AuthContext);

// export default function AuthProvider({ children }) {
//   const [user, setUser] = useState(null);
//   const [loading, setLoading] = useState(true);

//   // Load logged-in user when app starts
//   useEffect(() => {
//     const loadUser = async () => {
//       try {
//         const data = await getCurrentUser();
//         setUser(data);
//       } catch (error) {
//         setUser(null);
//       } finally {
//         setLoading(false);
//       }
//     };

//     loadUser();
//   }, []);

//   // Login
//   const login = async (email, password) => {
//     const data = await loginUser(email, password);

//     const profile = await getCurrentUser();
//     setUser(profile);

//     return data;
//   };

//   // Logout
//   const logout = async () => {
//     try {
//       await logoutUser();
//     } finally {
//       setUser(null);
//     }
//   };

//   return (
//     <AuthContext.Provider value={{ user, login, logout, loading }}>
//       {children}
//     </AuthContext.Provider>
//   );
// }
