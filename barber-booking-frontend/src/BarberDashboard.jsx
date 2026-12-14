import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    AlertCircle,
    ArrowUpRight,
    Calendar,
    Check,
    CheckCircle2,
    Clock,
    LayoutDashboard,
    LogOut,
    MapPin,
    Pencil,
    Plus,
    Scissors,
    Settings2,
    Store,
    Trash2,
    Upload,
    Users,
    X,
} from 'lucide-react';

import api from './api';
import shopImageUrl from './shopImageUrl';
import './Dashboard.css';

const WEEKDAYS = [
    'MONDAY',
    'TUESDAY',
    'WEDNESDAY',
    'THURSDAY',
    'FRIDAY',
    'SATURDAY',
    'SUNDAY',
];

const blankService = {
    name: 'Haircut',
    description: '',
    durationMinutes: '30',
    adultPrice: '',
    childPrice: '0',
};

const apiError = (error) => {
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
        return 'The request timed out. Check your connection and try again.';
    }

    return error.response?.data?.message ||
        error.response?.data?.detail ||
        error.response?.data?.error ||
        error.message ||
        'Something went wrong. Please try again.';
};

const currency = (amount) =>
    `${Number(amount || 0).toLocaleString()} ETB`;

const dayHours = (day) => ({
    dayOfWeek: day,
    openingTime: '09:00',
    closingTime: '18:00',
    closed: false,
});

