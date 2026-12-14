package com.barberbooking.service;

import com.barberbooking.dto.AppointmentRequest;
import com.barberbooking.model.BarberShop;
import com.barberbooking.model.Service;
import com.barberbooking.repository.AppointmentRepository;
import com.barberbooking.repository.AppointmentServiceRepository;
import com.barberbooking.repository.BarberShopRepository;
import com.barberbooking.repository.ServiceRepository;
import com.barberbooking.repository.WorkingHourRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AppointmentBookingServiceTest {

    private static final ZoneId BUSINESS_ZONE =
            ZoneId.of("Africa/Addis_Ababa");

    @Mock
    private AppointmentRepository appointmentRepository;

    @Mock
    private AppointmentServiceRepository appointmentServiceRepository;

    @Mock
    private BarberShopRepository barberShopRepository;

    @Mock
    private ServiceRepository serviceRepository;

    @Mock
    private WorkingHourRepository workingHourRepository;

    @Test
    void rejectsSameDayTimesThatHavePassedInTheBusinessTimezone() {
        LocalDate bookingDate = LocalDate.now(BUSINESS_ZONE).plusYears(1);
        Clock businessClock = Clock.fixed(
                bookingDate.atTime(13, 0).atZone(BUSINESS_ZONE).toInstant(),
                BUSINESS_ZONE
        );
        BarberShop shop = new BarberShop();
        shop.setId(12L);
        Service haircut = new Service();
        haircut.setId(5L);
        haircut.setName("Haircut");
        haircut.setDurationMinutes(30);
        haircut.setAdultPrice(new BigDecimal("200.00"));
        haircut.setBarberShop(shop);

        AppointmentRequest request = new AppointmentRequest();
        request.setCustomerName("Test Customer");
        request.setCustomerPhone("0912345678");
        request.setAppointmentDate(bookingDate);
        request.setStartTime(LocalTime.of(12, 30));
        request.setAdultCount(1);
        request.setChildCount(0);
        request.setAdultServiceIds(List.of(5L));
        request.setChildServiceIds(List.of());

        when(barberShopRepository.findByIdForUpdate(12L))
                .thenReturn(Optional.of(shop));
        when(serviceRepository.findAllById(List.of(5L)))
                .thenReturn(List.of(haircut));

        AppointmentBookingService service = new AppointmentBookingService(
                appointmentRepository,
                appointmentServiceRepository,
                barberShopRepository,
                serviceRepository,
                workingHourRepository,
                businessClock
        );

        IllegalArgumentException error = assertThrows(
                IllegalArgumentException.class,
                () -> service.book(12L, request)
        );

        assertEquals(
                "Appointment start time must be in the future",
                error.getMessage()
        );
    }
}
