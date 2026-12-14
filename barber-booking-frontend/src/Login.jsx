import React, { useEffect, useState } from 'react';
import {
    Home,
    ArrowLeft,
    Star,
    Calendar,
    ShieldCheck,
    Gem,
    User,
    Plus,
    Mail,
    Lock,
    Eye,
    EyeOff,
    ArrowRight,
    LockKeyhole,
    Store,
    Phone
} from 'lucide-react';

import { Link, useLocation, useNavigate } from 'react-router-dom';
import api, { GOOGLE_AUTH_URL } from './api';
import './Login.css';

// Custom Crossed Scissors & Straight Razor SVG Icon
const BarberLogoIcon = () => (
    <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="#14110b"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="barber-svg-icon"
    >
        <circle cx="6.5" cy="18" r="2.2" />
        <circle cx="17.5" cy="18" r="2.2" />
        <line x1="17.5" y1="5" x2="8" y2="16.2" />
        <line x1="6.5" y1="5" x2="16" y2="16.2" />
        <path d="M9.5 4.5 L14.5 9.5" strokeWidth="1.5" />
    </svg>
);

const Login = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const initialHashParams = new URLSearchParams(location.hash.slice(1));

    const [activeTab, setActiveTab] = useState('signin');
    const [passwordFlowState, setPasswordFlow] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [storedResetToken, setResetToken] = useState('');
    const [fullName, setFullName] = useState('');
    const [shopName, setShopName] = useState('');
    const [phone, setPhone] = useState('');
    const [rememberMe, setRememberMe] = useState(false);

    const [loading, setLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState(() => {
        const oauthError = initialHashParams.get('oauthError');
        if (oauthError === 'google_account_not_allowed') {
            return 'Google sign-in is only available to the registered admin account.';
        }
        if (oauthError === 'google_not_configured') {
            return 'Google sign-in is not configured yet. Please try again later.';
        }
        if (oauthError) {
            return 'Google sign-in could not be completed. Please try again.';
        }
        return initialHashParams.has('token')
            ? 'Google sign-in could not be completed. Please try again.'
            : '';
    });
    const [successMessage, setSuccessMessage] = useState('');

    const recoveryToken = initialHashParams.get('resetToken');
    const passwordFlow = recoveryToken ? 'reset' : passwordFlowState;
    const resetToken = recoveryToken || storedResetToken;

    useEffect(() => {
        const hashParams = new URLSearchParams(location.hash.slice(1));
        const googleToken = hashParams.get('token');
        const role = hashParams.get('role')?.toUpperCase();
        const oauthError = hashParams.get('oauthError');

        if (googleToken && role === 'ADMIN') {
            localStorage.setItem('jwt_token', googleToken);
            localStorage.setItem('user_role', role);
            localStorage.removeItem('shop_id');
            window.history.replaceState(
                null,
                '',
                `${location.pathname}${location.search}`
            );
            navigate('/admin', { replace: true });
            return;
        }

        if (oauthError || googleToken) {
            window.history.replaceState(
                null,
                '',
                `${location.pathname}${location.search}`
            );
        }
    }, [location.hash, location.pathname, location.search, navigate]);

    const handleSubmit = async (e) => {
        e.preventDefault();

        setErrorMessage('');
        setSuccessMessage('');
        setLoading(true);

        try {
            if (passwordFlow === 'forgot') {
                const response = await api.post('/auth/forgot-password', {
                    email: email.trim()
                });
                setSuccessMessage(
                    response.data.message ||
                    'If an account exists for that email, a password reset link has been sent.'
                );
                return;
            }

            if (passwordFlow === 'reset') {
                if (password !== confirmPassword) {
                    throw new Error('The passwords do not match.');
                }

                const response = await api.post('/auth/reset-password', {
                    token: resetToken,
                    newPassword: password
                });
                setPasswordFlow('');
                setResetToken('');
                setPassword('');
                setConfirmPassword('');
                window.history.replaceState(
                    null,
                    '',
                    `${location.pathname}${location.search}`
                );
                setSuccessMessage(
                    response.data.message ||
                    'Password reset successfully. You can now sign in.'
                );
                navigate('/login', { replace: true });
                return;
            }

            // =========================
            // BARBER REGISTRATION
            // =========================
            if (activeTab === 'signup') {
                await api.post('/auth/register', {
                    name: fullName,
                    shopName: shopName,
                    email: email,
                    phone: phone,
                    password: password
                });

                setSuccessMessage(
                    'Your account has been created successfully. Please sign in.'
                );

                setActiveTab('signin');

                setPassword('');
                setFullName('');
                setShopName('');
                setPhone('');

                return;
            }

            // =========================
            // USER LOGIN
            // =========================
            const response = await api.post('/auth/login', {
                email: email,
                password: password
            });

            const user = response.data;

            if (!user.token) {
                throw new Error('Login succeeded, but no authentication token was returned.');
            }

            // Save authentication information
            localStorage.setItem('jwt_token', user.token);
            localStorage.removeItem('shop_id');

            if (user.role) {
                localStorage.setItem('user_role', user.role);
            }

            if (user.shopId !== undefined && user.shopId !== null) {
                localStorage.setItem('shop_id', String(user.shopId));
            }

            // Redirect according to account role
            const role = user.role?.toUpperCase();

            if (role === 'ADMIN') {
                navigate('/admin');
            } else if (
                role === 'BARBER' ||
                role === 'SHOP_OWNER'
            ) {
                navigate('/dashboard');
            } else {
                navigate('/');
            }
        } catch (error) {
            console.error('Authentication error:', error);

            const backendMessage =
                error.response?.data?.message ||
                error.response?.data?.detail ||
                error.response?.data?.error;
            const requestTimedOut =
                error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT';
            const timeoutMessage = passwordFlow === 'forgot'
                ? 'Password recovery timed out. Check the email service configuration and try again.'
                : 'The request timed out. Please try again.';

            setErrorMessage(
                requestTimedOut
                    ? timeoutMessage
                    : backendMessage || error.message || 'Something went wrong. Please try again.'
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-page-wrapper">

            {/* Background Image & Lighting Overlays */}
            <div className="bg-image-layer" />
            <div className="bg-vignette-overlay" />

            {/* Bottom Left Decorative Gold Waves */}
            <svg
                className="gold-waves-svg"
                viewBox="0 0 1440 220"
                fill="none"
                preserveAspectRatio="none"
            >
                <path
                    d="M-50 40 C 300 180, 600 210, 1490 120"
                    stroke="url(#goldWave1)"
                    strokeWidth="2.5"
                />

                <path
                    d="M-50 85 C 320 200, 650 190, 1490 155"
                    stroke="url(#goldWave2)"
                    strokeWidth="1.5"
                />

                <path
                    d="M-50 130 C 350 220, 700 175, 1490 185"
                    stroke="url(#goldWave1)"
                    strokeWidth="1"
                    opacity="0.6"
                />

                <defs>
                    <linearGradient
                        id="goldWave1"
                        x1="0"
                        y1="0"
                        x2="1440"
                        y2="0"
                        gradientUnits="userSpaceOnUse"
                    >
                        <stop offset="0%" stopColor="#f5c663" stopOpacity="0.85" />
                        <stop offset="45%" stopColor="#d49535" stopOpacity="0.25" />
                        <stop offset="100%" stopColor="#f5c663" stopOpacity="0.65" />
                    </linearGradient>

                    <linearGradient
                        id="goldWave2"
                        x1="0"
                        y1="0"
                        x2="1440"
                        y2="0"
                        gradientUnits="userSpaceOnUse"
                    >
                        <stop offset="0%" stopColor="#ffe299" stopOpacity="0.6" />
                        <stop offset="50%" stopColor="#c88828" stopOpacity="0.1" />
                        <stop offset="100%" stopColor="#ffe299" stopOpacity="0.5" />
                    </linearGradient>
                </defs>
            </svg>

            {/* Top Navigation Bar */}
            <header className="top-navbar">

                <Link to="/" className="brand-container">
                    <div className="brand-logo-box">
                        <BarberLogoIcon />
                    </div>

                    <div className="brand-text">
                        <div className="brand-title">
                            <span className="text-white">BARBER</span>
                            <span className="text-gold">LINK</span>
                        </div>

                        <div className="brand-subtitle">
                            LOOK SHARP. BOOK SMART.
                        </div>
                    </div>
                </Link>

                <nav className="nav-links">
                    <Link to="/" className="nav-item">
                        <Home size={16} className="nav-icon-gold" />
                        <span>Home</span>
                    </Link>

                    <Link to="/#browse" className="nav-item">
                        Browse Shops
                    </Link>

                    <Link to="/#about" className="nav-item">
                        About
                    </Link>

                    <Link to="/#contact" className="nav-item">
                        Contact
                    </Link>
                </nav>

                <Link to="/" className="back-home-btn">
                    <ArrowLeft size={15} />
                    <span>Back to Home</span>
                </Link>

            </header>

            {/* Main Content Split */}
            <main className="main-content-grid">

                {/* Left Hero Section */}
                <section className="hero-left-section">

                    <div className="premium-badge">
                        <Star size={14} fill="#f5c663" color="#f5c663" />

                        <span>
                            PREMIUM BARBERSHOP <strong>EXPERIENCE</strong>
                        </span>
                    </div>

                    <h1 className="hero-headline">
                        <span className="headline-white">Premium</span>
                        <span className="headline-white">Barbershop</span>
                        <span className="headline-gold-italic">
                            Experience.
                        </span>
                    </h1>

                    <p className="hero-description">
                        Discover exceptional barbershops, book your appointments,
                        <br />
                        and make every visit count.
                    </p>

                    {/* Bottom 3 Feature Columns */}
                    <div className="features-row">

                        <div className="feature-item">
                            <div className="feature-icon-circle">
                                <Calendar size={18} color="#f5c663" />
                            </div>

                            <h3 className="feature-title">Easy Booking</h3>
                            <p className="feature-sub">Book in seconds</p>
                        </div>

                        <div className="feature-divider" />

                        <div className="feature-item">
                            <div className="feature-icon-circle">
                                <ShieldCheck size={18} color="#f5c663" />
                            </div>

                            <h3 className="feature-title">Trusted Barbers</h3>
                            <p className="feature-sub">
                                Professional &amp; verified
                            </p>
                        </div>

                        <div className="feature-divider" />

                        <div className="feature-item">
                            <div className="feature-icon-circle">
                                <Gem size={18} color="#f5c663" />
                            </div>

                            <h3 className="feature-title">Premium Service</h3>
                            <p className="feature-sub">Look your best</p>
                        </div>

                    </div>
                </section>

                {/* Right Glassmorphic Login Card */}
                <section className="auth-right-section">

                    <div className="glass-auth-card">

                        <div className="card-top-glow" />
                        <div className="card-bottom-glow" />

                        <div className="card-header">

                            <div className="card-logo-box">
                                <BarberLogoIcon />
                            </div>

                            <h2 className="card-title">
                                {passwordFlow === 'forgot'
                                    ? 'Reset Your Password'
                                    : passwordFlow === 'reset'
                                        ? 'Choose a New Password'
                                        : activeTab === 'signin'
                                            ? 'Welcome Back'
                                            : 'Create Account'}
                            </h2>

                            <p className="card-subtitle">
                                {passwordFlow === 'forgot'
                                    ? 'Enter your account email and we will send a secure reset link if it is registered. The server may take up to a minute to wake after inactivity.'
                                    : passwordFlow === 'reset'
                                        ? 'Choose a new password for your BarberLink account.'
                                        : activeTab === 'signin'
                                            ? 'Barbers and admins sign in here. Customers can browse and book without an account.'
                                            : 'Create a barber account and set up your shop profile.'}
                            </p>

                        </div>

                        {/* Segmented Tab Switcher */}
                        {!passwordFlow && (
                        <div className="auth-tabs-container">

                            <button
                                type="button"
                                className={`auth-tab ${
                                    activeTab === 'signin' ? 'active' : ''
                                }`}
                                onClick={() => {
                                    setActiveTab('signin');
                                    setErrorMessage('');
                                    setSuccessMessage('');
                                }}
                            >
                                <User
                                    size={16}
                                    fill={
                                        activeTab === 'signin'
                                            ? '#14110b'
                                            : 'none'
                                    }
                                />
                                <span>Sign In</span>
                            </button>

                            <button
                                type="button"
                                className={`auth-tab ${
                                    activeTab === 'signup' ? 'active' : ''
                                }`}
                                onClick={() => {
                                    setActiveTab('signup');
                                    setErrorMessage('');
                                    setSuccessMessage('');
                                }}
                            >
                                <Plus size={17} strokeWidth={2.5} />
                                <span>Barber Sign Up</span>
                            </button>

                        </div>
                        )}

                        {/* Form */}
                        <form onSubmit={handleSubmit} className="auth-form">

                            {!passwordFlow && activeTab === 'signup' && (
                                <>
                                    <div className="input-group">
                                        <User
                                            size={18}
                                            className="input-icon-left"
                                        />

                                        <input
                                            type="text"
                                            placeholder="Full name"
                                            value={fullName}
                                            onChange={(e) =>
                                                setFullName(e.target.value)
                                            }
                                            required
                                        />
                                    </div>

                                    <div className="input-group">
                                        <Store
                                            size={18}
                                            className="input-icon-left"
                                        />

                                        <input
                                            type="text"
                                            placeholder="Barbershop name"
                                            value={shopName}
                                            onChange={(e) =>
                                                setShopName(e.target.value)
                                            }
                                            required
                                        />
                                    </div>

                                    <div className="input-group">
                                        <Phone
                                            size={18}
                                            className="input-icon-left"
                                        />

                                        <input
                                            type="tel"
                                            placeholder="Phone number"
                                            value={phone}
                                            onChange={(e) =>
                                                setPhone(e.target.value)
                                            }
                                            required
                                        />
                                    </div>
                                </>
                            )}

                            {passwordFlow !== 'reset' && (
                                <div className="input-group">
                                    <Mail
                                        size={18}
                                        className="input-icon-left"
                                    />

                                    <input
                                        type="email"
                                        placeholder="Email address"
                                        value={email}
                                        onChange={(e) =>
                                            setEmail(e.target.value)
                                        }
                                        required
                                    />
                                </div>
                            )}

                            {passwordFlow === 'reset' && (
                                <>
                                    <div className="input-group">
                                        <Lock
                                            size={18}
                                            className="input-icon-left"
                                        />

                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            placeholder="New password"
                                            value={password}
                                            onChange={(e) =>
                                                setPassword(e.target.value)
                                            }
                                            required
                                            minLength={8}
                                            maxLength={100}
                                        />

                                        <button
                                            type="button"
                                            className="password-toggle-btn"
                                            onClick={() =>
                                                setShowPassword(!showPassword)
                                            }
                                            aria-label="Toggle password visibility"
                                        >
                                            {showPassword
                                                ? <EyeOff size={18} />
                                                : <Eye size={18} />}
                                        </button>
                                    </div>
                                    <div className="input-group">
                                        <Lock
                                            size={18}
                                            className="input-icon-left"
                                        />
                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            placeholder="Confirm new password"
                                            value={confirmPassword}
                                            onChange={(e) =>
                                                setConfirmPassword(e.target.value)
                                            }
                                            required
                                            minLength={8}
                                            maxLength={100}
                                        />
                                    </div>
                                </>
                            )}

                            {!passwordFlow && (
                                <div className="input-group">
                                    <Lock
                                        size={18}
                                        className="input-icon-left"
                                    />
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        placeholder="Password"
                                        value={password}
                                        onChange={(e) =>
                                            setPassword(e.target.value)
                                        }
                                        required
                                        minLength={activeTab === 'signup' ? 8 : undefined}
                                        maxLength={100}
                                    />
                                    <button
                                        type="button"
                                        className="password-toggle-btn"
                                        onClick={() =>
                                            setShowPassword(!showPassword)
                                        }
                                        aria-label="Toggle password visibility"
                                    >
                                        {showPassword
                                            ? <EyeOff size={18} />
                                            : <Eye size={18} />}
                                    </button>
                                </div>
                            )}

                            {!passwordFlow && activeTab === 'signin' && (
                                <div className="form-options-row">

                                    <label className="remember-checkbox-label">
                                        <input
                                            type="checkbox"
                                            checked={rememberMe}
                                            onChange={(e) =>
                                                setRememberMe(e.target.checked)
                                            }
                                        />

                                        <span className="custom-checkbox" />
                                        <span>Remember me</span>
                                    </label>

                                    <button
                                        type="button"
                                        className="forgot-password-link"
                                        onClick={() => {
                                            setPasswordFlow('forgot');
                                            setPassword('');
                                            setErrorMessage('');
                                            setSuccessMessage('');
                                        }}
                                    >
                                        Forgot password?
                                    </button>

                                </div>
                            )}

                            {/* API feedback */}
                            {errorMessage && (
                                <div
                                    role="alert"
                                    style={{
                                        color: '#ff8585',
                                        fontSize: '13px',
                                        marginTop: '10px',
                                        padding: '10px',
                                        borderRadius: '8px',
                                        background: 'rgba(255, 70, 70, 0.09)',
                                        border: '1px solid rgba(255, 100, 100, 0.2)'
                                    }}
                                >
                                    {errorMessage}
                                </div>
                            )}

                            {successMessage && (
                                <div
                                    role="status"
                                    style={{
                                        color: '#8ee6a1',
                                        fontSize: '13px',
                                        marginTop: '10px',
                                        padding: '10px',
                                        borderRadius: '8px',
                                        background: 'rgba(70, 220, 110, 0.09)',
                                        border: '1px solid rgba(70, 220, 110, 0.2)'
                                    }}
                                >
                                    {successMessage}
                                </div>
                            )}

                            <button
                                type="submit"
                                className="submit-gold-btn"
                                disabled={loading}
                            >
                                <span>
                                    {loading
                                        ? 'Please wait...'
                                        : passwordFlow === 'forgot'
                                            ? 'Send Reset Link'
                                            : passwordFlow === 'reset'
                                                ? 'Reset Password'
                                                : activeTab === 'signin'
                                                    ? 'Sign In'
                                                : 'Create Barber Account'}
                                </span>

                                <ArrowRight size={18} strokeWidth={2.2} />
                            </button>

                            {passwordFlow && (
                                <button
                                    type="button"
                                    className="forgot-password-link"
                                    onClick={() => {
                                        setPasswordFlow('');
                                        setResetToken('');
                                        setPassword('');
                                        setConfirmPassword('');
                                        setErrorMessage('');
                                        setSuccessMessage('');
                                        window.history.replaceState(
                                            null,
                                            '',
                                            `${location.pathname}${location.search}`
                                        );
                                    }}
                                >
                                    Back to sign in
                                </button>
                            )}

                        </form>

                        <div className="customer-access">
                            <span>Just browsing?</span>
                            <Link to="/customer">Continue as a customer</Link>
                        </div>

                        {/* Divider */}
                        {!passwordFlow && activeTab === 'signin' && (
                        <div className="oauth-divider">
                            <span className="divider-line" />
                            <span className="divider-text">or</span>
                            <span className="divider-line" />
                        </div>
                        )}

                        {/* Social Buttons */}
                        {!passwordFlow && activeTab === 'signin' && (
                        <div className="oauth-buttons-grid">

                            <button
                                type="button"
                                className="oauth-btn"
                                onClick={() =>
                                    window.location.assign(GOOGLE_AUTH_URL)
                                }
                            >
                                <svg width="18" height="18" viewBox="0 0 24 24">
                                    <path
                                        fill="#EA4335"
                                        d="M12 5c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.77 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.91 6.16-4.91z"
                                    />
                                    <path
                                        fill="#4285F4"
                                        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                                    />
                                    <path
                                        fill="#FBBC05"
                                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                                    />
                                    <path
                                        fill="#34A853"
                                        d="M12 23c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.6v3.09C3.41 19.98 7.41 23 12 23z"
                                    />
                                </svg>

                                <span>Sign in as admin with Google</span>
                            </button>

                        </div>
                        )}

                        {/* Security Footer */}
                        <div className="card-security-footer">
                            <LockKeyhole size={14} color="#f5c663" />
                            <span>
                                Your information is secure and protected.
                            </span>
                        </div>

                    </div>
                </section>
            </main>
        </div>
    );
};

export default Login;