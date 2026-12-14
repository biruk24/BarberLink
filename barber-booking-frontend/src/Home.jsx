import React, { useEffect, useState } from 'react';
import {
    Home as HomeIcon,
    User,
    ChevronDown,
    Star,
    Calendar,
    ArrowRight,
    Zap,
    ShieldCheck,
    Gem,
    Heart,
    Scissors,
    Mail,
    Search,
    X
} from 'lucide-react';

import { useNavigate } from 'react-router-dom';
import api from './api';
import shopImageUrl from './shopImageUrl';
import './Home.css';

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

const requestShops = async () => {
    const response = await api.get('/shops');
    const data = response.data;

    return Array.isArray(data)
        ? data
        : Array.isArray(data?.content)
            ? data.content
            : Array.isArray(data?.data)
                ? data.data
                : [];
};

const shopLoadError = (error) =>
    error.response?.data?.message || 'Unable to load barbershops. Please try again.';

const Home = () => {
    const navigate = useNavigate();
    const [currentYear] = useState(() => new Date().getFullYear());

    const [shops, setShops] = useState([]);
    const [shopQuery, setShopQuery] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [likedShops, setLikedShops] = useState({});
    const [accountMenuOpen, setAccountMenuOpen] = useState(false);

    // Load real shops from backend
    const fetchShops = async () => {
        try {
            setShops(await requestShops());
        } catch (err) {
            console.error('Failed to load shops:', err);
            setError(shopLoadError(err));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let mounted = true;

        requestShops()
            .then((shopList) => {
                if (mounted) setShops(shopList);
            })
            .catch((err) => {
                if (mounted) {
                    console.error('Failed to load shops:', err);
                    setError(shopLoadError(err));
                }
            })
            .finally(() => {
                if (mounted) setLoading(false);
            });

        return () => {
            mounted = false;
        };
    }, []);

    // Shop information helpers
    const getShopId = (shop) => shop.id ?? shop.shopId;

    const getShopName = (shop) =>
        shop.name || shop.shopName || 'Barbershop';

    const getShopLocation = (shop) =>
        shop.location || shop.address || '';

    // Each shop can provide its own logo
    const getShopLogo = (shop) =>
        shop.logoUrl ||
        shop.logo ||
        shop.logoImage ||
        shop.profileImageUrl ||
        (shop.hasImage ? shopImageUrl(getShopId(shop)) : null);

    const filteredShops = shops.filter((shop) => {
        const query = shopQuery.trim().toLowerCase();
        if (!query) return true;

        return [
            getShopName(shop),
            getShopLocation(shop),
            shop.description
        ]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(query));
    });

    // Navigate to a section smoothly
    const scrollToSection = (sectionId) => {
        document.getElementById(sectionId)?.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });

        setAccountMenuOpen(false);
    };

    // Navigate to a shop booking page
    const openShop = (shopId) => {
        if (!shopId) return;

        setAccountMenuOpen(false);
        navigate(`/book/${shopId}`);
    };

    // Book the first available shop
    const handleBookAppointment = () => {
        if (shops.length > 0) {
            const firstShop = shops.find((shop) => getShopId(shop));

            if (firstShop) {
                openShop(getShopId(firstShop));
                return;
            }
        }

        scrollToSection('browse');
    };

    // Toggle favorite
    const toggleLike = (id) => {
        setLikedShops((previous) => ({
            ...previous,
            [id]: !previous[id]
        }));
    };

    // Account navigation
    const handleAccountClick = () => {
        const token = localStorage.getItem('jwt_token');
        const role = localStorage.getItem('user_role');

        setAccountMenuOpen(false);

        if (!token) {
            navigate('/login');
        } else if (role === 'ADMIN') {
            navigate('/admin');
        } else if (
            role === 'BARBER' ||
            role === 'SHOP_OWNER'
        ) {
            navigate('/dashboard');
        } else {
            navigate('/login');
        }
    };

    // Logout
    const handleLogout = () => {
        localStorage.removeItem('jwt_token');
        localStorage.removeItem('user_role');
        localStorage.removeItem('shop_id');

        setAccountMenuOpen(false);
        navigate('/');
    };

    const isLoggedIn = Boolean(
        localStorage.getItem('jwt_token')
    );
    const accountRole = localStorage.getItem('user_role')?.toUpperCase();

    return (
        <div className="home-page-wrapper">

            {/* ==================== TOP NAVBAR ==================== */}

            <header className="top-navbar">

                <div
                    className="brand-container"
                    onClick={() => scrollToSection('home')}
                    style={{ cursor: 'pointer' }}
                >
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
                </div>

                <nav className="nav-links">

                    <a
                        href="#home"
                        className="nav-item active"
                        onClick={(e) => {
                            e.preventDefault();
                            scrollToSection('home');
                        }}
                    >
                        <HomeIcon
                            size={16}
                            className="nav-icon-gold"
                        />
                        <span>Home</span>
                        <span className="active-glow-bar" />
                    </a>

                    <a
                        href="#browse"
                        className="nav-item"
                        onClick={(e) => {
                            e.preventDefault();
                            scrollToSection('browse');
                        }}
                    >
                        Browse Shops
                    </a>

                    <a
                        href="#about"
                        className="nav-item"
                        onClick={(e) => {
                            e.preventDefault();
                            scrollToSection('about');
                        }}
                    >
                        About
                    </a>

                    <a
                        href="#contact"
                        className="nav-item"
                        onClick={(e) => {
                            e.preventDefault();
                            scrollToSection('contact');
                        }}
                    >
                        Contact
                    </a>

                </nav>

                <div className="nav-right-actions">

                    <button
                        type="button"
                        className="user-avatar-circle"
                        aria-label="User Profile"
                        onClick={handleAccountClick}
                    >
                        <User
                            size={18}
                            fill="#14110b"
                            color="#14110b"
                        />
                    </button>

                    <div className="account-dropdown-wrapper">

                        <button
                            type="button"
                            className="my-account-btn"
                            aria-expanded={accountMenuOpen}
                            onClick={() =>
                                setAccountMenuOpen(!accountMenuOpen)
                            }
                        >
                            <span>My Account</span>
                            <ChevronDown size={15} />
                        </button>

                        {accountMenuOpen && (
                            <div className="account-dropdown-menu">
                                {isLoggedIn ? (
                                    <>
                                        <button
                                            type="button"
                                            className="account-menu-action"
                                            onClick={handleAccountClick}
                                        >
                                            <span>
                                                {accountRole === 'ADMIN'
                                                    ? 'Open Admin Dashboard'
                                                    : 'Open Barber Dashboard'}
                                            </span>
                                        </button>
                                        <button
                                            type="button"
                                            className="account-menu-action account-menu-logout"
                                            onClick={handleLogout}
                                        >
                                            <span>Sign out</span>
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <p className="account-menu-heading">
                                            Staff portal
                                        </p>
                                        <button
                                            type="button"
                                            className="account-menu-action"
                                            onClick={() => {
                                                setAccountMenuOpen(false);
                                                navigate('/login');
                                            }}
                                        >
                                            <span>Barber sign in / register</span>
                                            <small>
                                                Manage a shop or create a barber account
                                            </small>
                                        </button>
                                        <button
                                            type="button"
                                            className="account-menu-action"
                                            onClick={() => {
                                                setAccountMenuOpen(false);
                                                navigate('/login');
                                            }}
                                        >
                                            <span>Admin sign in</span>
                                            <small>
                                                Use your existing admin account
                                            </small>
                                        </button>
                                    </>
                                )}

                            </div>
                        )}

                    </div>
                </div>
            </header>

            {/* ==================== HERO SECTION ==================== */}

            <section
                className="hero-banner-section"
                id="home"
            >

                <div className="hero-bg-image" />
                <div className="hero-gradient-mask" />

                <div className="hero-content-container">

                    <div className="hero-left-column">

                        <div className="premium-badge">
                            <Star
                                size={14}
                                fill="#f5c663"
                                color="#f5c663"
                            />

                            <span>
                                PREMIUM BARBERSHOP
                                <strong> EXPERIENCE</strong>
                            </span>
                        </div>

                        <h1 className="hero-main-title">
                            <span className="title-line-white">
                                Look Sharp.
                            </span>

                            <span className="title-line-gold">
                                Book Smart.
                            </span>
                        </h1>

                        <p className="hero-subtitle">
                            Discover the best barbershops, book appointments,
                            <br />
                            and enjoy premium grooming services.
                        </p>

                        <div className="hero-cta-group">

                            <button
                                type="button"
                                className="btn-book-primary"
                                onClick={handleBookAppointment}
                            >
                                <Calendar
                                    size={18}
                                    strokeWidth={2.2}
                                />

                                <span>Book Appointment</span>

                                <ArrowRight
                                    size={17}
                                    strokeWidth={2.2}
                                />
                            </button>

                            <button
                                type="button"
                                className="btn-browse-secondary"
                                onClick={() => scrollToSection('browse')}
                            >
                                <span>Browse Shops</span>
                            </button>

                        </div>

                        <div className="hero-features-row">

                            <div className="hero-feature-item">
                                <div className="feature-icon-ring">
                                    <Zap
                                        size={18}
                                        fill="#f5c663"
                                        color="#f5c663"
                                    />
                                </div>

                                <h3 className="feature-heading">
                                    Instant Booking
                                </h3>

                                <p className="feature-caption">
                                    Book in seconds
                                </p>
                            </div>

                            <div className="feature-vertical-sep" />

                            <div className="hero-feature-item">
                                <div className="feature-icon-ring">
                                    <ShieldCheck
                                        size={18}
                                        fill="#f5c663"
                                        color="#14110b"
                                    />
                                </div>

                                <h3 className="feature-heading">
                                    Trusted Barbers
                                </h3>

                                <p className="feature-caption">
                                    Verified professionals
                                </p>
                            </div>

                            <div className="feature-vertical-sep" />

                            <div className="hero-feature-item">
                                <div className="feature-icon-ring">
                                    <Gem
                                        size={18}
                                        color="#f5c663"
                                    />
                                </div>

                                <h3 className="feature-heading">
                                    Premium Service
                                </h3>

                                <p className="feature-caption">
                                    Look your best
                                </p>
                            </div>

                        </div>
                    </div>
                </div>

                {/* Bottom Gold Silk Wave Ribbons */}

                <svg
                    className="hero-bottom-waves"
                    viewBox="0 0 1440 210"
                    fill="none"
                    preserveAspectRatio="none"
                >
                    <path
                        d="M-40 90 C 340 210, 860 225, 1480 65"
                        stroke="url(#waveGradBright)"
                        strokeWidth="2.5"
                    />

                    <path
                        d="M-40 125 C 360 215, 900 210, 1480 95"
                        stroke="url(#waveGradSoft)"
                        strokeWidth="1.5"
                    />

                    <path
                        d="M-40 155 C 380 215, 940 195, 1480 125"
                        stroke="url(#waveGradBright)"
                        strokeWidth="1"
                        opacity="0.7"
                    />

                    <path
                        d="M-40 180 C 400 210, 980 180, 1480 155"
                        stroke="url(#waveGradSoft)"
                        strokeWidth="1"
                        opacity="0.45"
                    />

                    <defs>
                        <linearGradient
                            id="waveGradBright"
                            x1="0"
                            y1="0"
                            x2="1440"
                            y2="0"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop
                                offset="0%"
                                stopColor="#ffe498"
                                stopOpacity="0.9"
                            />

                            <stop
                                offset="45%"
                                stopColor="#d99b38"
                                stopOpacity="0.45"
                            />

                            <stop
                                offset="100%"
                                stopColor="#ffe498"
                                stopOpacity="0.95"
                            />
                        </linearGradient>

                        <linearGradient
                            id="waveGradSoft"
                            x1="0"
                            y1="0"
                            x2="1440"
                            y2="0"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop
                                offset="0%"
                                stopColor="#f5c663"
                                stopOpacity="0.5"
                            />

                            <stop
                                offset="50%"
                                stopColor="#b87c24"
                                stopOpacity="0.2"
                            />

                            <stop
                                offset="100%"
                                stopColor="#f5c663"
                                stopOpacity="0.6"
                            />
                        </linearGradient>
                    </defs>
                </svg>

            </section>

            {/* ==================== POPULAR BARBERSHOPS ==================== */}

            <section
                className="popular-shops-section"
                id="browse"
            >

                <div className="popular-shops-container">

                    <div className="section-header-row">

                        <div className="section-title-block">

                            <div className="section-eyebrow">
                                <span className="eyebrow-line" />
                                <span>POPULAR BARBERSHOPS</span>
                            </div>

                            <h2 className="section-main-heading">
                                POPULAR BARBERSHOPS
                            </h2>

                            <p className="section-sub-heading">
                                Discover barbershops and find your next appointment
                            </p>

                        </div>

                        <button
                            type="button"
                            className="view-all-shops-btn"
                            onClick={() => scrollToSection('browse')}
                        >
                            <span>View All Shops</span>
                            <ArrowRight size={15} />
                        </button>

                    </div>

                    <div className="shop-discovery-row">
                        <label className="shop-search">
                            <Search size={18} aria-hidden="true" />
                            <input
                                type="search"
                                value={shopQuery}
                                onChange={(e) => setShopQuery(e.target.value)}
                                placeholder="Search by barbershop or location"
                                aria-label="Search barbershops by name or location"
                            />
                            {shopQuery && (
                                <button
                                    type="button"
                                    aria-label="Clear barbershop search"
                                    onClick={() => setShopQuery('')}
                                >
                                    <X size={16} />
                                </button>
                            )}
                        </label>
                        {!loading && !error && (
                            <span className="shop-result-count">
                                {filteredShops.length} {filteredShops.length === 1 ? 'shop' : 'shops'}
                                {shopQuery.trim() && ' found'}
                            </span>
                        )}
                    </div>

                    {/* Loading */}

                    {loading && (
                        <div className="shops-loading">
                            Loading barbershops...
                        </div>
                    )}

                    {/* Error */}

                    {!loading && error && (
                        <div className="shops-error">
                            <p>{error}</p>

                            <button
                                type="button"
                                onClick={() => {
                                    setLoading(true);
                                    setError('');
                                    fetchShops();
                                }}
                            >
                                Try Again
                            </button>
                        </div>
                    )}

                    {/* Empty */}

                    {!loading && !error && shops.length === 0 && (
                        <div className="shops-empty">
                            <p>No barbershops have registered yet.</p>
                        </div>
                    )}

                    {!loading && !error && shops.length > 0 && filteredShops.length === 0 && (
                        <div className="shops-empty shops-no-results">
                            <Search size={24} />
                            <p>No barbershops match “{shopQuery}”. Try another name or location.</p>
                        </div>
                    )}

                    {/* Real shop cards */}

                    {!loading && !error && filteredShops.length > 0 && (

                        <div className="shops-cards-grid">

                            {filteredShops.map((shop, index) => {

                                const shopId = getShopId(shop);
                                const shopName = getShopName(shop);
                                const shopLogo = getShopLogo(shop);

                                if (!shopId) return null;

                                return (
                                    <div
                                        key={shopId}
                                        className="shop-card"
                                        onClick={() => openShop(shopId)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                openShop(shopId);
                                            }
                                        }}
                                        role="button"
                                        tabIndex={0}
                                        aria-label={`View ${shopName}`}
                                        style={{
                                            cursor: 'pointer',
                                            position: 'relative'
                                        }}
                                    >

                                        {/* Shop logo instead of generic barber photo */}

                                        <div
                                            className="shop-logo-container"
                                            style={{
                                                position: 'absolute',
                                                inset: 0,
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                background: 'linear-gradient(145deg, #191919, #080808)',
                                                overflow: 'hidden'
                                            }}
                                        >

                                            {shopLogo ? (
                                                <img
                                                    src={shopLogo}
                                                    alt={`${shopName} logo`}
                                                    className="shop-card-logo"
                                                    onError={(e) => {
                                                        e.currentTarget.style.display = 'none';
                                                    }}
                                                    style={{
                                                        width: '70%',
                                                        height: '70%',
                                                        objectFit: 'contain',
                                                        position: 'relative',
                                                        zIndex: 1
                                                    }}
                                                />
                                            ) : (
                                                <img
                                                    src={[
                                                        'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=900&q=80',
                                                        'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=900&q=80',
                                                        'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?auto=format&fit=crop&w=900&q=80',
                                                        'https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&w=900&q=80'
                                                    ][index % 4]}
                                                    alt=""
                                                    className="shop-card-photo"
                                                    loading="lazy"
                                                />
                                            )}

                                        </div>

                                        <div className="shop-card-overlay" />

                                        {/* Card controls */}

                                        <div className="shop-card-top-bar">

                                            {shop.rating != null && (
                                                <div className="rating-badge">
                                                    <span className="rating-number">
                                                        {shop.rating}
                                                    </span>

                                                    <Star
                                                        size={13}
                                                        fill="#f5c663"
                                                        color="#f5c663"
                                                    />
                                                </div>
                                            )}

                                            <button
                                                type="button"
                                                className={`wishlist-heart-btn ${likedShops[shopId] ? 'liked' : ''}`}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    toggleLike(shopId);
                                                }}
                                                aria-label="Favorite shop"
                                            >
                                                <Heart
                                                    size={16}
                                                    fill={
                                                        likedShops[shopId]
                                                            ? '#f5c663'
                                                            : 'none'
                                                    }
                                                    color={
                                                        likedShops[shopId]
                                                            ? '#f5c663'
                                                            : '#ffffff'
                                                    }
                                                />
                                            </button>

                                        </div>

                                        {/* Shop details */}

                                        <div
                                            style={{
                                                position: 'absolute',
                                                bottom: '18px',
                                                left: '18px',
                                                right: '18px',
                                                zIndex: 3,
                                                color: '#ffffff',
                                                pointerEvents: 'none'
                                            }}
                                        >

                                            <h3
                                                style={{
                                                    fontSize: '18px',
                                                    fontWeight: 700,
                                                    marginBottom: '5px'
                                                }}
                                            >
                                                {shopName}
                                            </h3>

                                            {getShopLocation(shop) && (
                                                <p
                                                    style={{
                                                        fontSize: '13px',
                                                        color: '#e0d4bd'
                                                    }}
                                                >
                                                    {getShopLocation(shop)}
                                                </p>
                                            )}

                                            <p
                                                style={{
                                                    fontSize: '12px',
                                                    color: '#f5c663',
                                                    marginTop: '8px'
                                                }}
                                            >
                                                View Shop →
                                            </p>

                                        </div>

                                    </div>
                                );
                            })}

                        </div>
                    )}

                </div>
            </section>

            {/* ==================== ABOUT SECTION ==================== */}

            <section
                id="about"
                style={{
                    padding: '80px 8%',
                    background: '#0b0b0b',
                    textAlign: 'center',
                    scrollMarginTop: '30px'
                }}
            >
                <div style={{ maxWidth: '750px', margin: '0 auto' }}>

                    <Scissors
                        size={35}
                        color="#f5c663"
                        style={{ margin: '0 auto 20px' }}
                    />

                    <h2
                        style={{
                            color: '#f5c663',
                            fontSize: '28px',
                            fontWeight: 700,
                            marginBottom: '18px'
                        }}
                    >
                        ABOUT OUR PLATFORM
                    </h2>

                    <p
                        style={{
                            color: '#c5c5c5',
                            lineHeight: 1.8,
                            fontSize: '16px'
                        }}
                    >
                        Discover barbershops, explore their services,
                        and book your next grooming appointment in one place.
                        Our platform helps customers connect with barbershops
                        and helps shop owners manage their businesses.
                    </p>

                    <button
                        type="button"
                        className="btn-book-primary"
                        style={{ margin: '25px auto 0' }}
                        onClick={() => scrollToSection('browse')}
                    >
                        Explore Barbershops
                        <ArrowRight size={17} />
                    </button>

                </div>
            </section>

            {/* ==================== CONTACT SECTION ==================== */}

            <section
                id="contact"
                style={{
                    padding: '65px 8%',
                    background: '#101010',
                    textAlign: 'center',
                    scrollMarginTop: '30px'
                }}
            >

                <Mail
                    size={32}
                    color="#f5c663"
                    style={{ margin: '0 auto 18px' }}
                />

                <h2
                    style={{
                        color: '#f5c663',
                        fontSize: '26px',
                        fontWeight: 700,
                        marginBottom: '15px'
                    }}
                >
                    CONTACT
                </h2>

                <p
                    style={{
                        color: '#c5c5c5',
                        marginBottom: '20px'
                    }}
                >
                    Ready for your next appointment?
                    Explore the available barbershops and find the right one for you.
                </p>

                <button
                    type="button"
                    className="btn-browse-secondary"
                    onClick={() => scrollToSection('browse')}
                >
                    Browse Barbershops
                    <ArrowRight size={16} />
                </button>

            </section>

            {/* ==================== FOOTER ==================== */}

            <footer
                style={{
                    padding: '25px',
                    textAlign: 'center',
                    background: '#070707',
                    borderTop: '1px solid rgba(245,198,99,0.15)',
                    color: '#888',
                    fontSize: '13px'
                }}
            >
                © {currentYear} BarberLink. All rights reserved.
            </footer>

        </div>
    );
};

export default Home;