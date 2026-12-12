package io.github.garim12.lottorandom;

import org.junit.Test;
import java.time.*;
import static org.junit.Assert.*;

public class DeliveryTest {
    private static final ZoneId KST = ZoneId.of("Asia/Seoul");
    private static long at(String value) {
        return LocalDateTime.parse("2026-12-"+value).atZone(KST).toInstant().toEpochMilli();
    }
    @Test public void immediateAndSameMinute() {
        long now = at("12T22:17:35");
        assertEquals(now,Delivery.due("",now,KST));
        assertTrue(Delivery.due("22:17",now,KST)<=now);
    }
    @Test public void sameOrNextDay() {
        long now = at("12T21:44:00");
        assertEquals(at("12T22:00:00"),Delivery.due("22:00",now,KST));
        assertEquals(at("13T09:00:00"),Delivery.due("09:00",now,KST));
    }
    @Test public void onlyAcceptsLocalTimesOrImmediate() {
        assertTrue(Delivery.valid(""));
        assertTrue(Delivery.valid("00:00"));
        assertTrue(Delivery.valid("23:59"));
        assertFalse(Delivery.valid("24:00"));
        assertFalse(Delivery.valid("12:61"));
        assertFalse(Delivery.valid(null));
    }
}
