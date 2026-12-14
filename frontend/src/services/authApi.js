
import axios from "axios";

const API = "http://localhost:8000/api";

const api = axios.create({
  baseURL: API,
  withCredentials: true,
});

// Access token stored only in memory
let accessToken = null;

let refreshPromise = null;

export const setAccessToken = (token) => {
  accessToken = token;
};

// Attach JWT to protected API requests
api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }

  return config;
});

// GET CSRF TOKEN
export const getCSRFToken = async () => {
  const res = await api.get("/accounts/csrf/");
  return res.data.csrfToken;
};


// REGISTER
export const registerUser = async (userData) => {
  const res = await api.post("/accounts/register/", {
    username: userData.username.trim(),
    full_name: userData.fullName.trim(),
    email: userData.email.trim(),
    password: userData.password,
    confirm_password: userData.confirmPassword,
  });

  return res.data;
};


// LOGIN
export const loginUser = async (email, password) => {
  const csrfToken = await getCSRFToken();

  const res = await api.post(
    "/accounts/login/",
    { email, password },
    {
      headers: {
        "X-CSRFToken": csrfToken,
      },
    }
  );

  setAccessToken(res.data.access);

  return res.data;
};

// REFRESH ACCESS TOKEN
export const refreshAccessToken = async () => {
  const csrfToken = await getCSRFToken();

  const res = await api.post(
    "/accounts/token/refresh/",
    {},
    {
      headers: {
        "X-CSRFToken": csrfToken,
      },
    }
  );

  setAccessToken(res.data.access);

  return res.data;
};

// GET CURRENT USER PROFILE
export const getCurrentUser = async () => {
  const res = await api.get("/profiles/me/");
  return res.data;
};

// AUTOMATIC TOKEN REFRESH
api.interceptors.response.use(
  (response) => response,

  async (error) => {
    const originalRequest = error.config;

    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      originalRequest.url?.includes("/accounts/login/") ||
      originalRequest.url?.includes("/accounts/token/refresh/")
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
      }

      await refreshPromise;

      return api(originalRequest);
    } catch (refreshError) {
      setAccessToken(null);
      return Promise.reject(refreshError);
    }
  }
);

// LOGOUT
export const logoutUser = async () => {
  const csrfToken = await getCSRFToken();

  try {
    await api.post(
      "/accounts/logout/",
      {},
      {
        headers: {
          "X-CSRFToken": csrfToken,
        },
      }
    );
  } finally {
    setAccessToken(null);
  }
};

export default api;








// import axios from "axios";

// const API = "http://localhost:8000/api/accounts";

// // Axios instance
// const api = axios.create({
//   baseURL: API,
//   withCredentials: true,
// });

// // GET CSRF TOKEN
// export const getCSRFToken = async () => {
//   const res = await api.get("/csrf/");
//   return res.data.csrfToken;
// };

// // REGISTER
// export const registerUser = async (userData) => {
//   const res = await api.post("/register/", {
//     username: userData.username,
//     email: userData.email,
//     password: userData.password,
//     confirm_password: userData.confirmPassword,
//   });

//   return res.data;
// };

// // LOGIN
// export const loginUser = async (email, password) => {
//   const csrfToken = await getCSRFToken();

//   const res = await api.post(
//     "/login/",
//     {
//       email,
//       password,
//     },
//     {
//       headers: {
//         "X-CSRFToken": csrfToken,
//       },
//     }
//   );

//   return res.data;
// };
