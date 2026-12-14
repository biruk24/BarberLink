import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
    AlertCircle,
    ArrowLeft,
    ArrowRight,
    Calendar,
    Check,
    CheckCircle2,
    Clock,
    Loader2,
    MapPin,
    Minus,
    Phone,
    Plus,
    Scissors,
    ShieldCheck,
    Sparkles,
    Star,
    User,
    Users,
} from 'lucide-react';

import api from './api';
import shopImageUrl from './shopImageUrl';
import './BookingPage.css';

const formatPrice = (price) => `${Number(price || 0).toLocaleString()} ETB`;

const normalizeServiceName = (name) => {
    const normalized = String(name || '').trim().toLowerCase().replace(/’/g, "'");
    return normalized === "men's haircut" ? 'haircut' : normalized;
};

const localDateString = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const getErrorMessage = (error, fallback) => {
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
        return 'The server took too long to respond. Please try again; it may be waking after inactivity.';
    }

    return error.response?.data?.message ||
        error.response?.data?.detail ||
        error.response?.data?.error ||
        error.message ||
        fallback;
};

const getAvailabilityErrorMessage = (error) => {
    const message = getErrorMessage(
        error,
        'We could not check available times. Try again.',
    );
    const missingHours = message.match(
        /^Working hours (?:not found|not configured) for ([A-Z]+)$/i,
    );

    if (missingHours) {
        const day = missingHours[1].toLowerCase();
        return `This shop has not set its hours for ${day[0].toUpperCase()}${day.slice(1)} yet. Please contact the shop owner.`;
    }

    return message;
};

function Counter({ label, value, onChange, icon: Icon }) {
    return (
        <div className="booking-counter">
            <div className="counter-label">
                <Icon size={17} />
                <span>{label}</span>
            </div>
            <div className="counter-controls">
                <button
                    type="button"
                    aria-label={`Remove one ${label.toLowerCase()}`}
                    disabled={value <= 0}
                    onClick={() => onChange(Math.max(0, value - 1))}
                >
                    <Minus size={15} />
                </button>
                <output aria-label={`${label} count`}>{value}</output>
                <button
                    type="button"
                    aria-label={`Add one ${label.toLowerCase()}`}
                    disabled={value >= 20}
                    onClick={() => onChange(Math.min(20, value + 1))}
                >
                    <Plus size={15} />
                </button>
            </div>
        </div>
    );
}

