package io.github.garim12.lottorandom;

import org.junit.Test;
import static org.junit.Assert.*;

public class OfficialTest {
    @Test public void showsUpToFiveGamesPerProduct() {
        assertEquals("A  01 02 03 04 05 06\nB  07 08 09 10 11 45",Official.lines(true,"010203040506,070809101145"));
        assertEquals("1\uC870 001234\n5\uC870 999999",Official.lines(false,"1001234,5999999"));
        assertEquals(5,Official.lines(true,"010203040506,010203040506,010203040506,010203040506,010203040506").split("\n").length);
        assertEquals("",Official.lines(true,""));
    }
    @Test public void rejectsAnythingButPlannedNumbers() {
        for (String bad : new String[]{null,"0102030405","010203040506,","1001234","010203040506\n<b>",
                "010203040506,010203040506,010203040506,010203040506,010203040506,010203040506"})
            assertThrows(IllegalArgumentException.class,() -> Official.lines(true,bad));
        for (String bad : new String[]{"6001234","0001234","100123","1001234,1001234,1001234,1001234,1001234,1001234"})
            assertThrows(IllegalArgumentException.class,() -> Official.lines(false,bad));
    }
}
