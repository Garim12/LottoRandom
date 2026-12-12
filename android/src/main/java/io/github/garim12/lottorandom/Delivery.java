package io.github.garim12.lottorandom;

import java.time.*;

final class Delivery {
    static boolean valid(String value) {
        return value != null && (value.isEmpty() || value.matches("([01][0-9]|2[0-3]):[0-5][0-9]"));
    }
    // An empty preference means immediate delivery. Keep a due instant across retries.
    static long due(String value,long now,ZoneId zone) {
        if (value.isEmpty()) return now;
        ZonedDateTime local = Instant.ofEpochMilli(now).atZone(zone);
        LocalTime time = LocalTime.parse(value);
        ZonedDateTime target = local.toLocalDate().atTime(time).atZone(zone);
        if (target.toInstant().toEpochMilli() + 60000 <= now)
            target = local.toLocalDate().plusDays(1).atTime(time).atZone(zone);
        return target.toInstant().toEpochMilli();
    }
}
