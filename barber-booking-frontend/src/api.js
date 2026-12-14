import axios from 'axios';

export const API_BASE_URL = (
    import.meta.env.VITE_API_BASE_URL ||
    'https://barber-booking-05fs.onrender.com/api'
).replace(/\/+$/, '');

export const GOOGLE_AUTH_URL = `${API_BASE_URL}/auth/google`;

export const api = axios.create({
    baseURL: API_BASE_URL,
    timeout: 90000,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Attach the user's JWT automatically.
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('jwt_token');

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        return config;
    },
    (error) => Promise.reject(error)
);

export default api;