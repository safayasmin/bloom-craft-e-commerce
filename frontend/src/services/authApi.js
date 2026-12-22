
import axios from "axios";

const API =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api";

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

export const verifyEmail = async (email, otp) => {
  const res = await api.post("/accounts/verify-email/", {
    email,
    otp,
  });

  return res.data;
};

// RESEND EMAIL OTP
export const resendEmailOTP = async (email) => {
  const res = await api.post("/accounts/resend-email-otp/", {
    email,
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



// FORGOT PASSWORD
export const forgotPassword = async (email) => {
  const res = await api.post("/accounts/forgot-password/", {
    email,
  });

  return res;
};

// VERIFY FORGOT PASSWORD OTP
export const verifyForgotPasswordOTP = async (email, otp) => {
  const res = await api.post("/accounts/verify-forgot-password-otp/", {
    email,
    otp,
  });

  return res;
};

// RESET PASSWORD
export const resetPassword = async (
  email,
  otp,
  newPassword,
  confirmPassword
) => {
  const res = await api.post("/accounts/reset-password/", {
    email,
    otp,
    new_password: newPassword,
    confirm_password: confirmPassword,
  });

  return res;
};

// CHANGE PASSWORD VIA EMAIL OTP (AUTHENTICATED USER)
export const requestChangePasswordOTP = async () => {
  const res = await api.post("/accounts/change-password/request-otp/", {});
  return res.data;
};

export const verifyChangePasswordOTP = async (otp) => {
  const res = await api.post("/accounts/change-password/verify-otp/", {
    otp,
  });
  return res.data;
};

export const confirmChangePassword = async (
  otp,
  newPassword,
  confirmPassword
) => {
  const res = await api.post("/accounts/change-password/confirm/", {
    otp,
    new_password: newPassword,
    confirm_password: confirmPassword,
  });
  return res.data;
};


export default api;



