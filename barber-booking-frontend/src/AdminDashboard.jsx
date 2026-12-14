import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    AlertCircle,
    ArrowUpRight,
    Calendar,
    CircleCheck,
    LayoutDashboard,
    LogOut,
    Search,
    Scissors,
    Store,
    Users,
    X,
} from 'lucide-react';

import api from './api';
import './Dashboard.css';

const apiError = (error) =>
    error.response?.data?.message ||
    error.response?.data?.error ||
    error.message ||
    'Unable to load platform data.';

const currency = (amount) => `${Number(amount || 0).toLocaleString()} ETB`;

export default function AdminDashboard() {
    const navigate = useNavigate();
    const [currentYear] = useState(() => new Date().getFullYear());
    const [activeTab, setActiveTab] = useState('overview');
    const [stats, setStats] = useState(null);
    const [barbers, setBarbers] = useState([]);
    const [shops, setShops] = useState([]);
    const [appointments, setAppointments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [query, setQuery] = useState('');

    useEffect(() => {
        let cancelled = false;

        async function loadPlatform() {
            setLoading(true);
            setError('');
            try {
                const [statsResponse, barbersResponse, shopsResponse, appointmentsResponse] =
                    await Promise.all([
                        api.get('/admin/dashboard/stats'),
                        api.get('/admin/barbers'),
                        api.get('/admin/shops'),
                        api.get('/admin/appointments'),
                    ]);
                if (cancelled) return;
                setStats(statsResponse.data);
                setBarbers(barbersResponse.data || []);
                setShops(shopsResponse.data || []);
                setAppointments(appointmentsResponse.data || []);
            } catch (requestError) {
                if (!cancelled) setError(apiError(requestError));
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        loadPlatform();
        return () => {
            cancelled = true;
        };
    }, []);

    const filteredBarbers = useMemo(() => {
        const search = query.trim().toLowerCase();
        return barbers.filter((barber) =>
            !search ||
            [barber.name, barber.email, barber.shopName, barber.phone]
                .filter(Boolean)
                .some((value) => String(value).toLowerCase().includes(search)),
        );
    }, [barbers, query]);
    const filteredShops = useMemo(() => {
        const search = query.trim().toLowerCase();
        return shops.filter((shop) =>
            !search ||
            [shop.name, shop.address, shop.barberName, shop.barberEmail]
                .filter(Boolean)
                .some((value) => String(value).toLowerCase().includes(search)),
        );
    }, [shops, query]);
    const filteredAppointments = useMemo(() => {
        const search = query.trim().toLowerCase();
        return appointments.filter((appointment) =>
            !search ||
            [appointment.customerName, appointment.customerPhone, appointment.shopName, appointment.status]
                .filter(Boolean)
                .some((value) => String(value).toLowerCase().includes(search)),
        );
    }, [appointments, query]);

    const logout = () => {
        localStorage.removeItem('jwt_token');
        localStorage.removeItem('user_role');
        localStorage.removeItem('shop_id');
        navigate('/');
    };

    const tabs = [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard },
        { id: 'shops', label: 'Barbershops', icon: Store, count: shops.length },
        { id: 'barbers', label: 'Barbers', icon: Scissors, count: barbers.length },
        { id: 'appointments', label: 'Appointments', icon: Calendar, count: appointments.length },
    ];

    if (loading) {
        return <AdminState message="Gathering your platform overview…" />;
    }

    return (
        <div className="dashboard-page admin-dashboard">
            <aside className="dashboard-sidebar">
                <a className="dashboard-brand" href="/">
                    <span><Scissors size={19} /></span>
                    <strong>BARBER<span>LINK</span></strong>
                </a>
                <div className="sidebar-shop-card">
                    <div className="sidebar-shop-avatar admin-avatar"><LayoutDashboard size={18} /></div>
                    <div><strong>Platform admin</strong><span><span className="online-dot" />Administrator</span></div>
                </div>
                <p className="sidebar-label">PLATFORM</p>
                <nav className="dashboard-nav" aria-label="Admin dashboard">
                    {tabs.map(({ id, label, icon: Icon, count }) => (
                        <button key={id} className={activeTab === id ? 'active' : ''} onClick={() => { setActiveTab(id); setQuery(''); }}>
                            <Icon size={17} /><span>{label}</span>{count !== undefined && <b>{count}</b>}
                        </button>
                    ))}
                </nav>
                <div className="sidebar-bottom">
                    <button className="dashboard-nav-home" onClick={() => navigate('/')}><LayoutDashboard size={17} /> View booking site</button>
                    <button className="dashboard-logout" onClick={logout}><LogOut size={17} /> Sign out</button>
                </div>
            </aside>

            <main className="dashboard-main">
                <header className="dashboard-topbar">
                    <div className="dashboard-breadcrumb">Platform <span>/</span> {tabs.find((tab) => tab.id === activeTab)?.label}</div>
                    <div className="dashboard-top-user">
                        <div className="top-user-avatar admin-avatar"><LayoutDashboard size={17} /></div>
                        <div><strong>Administrator</strong><span>Platform admin</span></div>
                    </div>
                </header>

                <div className="dashboard-content">
                    <div className="dashboard-title-row">
                        <div>
                            <p className="dashboard-eyebrow">BARBERLINK · PLATFORM</p>
                            <h1>{activeTab === 'overview' ? 'The whole picture.' : tabs.find((tab) => tab.id === activeTab)?.label}</h1>
                            <p className="dashboard-subtitle">A clear view of your growing barbershop community.</p>
                        </div>
                        {activeTab !== 'overview' && (
                            <label className="admin-search">
                                <Search size={16} />
                                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${activeTab}…`} aria-label={`Search ${activeTab}`} />
                                {query && <button type="button" aria-label="Clear search" onClick={() => setQuery('')}><X size={15} /></button>}
                            </label>
                        )}
                    </div>

                    {error && (
                        <div className="dashboard-flash is-error" role="alert">
                            <AlertCircle size={17} /><span>{error}</span>
                            <button onClick={() => window.location.reload()} aria-label="Reload platform data"><ArrowUpRight size={15} /></button>
                        </div>
                    )}

                    <section className="dashboard-stat-grid admin-stat-grid">
                        <AdminStat label="Registered barbers" value={stats?.totalBarbers ?? barbers.length} icon={Scissors} tone="gold" />
                        <AdminStat label="Active barbershops" value={stats?.totalShops ?? shops.length} icon={Store} tone="blue" />
                        <AdminStat label="Appointments booked" value={stats?.totalAppointments ?? appointments.length} icon={Calendar} tone="violet" />
                        <AdminStat label="Completed visits" value={appointments.filter((appointment) => appointment.status === 'COMPLETED').length} icon={CircleCheck} tone="green" />
                    </section>

                    {activeTab === 'overview' && (
                        <div className="admin-overview-grid">
                            <section className="dashboard-card admin-overview-card">
                                <div className="dashboard-card-header">
                                    <div><h2>Latest appointments</h2><p>Recent activity across every shop.</p></div>
                                    <button className="dashboard-text-button" onClick={() => setActiveTab('appointments')}>All appointments <ArrowUpRight size={15} /></button>
                                </div>
                                {appointments.length === 0 ? (
                                    <AdminEmpty message="Appointments will appear here as customers book." />
                                ) : (
                                    <div className="admin-recent-list">
                                        {[...appointments].sort((a, b) => `${b.appointmentDate}T${b.startTime}`.localeCompare(`${a.appointmentDate}T${a.startTime}`)).slice(0, 6).map((appointment) => (
                                            <div className="admin-recent-item" key={appointment.id}>
                                                <span className="client-avatar">{(appointment.customerName || 'C').charAt(0).toUpperCase()}</span>
                                                <div className="admin-recent-main"><strong>{appointment.customerName}</strong><small>{appointment.shopName} · {appointment.appointmentDate}</small></div>
                                                <div className="admin-recent-price"><strong>{currency(appointment.totalPrice)}</strong><AdminStatus status={appointment.status} /></div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </section>
                            <section className="dashboard-card admin-overview-card">
                                <div className="dashboard-card-header"><div><h2>Barbershops</h2><p>Businesses on the platform.</p></div></div>
                                {shops.length === 0 ? (
                                    <AdminEmpty message="New barbershops will show here." />
                                ) : (
                                    <div className="admin-recent-list">
                                        {shops.slice(0, 6).map((shop) => (
                                            <div className="admin-recent-item" key={shop.id}>
                                                <span className="shop-avatar"><Store size={17} /></span>
                                                <div className="admin-recent-main"><strong>{shop.name}</strong><small>{shop.address || shop.barberName || 'Shop profile'}</small></div>
                                                <button className="icon-quiet" onClick={() => { setActiveTab('shops'); setQuery(shop.name); }} aria-label={`View ${shop.name}`}><ArrowUpRight size={15} /></button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </section>
                        </div>
                    )}

                    {activeTab === 'shops' && (
                        <section className="dashboard-card">
                            <div className="dashboard-card-header"><div><h2>Registered barbershops</h2><p>Shop profiles and their owners.</p></div><span className="service-count">{filteredShops.length} found</span></div>
                            <div className="admin-table-wrap">
                                <table className="admin-table">
                                    <thead><tr><th>BARBERSHOP</th><th>OWNER</th><th>CONTACT</th><th>LOCATION</th><th>BOOKING PAGE</th></tr></thead>
                                    <tbody>{filteredShops.map((shop) => (
                                        <tr key={shop.id}>
                                            <td><div className="client-cell"><span className="shop-avatar"><Store size={16} /></span><span><strong>{shop.name}</strong><small>{shop.description || 'No description'}</small></span></div></td>
                                            <td><strong>{shop.barberName}</strong><small className="table-secondary">{shop.barberEmail}</small></td>
                                            <td>{shop.phone || '—'}</td>
                                            <td>{shop.address || '—'}</td>
                                            <td>{shop.slug ? <a className="admin-slug" href={`/book/${shop.id}`}>Open profile <ArrowUpRight size={13} /></a> : '—'}</td>
                                        </tr>
                                    ))}</tbody>
                                </table>
                            </div>
                            {filteredShops.length === 0 && <AdminEmpty message="No barbershops match your search." />}
                        </section>
                    )}

                    {activeTab === 'barbers' && (
                        <section className="dashboard-card">
                            <div className="dashboard-card-header"><div><h2>Barber accounts</h2><p>Registered professionals and their shop pages.</p></div><span className="service-count">{filteredBarbers.length} found</span></div>
                            <div className="admin-table-wrap">
                                <table className="admin-table">
                                    <thead><tr><th>BARBER</th><th>BARBERSHOP</th><th>EMAIL</th><th>PHONE</th><th>PROFILE</th></tr></thead>
                                    <tbody>{filteredBarbers.map((barber) => {
                                        const barberShop = shops.find((shop) => shop.slug === barber.shopSlug);
                                        return (
                                            <tr key={barber.id}>
                                                <td><div className="client-cell"><span className="client-avatar">{(barber.name || 'B').charAt(0).toUpperCase()}</span><strong>{barber.name}</strong></div></td>
                                                <td>{barber.shopName || 'No shop listed'}</td>
                                                <td>{barber.email}</td>
                                                <td>{barber.phone || '—'}</td>
                                                <td>{barberShop?.id
                                                    ? <a className="admin-slug" href={`/book/${barberShop.id}`}>View shop <ArrowUpRight size={13} /></a>
                                                    : '—'}</td>
                                            </tr>
                                        );
                                    })}</tbody>
                                </table>
                            </div>
                            {filteredBarbers.length === 0 && <AdminEmpty message="No barbers match your search." />}
                        </section>
                    )}

                    {activeTab === 'appointments' && (
                        <section className="dashboard-card">
                            <div className="dashboard-card-header"><div><h2>All appointments</h2><p>Bookings across every registered barbershop.</p></div><span className="service-count">{filteredAppointments.length} found</span></div>
                            <div className="admin-table-wrap">
                                <table className="admin-table">
                                    <thead><tr><th>CLIENT</th><th>BARBERSHOP</th><th>DATE &amp; TIME</th><th>GUESTS</th><th>TOTAL</th><th>STATUS</th></tr></thead>
                                    <tbody>{filteredAppointments.map((appointment) => (
                                        <tr key={appointment.id}>
                                            <td><div className="client-cell"><span className="client-avatar">{(appointment.customerName || 'C').charAt(0).toUpperCase()}</span><span><strong>{appointment.customerName}</strong><small>{appointment.customerPhone}</small></span></div></td>
                                            <td>{appointment.shopName}</td>
                                            <td><strong>{appointment.appointmentDate}</strong><small className="table-secondary">{String(appointment.startTime).slice(0, 5)} – {String(appointment.endTime).slice(0, 5)}</small></td>
                                            <td>{(appointment.adultCount || 0) + (appointment.childCount || 0)}</td>
                                            <td>{currency(appointment.totalPrice)}</td>
                                            <td><AdminStatus status={appointment.status} /></td>
                                        </tr>
                                    ))}</tbody>
                                </table>
                            </div>
                            {filteredAppointments.length === 0 && <AdminEmpty message="No appointments match your search." />}
                        </section>
                    )}
                    <footer className="dashboard-footer">© {currentYear} BarberLink <span>Platform administration</span></footer>
                </div>
            </main>
        </div>
    );
}

function AdminStat({ label, value, icon: Icon, tone }) {
    return <article className="dashboard-stat"><span className={`stat-icon ${tone}`}><Icon size={18} /></span><div className="stat-copy"><span>{label}</span><strong>{value}</strong></div><span className="stat-trend"><ArrowUpRight size={14} /></span></article>;
}

function AdminStatus({ status }) {
    return <span className={`status-badge status-${String(status || '').toLowerCase()}`}>{status}</span>;
}

function AdminEmpty({ message }) {
    return <div className="dashboard-empty"><span><Users size={22} /></span><h3>No results yet</h3><p>{message}</p></div>;
}

function AdminState({ message }) {
    return <main className="dashboard-state"><AlertCircle size={35} /><p>{message}</p></main>;
}
