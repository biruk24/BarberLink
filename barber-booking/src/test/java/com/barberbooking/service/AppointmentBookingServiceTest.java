package com.barberbooking.service;

import com.barberbooking.dto.AppointmentRequest;
import com.barberbooking.dto.AppointmentResponse;
import com.barberbooking.model.Appointment;
import com.barberbooking.model.AppointmentService;
import com.barberbooking.model.AppointmentServiceId;
import com.barberbooking.model.BarberShop;
import com.barberbooking.model.Service;
import com.barberbooking.model.WorkingHour;
import com.barberbooking.repository.AppointmentRepository;
import com.barberbooking.repository.AppointmentServiceRepository;
import com.barberbooking.repository.BarberShopRepository;
import com.barberbooking.repository.ServiceRepository;
import com.barberbooking.repository.WorkingHourRepository;
import jakarta.persistence.EntityManager;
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
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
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

    @Mock
    private EntityManager entityManager;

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
                entityManager,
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

    @Test
    void booksAppointmentWithoutReloadingNewServiceLinks() {
        LocalDate bookingDate = LocalDate.now(BUSINESS_ZONE).plusDays(1);
        Clock businessClock = Clock.fixed(
                bookingDate.atTime(8, 0).atZone(BUSINESS_ZONE).toInstant(),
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
        WorkingHour hours = new WorkingHour();
        hours.setDayOfWeek(bookingDate.getDayOfWeek().name());
        hours.setOpeningTime(LocalTime.of(9, 0));
        hours.setClosingTime(LocalTime.of(17, 0));
        hours.setClosed(false);

        AppointmentRequest request = new AppointmentRequest();
        request.setCustomerName("Test Customer");
        request.setCustomerPhone("0912345678");
        request.setAppointmentDate(bookingDate);
        request.setStartTime(LocalTime.of(9, 0));
        request.setAdultCount(1);
        request.setChildCount(0);
        request.setAdultServiceIds(List.of(5L));
        request.setChildServiceIds(List.of());

        when(barberShopRepository.findByIdForUpdate(12L))
                .thenReturn(Optional.of(shop));
        when(serviceRepository.findAllById(List.of(5L)))
                .thenReturn(List.of(haircut));
        when(workingHourRepository.findByBarberShopIdAndDayOfWeek(
                12L,
                bookingDate.getDayOfWeek().name()))
                .thenReturn(Optional.of(hours));
        when(appointmentRepository
                .findByBarberShopIdAndAppointmentDateAndStatusNot(
                        12L,
                        bookingDate,
                        "CANCELLED"))
                .thenReturn(List.of());
        when(appointmentRepository.save(any()))
                .thenAnswer(invocation -> {
                    Appointment appointment = invocation.getArgument(0);
                    appointment.setId(99L);
                    return appointment;
                });

        AppointmentBookingService service = new AppointmentBookingService(
                appointmentRepository,
                appointmentServiceRepository,
                barberShopRepository,
                serviceRepository,
                workingHourRepository,
                entityManager,
                businessClock
        );

        AppointmentResponse response = service.book(12L, request);

        assertEquals(99L, response.getId());
        assertEquals(new BigDecimal("200.00"), response.getTotalPrice());
        assertEquals(List.of(5L), response.getAdultServiceIds());
        assertEquals(List.of(), response.getChildServiceIds());
        verify(entityManager).persist(any(AppointmentService.class));
        verifyNoInteractions(appointmentServiceRepository);
    }
}