export default function BarberDashboard() {
    const navigate = useNavigate();
    const shopId = localStorage.getItem('shop_id');
    const [todayKey] = useState(() => {
        const date = new Date();
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    });
    const [currentYear] = useState(() => new Date().getFullYear());
    const [activeTab, setActiveTab] = useState('appointments');
    const [shop, setShop] = useState(null);
    const [shopForm, setShopForm] = useState({
        name: '',
        description: '',
        phone: '',
        address: '',
    });
    const [appointments, setAppointments] = useState([]);
    const [services, setServices] = useState([]);
    const [hours, setHours] = useState(WEEKDAYS.map(dayHours));
    const [loading, setLoading] = useState(true);
    const [pageError, setPageError] = useState('');
    const [notice, setNotice] = useState('');
    const [actionError, setActionError] = useState('');
    const [busyAction, setBusyAction] = useState('');
    const [dateFilter, setDateFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [serviceFormOpen, setServiceFormOpen] = useState(false);
    const [editingServiceId, setEditingServiceId] = useState(null);
    const [serviceForm, setServiceForm] = useState(blankService);
    const [savingService, setSavingService] = useState(false);
    const [savingShop, setSavingShop] = useState(false);
    const [uploadingImage, setUploadingImage] = useState(false);
    const [imageVersion, setImageVersion] = useState(0);
    const [savingDay, setSavingDay] = useState('');

    useEffect(() => {
        let cancelled = false;

        async function loadDashboard() {
            if (!shopId) return;

            try {
                const [shopResponse, appointmentResponse, serviceResponse, hoursResponse] =
                    await Promise.all([
                        api.get(`/shops/${shopId}`),
                        api.get(`/shops/${shopId}/appointments`),
                        api.get(`/shops/${shopId}/services`),
                        api.get(`/shops/${shopId}/working-hours`),
                    ]);

                if (cancelled) return;
                setShop(shopResponse.data);
                setShopForm({
                    name: shopResponse.data.name || '',
                    description: shopResponse.data.description || '',
                    phone: shopResponse.data.phone || '',
                    address: shopResponse.data.address || '',
                });
                setAppointments(appointmentResponse.data || []);
                setServices(serviceResponse.data || []);

                const savedHours = new Map(
                    (hoursResponse.data || []).map((entry) => [entry.dayOfWeek, entry]),
                );
                setHours(
                    WEEKDAYS.map((day) => {
                        const saved = savedHours.get(day);
                        return {
                            ...dayHours(day),
                            ...(saved || {}),
                            openingTime: String(saved?.openingTime || '09:00').slice(0, 5),
                            closingTime: String(saved?.closingTime || '18:00').slice(0, 5),
                            closed: Boolean(saved?.closed ?? saved?.isClosed),
                        };
                    }),
                );
            } catch (error) {
                if (!cancelled) setPageError(apiError(error));
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        loadDashboard();
        return () => {
            cancelled = true;
        };
    }, [shopId]);

    const visibleAppointments = useMemo(
        () =>
            appointments
                .filter((appointment) =>
                    statusFilter === 'ALL' || appointment.status === statusFilter,
                )
                .filter((appointment) =>
                    !dateFilter || appointment.appointmentDate === dateFilter,
                )
                .sort((a, b) =>
                    `${a.appointmentDate}T${a.startTime}`.localeCompare(
                        `${b.appointmentDate}T${b.startTime}`,
                    ),
                ),
        [appointments, dateFilter, statusFilter],
    );

    const todayAppointments = appointments.filter(
        (appointment) =>
            appointment.appointmentDate === todayKey &&
            appointment.status !== 'CANCELLED',
    );
    const pendingAppointments = appointments.filter(
        (appointment) => appointment.status === 'PENDING',
    );
    const completedAppointments = appointments.filter(
        (appointment) => appointment.status === 'COMPLETED',
    );

    const showNotice = (message) => {
        setNotice(message);
        setActionError('');
        window.setTimeout(() => setNotice(''), 3500);
    };

    const updateAppointment = async (appointment, action) => {
        const key = `${appointment.id}-${action}`;
        setBusyAction(key);
        setActionError('');
        setNotice('');
        try {
            const response = await api.patch(
                `/shops/${shopId}/appointments/${appointment.id}/${action}`,
            );
            setAppointments((current) =>
                current.map((item) => item.id === appointment.id ? response.data : item),
            );
            showNotice({
                confirm: 'Appointment confirmed.',
                complete: 'Appointment marked complete.',
                cancel: 'Appointment cancelled.',
            }[action]);
        } catch (error) {
            setActionError(apiError(error));
        } finally {
            setBusyAction('');
        }
    };

    const openServiceForm = (service = null) => {
        setEditingServiceId(service?.id ?? null);
        setServiceForm(service
            ? {
                name: service.name || 'Haircut',
                description: service.description || '',
                durationMinutes: String(service.durationMinutes || 30),
                adultPrice: String(service.adultPrice ?? ''),
                childPrice: String(service.childPrice ?? '0'),
            }
            : blankService);
        setServiceFormOpen(true);
        setActionError('');
    };

    const saveService = async (event) => {
        event.preventDefault();
        setSavingService(true);
        setActionError('');
        const payload = {
            ...serviceForm,
            durationMinutes: Number(serviceForm.durationMinutes),
            adultPrice: Number(serviceForm.adultPrice),
            childPrice: Number(serviceForm.childPrice),
        };

        try {
            if (editingServiceId) {
                const response = await api.put(
                    `/shops/${shopId}/services/${editingServiceId}`,
                    payload,
                );
                setServices((current) =>
                    current.map((service) =>
                        service.id === editingServiceId ? response.data : service,
                    ),
                );
                showNotice('Service updated.');
            } else {
                const response = await api.post(`/shops/${shopId}/services`, payload);
                setServices((current) => [...current, response.data]);
                showNotice('Service added to your menu.');
            }
            setServiceFormOpen(false);
        } catch (error) {
            setActionError(apiError(error));
        } finally {
            setSavingService(false);
        }
    };

    const removeService = async (service) => {
        if (!window.confirm(`Remove ${service.name} from your menu?`)) return;
        setActionError('');
        try {
            await api.delete(`/shops/${shopId}/services/${service.id}`);
            setServices((current) => current.filter((item) => item.id !== service.id));
            showNotice('Service removed.');
        } catch (error) {
            setActionError(apiError(error));
        }
    };

    const updateHour = (day, key, value) => {
        setHours((current) =>
            current.map((entry) =>
                entry.dayOfWeek === day ? { ...entry, [key]: value } : entry,
            ),
        );
    };

    const saveHours = async (entry) => {
        setSavingDay(entry.dayOfWeek);
        setActionError('');
        try {
            const response = await api.post(`/shops/${shopId}/working-hours`, {
                dayOfWeek: entry.dayOfWeek,
                openingTime: entry.openingTime,
                closingTime: entry.closingTime,
                closed: entry.closed,
            });
            setHours((current) =>
                current.map((day) =>
                    day.dayOfWeek === entry.dayOfWeek
                        ? { ...entry, ...response.data, closed: Boolean(response.data?.closed ?? response.data?.isClosed) }
                        : day,
                ),
            );
            showNotice(`${entry.dayOfWeek[0]}${entry.dayOfWeek.slice(1).toLowerCase()} hours saved.`);
        } catch (error) {
            setActionError(apiError(error));
        } finally {
            setSavingDay('');
        }
    };

    const saveShopProfile = async (event) => {
        event.preventDefault();
        setSavingShop(true);
        setActionError('');

        try {
            const response = await api.put(`/shops/${shopId}`, shopForm);
            setShop(response.data);
            showNotice('Shop profile saved.');
        } catch (error) {
            setActionError(apiError(error));
        } finally {
            setSavingShop(false);
        }
    };

    const uploadShopImage = async (event) => {
        const input = event.currentTarget;
        const file = input.files?.[0];
        if (!file) return;

        if (!['image/jpeg', 'image/png'].includes(file.type)) {
            setActionError('Choose a JPEG or PNG image.');
            input.value = '';
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            setActionError('Shop images must be 2 MB or smaller.');
            input.value = '';
            return;
        }

        const formData = new FormData();
        formData.append('file', file);
        setUploadingImage(true);
        setActionError('');

        try {
            const response = await api.put(
                `/shops/${shopId}/image`,
                formData,
                {
                    headers: { 'Content-Type': 'multipart/form-data' },
                    timeout: 45000,
                },
            );
            setShop(response.data);
            setImageVersion(Date.now());
            showNotice('Shop photo updated.');
        } catch (error) {
            setActionError(apiError(error));
        } finally {
            setUploadingImage(false);
            input.value = '';
        }
    };

    const removeShopImage = async () => {
        setUploadingImage(true);
        setActionError('');

        try {
            const response = await api.delete(`/shops/${shopId}/image`);
            setShop(response.data);
            setImageVersion(Date.now());
            showNotice('Shop photo removed.');
        } catch (error) {
            setActionError(apiError(error));
        } finally {
            setUploadingImage(false);
        }
    };

    const logout = () => {
        localStorage.removeItem('jwt_token');
        localStorage.removeItem('user_role');
        localStorage.removeItem('shop_id');
        navigate('/');
    };

    if (!shopId) {
        return <DashboardState message="This account is not connected to a barbershop yet. Please contact support." onBack={() => navigate('/')} />;
    }

    if (loading) {
        return <DashboardState message="Preparing your shop dashboard…" />;
    }

    if (pageError) {
        return (
            <DashboardState
                message={pageError}
                onBack={() => navigate('/')}
            />
        );
    }

    const tabs = [
        { id: 'appointments', label: 'Appointments', icon: Calendar },
        { id: 'profile', label: 'Shop profile', icon: Store },
        { id: 'services', label: 'Services & pricing', icon: Scissors },
        { id: 'hours', label: 'Opening hours', icon: Clock },
    ];

    return (
        <div className="dashboard-page">
            <aside className="dashboard-sidebar">
                <a className="dashboard-brand" href="/">
                    <span><Scissors size={19} /></span>
                    <strong>BARBER<span>LINK</span></strong>
                </a>
                <div className="sidebar-shop-card">
                    <div className="sidebar-shop-avatar">
                        {shop?.hasImage
                            ? <img src={shopImageUrl(shop.id, imageVersion)} alt="" />
                            : (shop?.name || 'B').charAt(0).toUpperCase()}
                    </div>
                    <div>
                        <strong>{shop?.name || 'My barbershop'}</strong>
                        <span><span className="online-dot" />Shop dashboard</span>
                    </div>
                </div>
                <p className="sidebar-label">WORKSPACE</p>
                <nav className="dashboard-nav" aria-label="Shop dashboard">
                    {tabs.map(({ id, label, icon: Icon }) => (
                        <button
                            key={id}
                            className={activeTab === id ? 'active' : ''}
                            onClick={() => {
                                setActiveTab(id);
                                setActionError('');
                            }}
                        >
                            <Icon size={17} />
                            <span>{label}</span>
                            {id === 'appointments' && pendingAppointments.length > 0 && (
                                <b>{pendingAppointments.length}</b>
                            )}
                        </button>
                    ))}
                </nav>
                <div className="sidebar-bottom">
                    <button className="dashboard-nav-home" onClick={() => navigate('/')}>
                        <LayoutDashboard size={17} /> View booking site
                    </button>
                    <button className="dashboard-logout" onClick={logout}>
                        <LogOut size={17} /> Sign out
                    </button>
                </div>
            </aside>

            <main className="dashboard-main">
                <header className="dashboard-topbar">
                    <div className="dashboard-breadcrumb">Workspace <span>/</span> {tabs.find((tab) => tab.id === activeTab)?.label}</div>
                    <div className="dashboard-top-user">
                        <div className="top-user-avatar">{(shop?.name || 'B').charAt(0).toUpperCase()}</div>
                        <div><strong>{shop?.name || 'Barbershop'}</strong><span>Shop owner</span></div>
                    </div>
                </header>

                <div className="dashboard-content">
                    <div className="dashboard-title-row">
                        <div>
                            <p className="dashboard-eyebrow">YOUR BUSINESS AT A GLANCE</p>
                            <h1>
                                {activeTab === 'appointments'
                                    ? 'Good work starts here.'
                                    : activeTab === 'profile'
                                        ? 'Your shop, your style.'
                                        : activeTab === 'services'
                                            ? 'Your service menu.'
                                            : 'Set your hours.'}
                            </h1>
                            <p className="dashboard-subtitle">
                                {activeTab === 'appointments'
                                    ? 'Keep today running smoothly and give every client your best.'
                                    : activeTab === 'profile'
                                        ? 'Keep your public shop details and photo up to date.'
                                        : activeTab === 'services'
                                            ? 'Shape the services and prices your clients can book online.'
                                            : 'Let clients know when your chair is open.'}
                            </p>
                        </div>
                        {activeTab === 'appointments' && (
                            <button className="dashboard-button dashboard-button-gold" onClick={() => setActiveTab('profile')}>
                                <Settings2 size={16} /> Edit shop profile
                            </button>
                        )}
                        {activeTab === 'services' && (
                            <button className="dashboard-button dashboard-button-gold" onClick={() => openServiceForm()}>
                                <Plus size={17} /> Add a service
                            </button>
                        )}
                    </div>

                    {(notice || actionError) && (
                        <div className={`dashboard-flash ${actionError ? 'is-error' : ''}`} role={actionError ? 'alert' : 'status'}>
                            {actionError ? <AlertCircle size={17} /> : <CheckCircle2 size={17} />}
                            <span>{actionError || notice}</span>
                            <button onClick={() => { setNotice(''); setActionError(''); }} aria-label="Dismiss message"><X size={15} /></button>
                        </div>
                    )}

                    <section className="dashboard-stat-grid">
                        <StatCard label="Today’s bookings" value={todayAppointments.length} icon={Calendar} tone="gold" />
                        <StatCard label="Waiting for you" value={pendingAppointments.length} icon={Clock} tone="violet" />
                        <StatCard label="Services listed" value={services.length} icon={Scissors} tone="blue" />
                        <StatCard label="Completed visits" value={completedAppointments.length} icon={Users} tone="green" />
                    </section>

                    {activeTab === 'profile' && (
                        <section className="dashboard-card">
                            <div className="dashboard-card-header">
                                <div><h2>Public shop profile</h2><p>Customers see these details when they browse and book.</p></div>
                            </div>
                            <div className="shop-profile-grid">
                                <div className="shop-profile-image-card">
                                    <div className="shop-profile-image-preview">
                                        {shop?.hasImage ? (
                                            <img src={shopImageUrl(shop.id, imageVersion)} alt={`${shop.name} shop`} />
                                        ) : (
                                            <div className="shop-profile-image-empty">
                                                <Store size={29} />
                                                <span>No shop photo yet</span>
                                            </div>
                                        )}
                                    </div>
                                    <label className="dashboard-button dashboard-button-gold shop-image-upload">
                                        <Upload size={15} />
                                        {uploadingImage ? 'Uploading…' : shop?.hasImage ? 'Change photo' : 'Upload photo'}
                                        <input
                                            type="file"
                                            accept="image/jpeg,image/png"
                                            onChange={uploadShopImage}
                                            disabled={uploadingImage}
                                        />
                                    </label>
                                    {shop?.hasImage && (
                                        <button
                                            type="button"
                                            className="dashboard-button dashboard-button-quiet"
                                            onClick={removeShopImage}
                                            disabled={uploadingImage}
                                        >
                                            <Trash2 size={14} /> Remove photo
                                        </button>
                                    )}
                                    <p className="shop-image-help">JPEG or PNG · up to 2 MB · max 4096 × 4096 px</p>
                                </div>
                                <form className="shop-profile-form" onSubmit={saveShopProfile}>
                                    <label>
                                        <span>Shop name</span>
                                        <input
                                            value={shopForm.name}
                                            onChange={(event) => setShopForm({ ...shopForm, name: event.target.value })}
                                            maxLength={150}
                                            required
                                        />
                                    </label>
                                    <label>
                                        <span>Description</span>
                                        <textarea
                                            value={shopForm.description}
                                            onChange={(event) => setShopForm({ ...shopForm, description: event.target.value })}
                                            maxLength={1000}
                                            rows="4"
                                        />
                                    </label>
                                    <label>
                                        <span>Phone number</span>
                                        <input
                                            type="tel"
                                            value={shopForm.phone}
                                            onChange={(event) => setShopForm({ ...shopForm, phone: event.target.value })}
                                            maxLength={20}
                                        />
                                    </label>
                                    <label>
                                        <span>Address</span>
                                        <input
                                            value={shopForm.address}
                                            onChange={(event) => setShopForm({ ...shopForm, address: event.target.value })}
                                            maxLength={255}
                                        />
                                    </label>
                                    <div className="shop-profile-actions">
                                        <button className="dashboard-button dashboard-button-gold" disabled={savingShop}>
                                            {savingShop ? 'Saving…' : 'Save shop profile'}
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </section>
                    )}

                    {activeTab === 'appointments' && (
                        <section className="dashboard-card">
                            <div className="dashboard-card-header">
                                <div>
                                    <h2>Appointment schedule</h2>
                                    <p>Review and manage your bookings.</p>
                                </div>
                                <div className="schedule-filters">
                                    <label className="dashboard-select">
                                        <span className="sr-only">Filter by status</span>
                                        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                                            <option value="ALL">All statuses</option>
                                            <option value="PENDING">Pending</option>
                                            <option value="CONFIRMED">Confirmed</option>
                                            <option value="COMPLETED">Completed</option>
                                            <option value="CANCELLED">Cancelled</option>
                                        </select>
                                    </label>
                                    <label className="dashboard-date">
                                        <Calendar size={15} />
                                        <input aria-label="Filter appointments by date" type="date" value={dateFilter} onChange={(event) => setDateFilter(event.target.value)} />
                                    </label>
                                    {dateFilter && <button className="clear-filter" onClick={() => setDateFilter('')}>Clear</button>}
                                </div>
                            </div>
                            {visibleAppointments.length === 0 ? (
                                <EmptyState icon={Calendar} title="Nothing on the schedule" message={dateFilter ? 'No appointments match this date and status.' : 'New customer appointments will appear here.'} />
                            ) : (
                                <div className="appointment-table-wrap">
                                    <table className="appointment-table">
                                        <thead>
                                            <tr><th>CLIENT</th><th>DATE &amp; TIME</th><th>GUESTS</th><th>TOTAL</th><th>STATUS</th><th>ACTIONS</th></tr>
                                        </thead>
                                        <tbody>
                                            {visibleAppointments.map((appointment) => (
                                                <tr key={appointment.id}>
                                                    <td>
                                                        <div className="client-cell">
                                                            <span className="client-avatar">{(appointment.customerName || 'C').charAt(0).toUpperCase()}</span>
                                                            <span><strong>{appointment.customerName}</strong><small>{appointment.customerPhone}</small></span>
                                                        </div>
                                                    </td>
                                                    <td><strong>{appointment.appointmentDate}</strong><small className="table-secondary">{String(appointment.startTime).slice(0, 5)} – {String(appointment.endTime).slice(0, 5)}</small></td>
                                                    <td>{(appointment.adultCount || 0) + (appointment.childCount || 0)}</td>
                                                    <td>{currency(appointment.totalPrice)}</td>
                                                    <td><StatusBadge status={appointment.status} /></td>
                                                    <td>
                                                        <div className="table-actions">
                                                            {appointment.status === 'PENDING' && (
                                                                <button className="action-confirm" disabled={busyAction === `${appointment.id}-confirm`} onClick={() => updateAppointment(appointment, 'confirm')} title="Confirm booking"><Check size={15} /> Confirm</button>
                                                            )}
                                                            {appointment.status === 'CONFIRMED' && (
                                                                <button className="action-complete" disabled={busyAction === `${appointment.id}-complete`} onClick={() => updateAppointment(appointment, 'complete')} title="Mark as complete"><CheckCircle2 size={15} /> Complete</button>
                                                            )}
                                                            {!['CANCELLED', 'COMPLETED'].includes(appointment.status) && (
                                                                <button className="action-cancel" disabled={busyAction === `${appointment.id}-cancel`} onClick={() => updateAppointment(appointment, 'cancel')} title="Cancel booking"><X size={15} /></button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    )}

                    {activeTab === 'services' && (
                        <section className="dashboard-card">
                            <div className="dashboard-card-header">
                                <div><h2>Services &amp; pricing</h2><p>Prices shown to clients when they book.</p></div>
                                <span className="service-count">{services.length} {services.length === 1 ? 'service' : 'services'}</span>
                            </div>
                            {serviceFormOpen && (
                                <form className="service-editor" onSubmit={saveService}>
                                    <div className="service-editor-heading">
                                        <div><h3>{editingServiceId ? 'Edit service' : 'Add a service'}</h3><p>Set the details clients will see.</p></div>
                                        <button type="button" className="icon-quiet" onClick={() => setServiceFormOpen(false)} aria-label="Close service form"><X size={18} /></button>
                                    </div>
                                    <div className="service-form-grid">
                                        <label><span>Service name</span><select value={serviceForm.name} onChange={(event) => setServiceForm({ ...serviceForm, name: event.target.value })}><option>Haircut</option><option>Beard trim</option></select></label>
                                        <label><span>Duration in minutes</span><input type="number" min="1" value={serviceForm.durationMinutes} onChange={(event) => setServiceForm({ ...serviceForm, durationMinutes: event.target.value })} required /></label>
                                        <label><span>Adult price (ETB)</span><input type="number" min="0" step="0.01" value={serviceForm.adultPrice} onChange={(event) => setServiceForm({ ...serviceForm, adultPrice: event.target.value })} required /></label>
                                        <label><span>Child price (ETB)</span><input type="number" min="0" step="0.01" value={serviceForm.childPrice} onChange={(event) => setServiceForm({ ...serviceForm, childPrice: event.target.value })} required /></label>
                                    </div>
                                    <label className="service-description-field"><span>Description <small>(optional)</small></span><textarea rows="2" maxLength="1000" value={serviceForm.description} onChange={(event) => setServiceForm({ ...serviceForm, description: event.target.value })} placeholder="What’s included in this service?" /></label>
                                    <div className="service-editor-actions">
                                        <button type="button" className="dashboard-button dashboard-button-quiet" onClick={() => setServiceFormOpen(false)}>Cancel</button>
                                        <button className="dashboard-button dashboard-button-gold" disabled={savingService}>{savingService ? 'Saving…' : editingServiceId ? 'Save changes' : 'Add service'}</button>
                                    </div>
                                </form>
                            )}
                            {services.length === 0 ? (
                                <EmptyState icon={Scissors} title="Your menu is looking a little light" message="Add your first service to start accepting online bookings." />
                            ) : (
                                <div className="service-menu">
                                    {services.map((service) => (
                                        <article className="service-menu-card" key={service.id}>
                                            <div className="service-menu-icon"><Scissors size={18} /></div>
                                            <div className="service-menu-info">
                                                <h3>{service.name}</h3>
                                                <p>{service.description || 'A quality service, delivered with care.'}</p>
                                                <span><Clock size={13} /> {service.durationMinutes} min</span>
                                            </div>
                                            <div className="service-menu-prices"><span>Adult <strong>{currency(service.adultPrice)}</strong></span><span>Child <strong>{currency(service.childPrice)}</strong></span></div>
                                            <div className="service-menu-actions">
                                                <button className="icon-quiet" onClick={() => openServiceForm(service)} aria-label={`Edit ${service.name}`}><Pencil size={15} /></button>
                                                <button className="icon-quiet danger" onClick={() => removeService(service)} aria-label={`Delete ${service.name}`}><Trash2 size={15} /></button>
                                            </div>
                                        </article>
                                    ))}
                                </div>
                            )}
                        </section>
                    )}

                    {activeTab === 'hours' && (
                        <section className="dashboard-card">
                            <div className="dashboard-card-header">
                                <div><h2>Opening hours</h2><p>Set your weekly schedule. Closed days won’t show any slots.</p></div>
                                <span className="hours-timezone"><MapPin size={14} /> Local time</span>
                            </div>
                            <div className="hours-list">
                                {hours.map((entry) => (
                                    <div className={`hours-row ${entry.closed ? 'is-closed' : ''}`} key={entry.dayOfWeek}>
                                        <strong>{entry.dayOfWeek[0]}{entry.dayOfWeek.slice(1).toLowerCase()}</strong>
                                        <label className="hours-toggle">
                                            <input type="checkbox" checked={!entry.closed} onChange={(event) => updateHour(entry.dayOfWeek, 'closed', !event.target.checked)} />
                                            <span />
                                            <small>{entry.closed ? 'Closed' : 'Open'}</small>
                                        </label>
                                        <div className="hours-time-fields">
                                            <input aria-label={`${entry.dayOfWeek} opening time`} type="time" value={entry.openingTime} disabled={entry.closed} onChange={(event) => updateHour(entry.dayOfWeek, 'openingTime', event.target.value)} />
                                            <span>to</span>
                                            <input aria-label={`${entry.dayOfWeek} closing time`} type="time" value={entry.closingTime} disabled={entry.closed} onChange={(event) => updateHour(entry.dayOfWeek, 'closingTime', event.target.value)} />
                                        </div>
                                        <button className="dashboard-button dashboard-button-quiet hours-save" disabled={savingDay === entry.dayOfWeek || (!entry.closed && entry.openingTime >= entry.closingTime)} onClick={() => saveHours(entry)}>
                                            {savingDay === entry.dayOfWeek ? 'Saving…' : 'Save'}
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}

                    <footer className="dashboard-footer">© {currentYear} BarberLink <span>Made for the craft.</span></footer>
                </div>
            </main>
        </div>
    );
}

function StatCard({ label, value, icon: Icon, tone }) {
    return (
        <article className="dashboard-stat">
            <span className={`stat-icon ${tone}`}><Icon size={18} /></span>
            <div className="stat-copy"><span>{label}</span><strong>{value}</strong></div>
            <span className="stat-trend"><ArrowUpRight size={14} /></span>
        </article>
    );
}

function StatusBadge({ status }) {
    return <span className={`status-badge status-${String(status || '').toLowerCase()}`}>{status}</span>;
}

function EmptyState({ icon: Icon, title, message }) {
    return (
        <div className="dashboard-empty">
            <span><Icon size={22} /></span>
            <h3>{title}</h3>
            <p>{message}</p>
        </div>
    );
}

function DashboardState({ message, onBack }) {
    return (
        <main className="dashboard-state">
            <AlertCircle size={35} />
            <p>{message}</p>
            {onBack && <button className="dashboard-button dashboard-button-gold" onClick={onBack}>Back to home</button>}
        </main>
    );
}
