package com.example.Railway_Ticket_Booking.DTO;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class TicketBookingRequestDto {

    @JsonProperty("userId")
    private Long userId;

    @JsonProperty("trainId")
    private Long trainId;

    private String passengerName;
    private int age;
    private LocalDate startDate;
}