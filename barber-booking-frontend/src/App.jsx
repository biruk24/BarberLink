import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import Home from './Home';
import Login from './Login';
import BookingPage from './BookingPage';
import BarberDashboard from './BarberDashboard';
import AdminDashboard from './AdminDashboard';

function RoleRoute({ roles, children }) {
    const token = localStorage.getItem('jwt_token');
    const role = localStorage.getItem('user_role')?.toUpperCase();

    if (!token) {
        return <Navigate to="/login" replace />;
    }

    if (!roles.includes(role)) {
        return <Navigate to="/" replace />;
    }

    return children;
}

export default function App() {
    return (
        <BrowserRouter>
            <Routes>

                <Route path="/" element={<Home />} />
                <Route path="/customer" element={<Home />} />

                <Route path="/login" element={<Login />} />

                {/* Customer booking page */}
                <Route
                    path="/book/:shopId"
                    element={<BookingPage />}
                />

                {/* Barber dashboard */}
                <Route
                    path="/dashboard/*"
                    element={
                        <RoleRoute roles={['BARBER', 'SHOP_OWNER']}>
                            <BarberDashboard />
                        </RoleRoute>
                    }
                />

                {/* Admin dashboard */}
                <Route
                    path="/admin/*"
                    element={
                        <RoleRoute roles={['ADMIN']}>
                            <AdminDashboard />
                        </RoleRoute>
                    }
                />

                <Route
                    path="*"
                    element={<Navigate to="/" replace />}
                />

            </Routes>
        </BrowserRouter>
    );
}