export default function BookingPage() {
    const { shopId } = useParams();
    const navigate = useNavigate();
    const [today] = useState(() => new Date());
    const [shop, setShop] = useState(null);
    const [services, setServices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [pageError, setPageError] = useState('');

    const [adultCount, setAdultCount] = useState(1);
    const [childCount, setChildCount] = useState(0);
    const [adultServiceIds, setAdultServiceIds] = useState([]);
    const [childServiceIds, setChildServiceIds] = useState([]);
    const [bookingDate, setBookingDate] = useState('');
    const [availableSlots, setAvailableSlots] = useState([]);
    const [selectedTime, setSelectedTime] = useState('');
    const [loadingSlots, setLoadingSlots] = useState(false);
    const [availabilityError, setAvailabilityError] = useState('');

    const [customerName, setCustomerName] = useState('');
    const [customerPhone, setCustomerPhone] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [bookingError, setBookingError] = useState('');
    const [confirmation, setConfirmation] = useState(null);

    useEffect(() => {
        let cancelled = false;

        async function loadShop() {
            setLoading(true);
            setPageError('');

            try {
                const [shopResponse, servicesResponse] = await Promise.all([
                    api.get(`/shops/${shopId}`),
                    api.get(`/shops/${shopId}/services`),
                ]);
                if (cancelled) return;

                setShop(shopResponse.data);
                setServices(Array.isArray(servicesResponse.data) ? servicesResponse.data : []);
            } catch (error) {
                if (!cancelled) {
                    setPageError(getErrorMessage(error, 'Unable to load this barbershop.'));
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        if (shopId) loadShop();
        return () => {
            cancelled = true;
        };
    }, [shopId]);

    const eligibleAdultServices = useMemo(
        () =>
            services.filter((service) =>
                ['haircut', 'beard trim'].includes(
                    normalizeServiceName(service.name),
                ),
            ),
        [services],
    );
    const eligibleChildServices = useMemo(
        () =>
            services.filter(
                (service) => normalizeServiceName(service.name) === 'haircut',
            ),
        [services],
    );

    const selectedAdultServices = eligibleAdultServices.filter((service) =>
        adultServiceIds.includes(service.id),
    );
    const selectedChildServices = eligibleChildServices.filter((service) =>
        childServiceIds.includes(service.id),
    );
    const adultComboSelected =
        selectedAdultServices.some(
            (service) => normalizeServiceName(service.name) === 'haircut',
        ) &&
        selectedAdultServices.some(
            (service) => normalizeServiceName(service.name) === 'beard trim',
        );
    const total = useMemo(
        () =>
            (adultComboSelected
                ? 700 * adultCount
                : selectedAdultServices.reduce(
                    (sum, service) => sum + Number(service.adultPrice || 0) * adultCount,
                    0,
                )) +
            selectedChildServices.reduce(
                (sum, service) => sum + Number(service.childPrice || 0) * childCount,
                0,
            ),
        [adultComboSelected, adultCount, childCount, selectedAdultServices, selectedChildServices],
    );

    const readyForAvailability =
        Boolean(bookingDate) &&
        adultCount + childCount > 0 &&
        (adultCount === 0 || adultServiceIds.length > 0) &&
        (childCount === 0 || childServiceIds.length > 0);

    useEffect(() => {
        let cancelled = false;

        async function loadAvailability() {
            if (!readyForAvailability) {
                setAvailableSlots([]);
                setSelectedTime('');
                setAvailabilityError('');
                setLoadingSlots(false);
                return;
            }

            setLoadingSlots(true);
            setAvailabilityError('');
            setAvailableSlots([]);
            setSelectedTime('');

            const params = new URLSearchParams();
            params.set('date', bookingDate);
            params.set('adultCount', String(adultCount));
            params.set('childCount', String(childCount));
            if (adultCount > 0) {
                adultServiceIds.forEach((id) => params.append('adultServiceIds', String(id)));
            }
            if (childCount > 0) {
                childServiceIds.forEach((id) => params.append('childServiceIds', String(id)));
            }

            try {
                const response = await api.get(
                    `/shops/${shopId}/availability?${params.toString()}`,
                );
                if (!cancelled) {
                    setAvailableSlots(response.data?.availableSlots || []);
                }
            } catch (error) {
                if (!cancelled) {
                    setAvailabilityError(getAvailabilityErrorMessage(error));
                }
            } finally {
                if (!cancelled) setLoadingSlots(false);
            }
        }

        loadAvailability();
        return () => {
            cancelled = true;
        };
    }, [
        adultCount,
        adultServiceIds,
        bookingDate,
        childCount,
        childServiceIds,
        readyForAvailability,
        shopId,
    ]);

    const toggleService = (id, type) => {
        setBookingError('');
        setConfirmation(null);
        const setSelected = type === 'adult' ? setAdultServiceIds : setChildServiceIds;
        setSelected((selected) =>
            selected.includes(id)
                ? selected.filter((serviceId) => serviceId !== id)
                : [...selected, id],
        );
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setBookingError('');

        if (!readyForAvailability || !selectedTime) {
            setBookingError('Choose a service, date and available time before booking.');
            return;
        }

        setSubmitting(true);
        try {
            const response = await api.post(`/shops/${shopId}/appointments`, {
                customerName: customerName.trim(),
                customerPhone: customerPhone.trim(),
                appointmentDate: bookingDate,
                startTime: selectedTime,
                adultCount,
                childCount,
                adultServiceIds: adultCount > 0 ? adultServiceIds : [],
                childServiceIds: childCount > 0 ? childServiceIds : [],
            });
            setConfirmation(response.data);
        } catch (error) {
            setBookingError(getErrorMessage(error, 'Your booking could not be completed. Please try again.'));
        } finally {
            setSubmitting(false);
        }
    };

    const shopName = shop?.name || 'Your barbershop';
    const shopAddress = shop?.address || 'Address not provided';
    const minimumDate = localDateString(today);

    if (loading) {
        return (
            <main className="booking-state">
                <Loader2 className="booking-spinner" size={34} />
                <p>Getting the chair ready…</p>
            </main>
        );
    }

    if (pageError || !shop) {
        return (
            <main className="booking-state">
                <AlertCircle size={38} />
                <h1>We couldn't open this shop</h1>
                <p>{pageError || 'This barbershop could not be found.'}</p>
                <button className="booking-primary-button" onClick={() => navigate('/')}>
                    Back to barbershops <ArrowRight size={17} />
                </button>
            </main>
        );
    }

    return (
        <div className="booking-page">
            <header className="booking-topbar">
                <button className="booking-back" onClick={() => navigate('/')}>
                    <ArrowLeft size={17} />
                    <span>All barbershops</span>
                </button>
                <a className="booking-wordmark" href="/" aria-label="BarberLink home">
                    <span className="wordmark-icon"><Scissors size={18} /></span>
                    <span>BARBER<span className="wordmark-gold">LINK</span></span>
                </a>
                <div className="booking-secure"><ShieldCheck size={16} /> Easy, secure booking</div>
            </header>

            <main className="booking-main">
                <section className="shop-hero">
                    <div
                        className="shop-hero-image"
                        style={shop?.hasImage
                            ? { backgroundImage: `url("${shopImageUrl(shop.id)}")` }
                            : undefined}
                    />
                    <div className="shop-hero-content">
                        <div className="shop-kicker"><span /> YOUR NEXT GREAT CUT STARTS HERE</div>
                        <h1>{shopName}</h1>
                        <p>{shop.description || 'A little time for yourself. A fresh cut that feels like you.'}</p>
                        <div className="shop-meta">
                            <span><MapPin size={15} />{shopAddress}</span>
                            {shop.phone && <span><Phone size={15} />{shop.phone}</span>}
                        </div>
                    </div>
                    <div className="shop-hero-mark"><Scissors size={48} strokeWidth={1.2} /></div>
                </section>

                {confirmation ? (
                    <section className="booking-confirmation" role="status">
                        <div className="confirmation-icon"><CheckCircle2 size={35} /></div>
                        <p className="booking-eyebrow">YOU'RE ALL SET</p>
                        <h2>Your seat is reserved.</h2>
                        <p className="confirmation-copy">
                            Your appointment at <strong>{shopName}</strong> has been booked.
                        </p>
                        <div className="confirmation-details">
                            <div><span>Booking reference</span><strong>#{confirmation.id}</strong></div>
                            <div><span>Date &amp; time</span><strong>{confirmation.appointmentDate} · {confirmation.startTime}</strong></div>
                            <div><span>Total</span><strong>{formatPrice(confirmation.totalPrice)}</strong></div>
                        </div>
                        <p className="confirmation-note">Keep your booking reference handy. We look forward to seeing you.</p>
                        <button className="booking-primary-button" onClick={() => navigate('/')}>
                            Explore more shops <ArrowRight size={17} />
                        </button>
                    </section>
                ) : (
                    <form className="booking-layout" onSubmit={handleSubmit}>
                        <div className="booking-form-column">
                            <section className="booking-panel">
                                <div className="panel-heading">
                                    <div className="step-number">01</div>
                                    <div>
                                        <p className="booking-eyebrow">MAKE IT YOURS</p>
                                        <h2>Choose your services</h2>
                                    </div>
                                    <Scissors className="panel-heading-icon" size={22} />
                                </div>

                                <div className="guest-counters">
                                    <Counter label="Adults" value={adultCount} onChange={(value) => {
                                        setAdultCount(value);
                                        if (value === 0) setAdultServiceIds([]);
                                        setConfirmation(null);
                                    }} icon={User} />
                                    <Counter label="Children" value={childCount} onChange={(value) => {
                                        setChildCount(value);
                                        if (value === 0) setChildServiceIds([]);
                                        setConfirmation(null);
                                    }} icon={Users} />
                                </div>

                                {adultCount > 0 && (
                                    <ServicePicker
                                        title="For adults"
                                        hint="Choose a cut, beard trim, or both. The combo is 700 ETB."
                                        services={eligibleAdultServices}
                                        selectedIds={adultServiceIds}
                                        priceKey="adultPrice"
                                        onToggle={(id) => toggleService(id, 'adult')}
                                    />
                                )}
                                {childCount > 0 && (
                                    <ServicePicker
                                        title="For children"
                                        hint="A fresh haircut for the little ones."
                                        services={eligibleChildServices}
                                        selectedIds={childServiceIds}
                                        priceKey="childPrice"
                                        onToggle={(id) => toggleService(id, 'child')}
                                    />
                                )}
                                {adultCount === 0 && childCount === 0 && (
                                    <p className="inline-hint">Add at least one guest to choose services.</p>
                                )}
                            </section>

                            <section className="booking-panel">
                                <div className="panel-heading">
                                    <div className="step-number">02</div>
                                    <div>
                                        <p className="booking-eyebrow">PICK YOUR MOMENT</p>
                                        <h2>Date &amp; time</h2>
                                    </div>
                                    <Calendar className="panel-heading-icon" size={22} />
                                </div>

                                <label className="booking-field date-field">
                                    <span>Appointment date</span>
                                    <input
                                        type="date"
                                        value={bookingDate}
                                        min={minimumDate}
                                        onChange={(event) => {
                                            setBookingDate(event.target.value);
                                            setBookingError('');
                                        }}
                                        required
                                    />
                                </label>

                                {bookingDate && (
                                    <div className="availability-panel">
                                        <div className="availability-heading">
                                            <div>
                                                <span className="availability-label">AVAILABLE TIMES</span>
                                                <p>Choose a time that works for you.</p>
                                            </div>
                                            {loadingSlots && <Loader2 className="booking-spinner" size={19} />}
                                        </div>
                                        {!readyForAvailability ? (
                                            <div className="inline-hint">
                                                Select services for each guest to see available times.
                                            </div>
                                        ) : availabilityError ? (
                                            <div className="inline-error"><AlertCircle size={16} />{availabilityError}</div>
                                        ) : loadingSlots ? (
                                            <p className="slot-message">Finding your open chairs…</p>
                                        ) : availableSlots.length ? (
                                            <div className="time-grid">
                                                {availableSlots.map((time) => (
                                                    <button
                                                        key={time}
                                                        type="button"
                                                        className={`time-chip ${selectedTime === time ? 'is-selected' : ''}`}
                                                        onClick={() => {
                                                            setSelectedTime(time);
                                                            setBookingError('');
                                                        }}
                                                    >
                                                        {selectedTime === time && <Check size={14} />}
                                                        {time.slice(0, 5)}
                                                    </button>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="slot-message">
                                                No open times for this date. Try another day.
                                            </div>
                                        )}
                                    </div>
                                )}
                            </section>

                            <section className="booking-panel">
                                <div className="panel-heading">
                                    <div className="step-number">03</div>
                                    <div>
                                        <p className="booking-eyebrow">JUST THE DETAILS</p>
                                        <h2>Who’s coming in?</h2>
                                    </div>
                                    <User className="panel-heading-icon" size={22} />
                                </div>
                                <div className="customer-fields">
                                    <label className="booking-field">
                                        <span>Your name</span>
                                        <input
                                            type="text"
                                            maxLength={100}
                                            autoComplete="name"
                                            placeholder="e.g. Abebe Kebede"
                                            value={customerName}
                                            onChange={(event) => setCustomerName(event.target.value)}
                                            required
                                        />
                                    </label>
                                    <label className="booking-field">
                                        <span>Phone number</span>
                                        <input
                                            type="tel"
                                            autoComplete="tel"
                                            placeholder="09XXXXXXXX or +251..."
                                            pattern="(09[0-9]{8}|07[0-9]{8}|[+]251[79][0-9]{8})"
                                            title="Use a valid Ethiopian number: 09XXXXXXXX, 07XXXXXXXX, or +251XXXXXXXXX."
                                            value={customerPhone}
                                            onChange={(event) => setCustomerPhone(event.target.value)}
                                            required
                                        />
                                    </label>
                                </div>
                                {bookingError && (
                                    <div className="booking-error" role="alert">
                                        <AlertCircle size={17} />
                                        <span>{bookingError}</span>
                                    </div>
                                )}
                            </section>
                        </div>

                        <aside className="booking-summary">
                            <div className="summary-top">
                                <div className="summary-shop-icon"><Scissors size={20} /></div>
                                <div>
                                    <span className="booking-eyebrow">YOUR APPOINTMENT</span>
                                    <h2>Looking sharp.</h2>
                                </div>
                            </div>
                            <div className="summary-shop-name">{shopName}</div>
                            <div className="summary-location"><MapPin size={15} />{shopAddress}</div>
                            <div className="summary-divider" />

                            <div className="summary-line">
                                <span><Calendar size={15} />Date</span>
                                <strong>{bookingDate || 'Choose a date'}</strong>
                            </div>
                            <div className="summary-line">
                                <span><Clock size={15} />Time</span>
                                <strong>{selectedTime ? selectedTime.slice(0, 5) : 'Choose a time'}</strong>
                            </div>
                            <div className="summary-line">
                                <span><Users size={15} />Guests</span>
                                <strong>{adultCount + childCount || 'Add guests'}</strong>
                            </div>

                            <div className="summary-divider" />
                            <div className="summary-services">
                                {adultComboSelected ? (
                                    <div className="summary-service" key="adult-combo">
                                        <span>Haircut + beard combo <small>× {adultCount} adult{adultCount === 1 ? '' : 's'}</small></span>
                                        <strong>{formatPrice(700 * adultCount)}</strong>
                                    </div>
                                ) : selectedAdultServices.map((service) => (
                                    <div className="summary-service" key={`adult-${service.id}`}>
                                        <span>{service.name} <small>× {adultCount} adult{adultCount === 1 ? '' : 's'}</small></span>
                                        <strong>{formatPrice(Number(service.adultPrice || 0) * adultCount)}</strong>
                                    </div>
                                ))}
                                {selectedChildServices.map((service) => (
                                    <div className="summary-service" key={`child-${service.id}`}>
                                        <span>{service.name} <small>× {childCount} child{childCount === 1 ? '' : 'ren'}</small></span>
                                        <strong>{formatPrice(Number(service.childPrice || 0) * childCount)}</strong>
                                    </div>
                                ))}
                                {selectedAdultServices.length + selectedChildServices.length === 0 && (
                                    <p className="summary-empty">Your selected services will appear here.</p>
                                )}
                            </div>
                            <div className="summary-divider" />
                            <div className="summary-total">
                                <span>Estimated total</span>
                                <strong>{formatPrice(total)}</strong>
                            </div>
                            <p className="summary-disclaimer">Final price is confirmed by the barbershop.</p>

                            <button
                                className="booking-primary-button summary-submit"
                                type="submit"
                                disabled={submitting || loadingSlots || !readyForAvailability || !selectedTime}
                            >
                                {submitting ? (
                                    <><Loader2 className="booking-spinner" size={18} /> Booking…</>
                                ) : (
                                    <>Confirm appointment <ArrowRight size={17} /></>
                                )}
                            </button>
                            <div className="summary-trust"><ShieldCheck size={15} />No payment required now</div>
                            <div className="summary-note">
                                <Sparkles size={16} />
                                <span>Great style. No waiting around.</span>
                            </div>
                        </aside>
                    </form>
                )}
            </main>

            <footer className="booking-footer">
                <span>© {today.getFullYear()} BarberLink</span>
                <span><Star size={13} fill="currentColor" /> A better kind of barbershop visit</span>
            </footer>
        </div>
    );
}

function ServicePicker({ title, hint, services, selectedIds, priceKey, onToggle }) {
    return (
        <div className="service-picker">
            <div className="service-picker-heading">
                <div>
                    <h3>{title}</h3>
                    <p>{hint}</p>
                </div>
                <span>{selectedIds.length} selected</span>
            </div>
            {services.length === 0 ? (
                <div className="no-services">
                    <AlertCircle size={16} />
                    <span>This shop hasn’t added bookable services for this guest type yet.</span>
                </div>
            ) : (
                <div className="service-options">
                    {services.map((service) => {
                        const selected = selectedIds.includes(service.id);
                        return (
                            <button
                                className={`service-option ${selected ? 'is-selected' : ''}`}
                                key={service.id}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => onToggle(service.id)}
                            >
                                <span className="service-check">
                                    {selected ? <Check size={14} /> : <Scissors size={14} />}
                                </span>
                                <span className="service-option-copy">
                                    <strong>{service.name}</strong>
                                    <small>
                                        <Clock size={12} /> {service.durationMinutes || '—'} min
                                    </small>
                                </span>
                                <span className="service-price">{formatPrice(service[priceKey])}</span>
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
