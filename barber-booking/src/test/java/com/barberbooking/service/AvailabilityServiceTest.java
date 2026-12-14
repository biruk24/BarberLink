package com.barberbooking.service;

import com.barberbooking.dto.AvailabilityResponse;
import com.barberbooking.model.BarberShop;
import com.barberbooking.model.Service;
import com.barberbooking.model.WorkingHour;
import com.barberbooking.repository.AppointmentRepository;
import com.barberbooking.repository.BarberShopRepository;
import com.barberbooking.repository.ServiceRepository;
import com.barberbooking.repository.WorkingHourRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AvailabilityServiceTest {

    private static final ZoneId BUSINESS_ZONE =
            ZoneId.of("Africa/Addis_Ababa");

    @Mock
    private BarberShopRepository barberShopRepository;

    @Mock
    private ServiceRepository serviceRepository;

    @Mock
    private WorkingHourRepository workingHourRepository;

    @Mock
    private AppointmentRepository appointmentRepository;

    @Test
    void filtersSameDaySlotsUsingTheBusinessTimezone() {
        LocalDate bookingDate = LocalDate.now(BUSINESS_ZONE)
                .plusYears(1)
                .with(TemporalAdjusters.nextOrSame(DayOfWeek.MONDAY));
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
        WorkingHour hours = new WorkingHour();
        hours.setDayOfWeek("MONDAY");
        hours.setOpeningTime(LocalTime.of(9, 0));
        hours.setClosingTime(LocalTime.of(15, 0));
        hours.setClosed(false);

        when(barberShopRepository.findById(12L))
                .thenReturn(Optional.of(shop));
        when(serviceRepository.findAllById(List.of(5L)))
                .thenReturn(List.of(haircut));
        when(workingHourRepository.findByBarberShopIdAndDayOfWeek(
                12L,
                "MONDAY"
        )).thenReturn(Optional.of(hours));
        when(appointmentRepository
                .findByBarberShopIdAndAppointmentDateAndStatusNot(
                        12L,
                        bookingDate,
                        "CANCELLED"
                )).thenReturn(List.of());

        AvailabilityService service = new AvailabilityService(
                barberShopRepository,
                serviceRepository,
                workingHourRepository,
                appointmentRepository,
                businessClock
        );

        AvailabilityResponse response = service.getAvailability(
                12L,
                bookingDate,
                List.of(5L),
                List.of(),
                1,
                0
        );

        assertEquals(
                List.of("13:30", "14:00", "14:30"),
                response.getAvailableSlots()
        );
    }
}
