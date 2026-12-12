package io.github.garim12.lottorandom;

import org.json.*;
import org.junit.Test;
import java.nio.file.*;
import static org.junit.Assert.*;

public class DrawsTest {
    final String json = new String(Files.readAllBytes(Paths.get("../dist/results-v1.json")), java.nio.charset.StandardCharsets.UTF_8);
    final Draws draws = new Draws(json,null);
    public DrawsTest() throws Exception {}
    @Test public void matching() throws Exception {
        JSONObject row = draws.rows("lotto").getJSONObject(1252);
        assertTrue(Draws.wins(row,"061216203241"));
        assertTrue(Draws.wins(row,"010203061216"));
        assertFalse(Draws.wins(row,"010203040612"));
        row = draws.rows("pension").getJSONObject(344);
        assertTrue(Draws.wins(row,"1682465"));
        assertTrue(Draws.wins(row,"1000002"));
        assertFalse(Draws.wins(row,"1000001"));
    }
    @Test public void onlyNewResults() throws Exception {
        JSONArray tickets = new JSONArray("[['lotto',1253,'061216203241'],['pension',345,'4408182'],['pension',9999,'4408182']]");
        assertEquals(1,draws.countWins("lotto",1252,tickets));
        assertEquals(0,draws.countWins("lotto",1253,tickets));
        assertEquals(1,draws.countWins("pension",344,tickets));
        assertEquals(0,draws.countWins("pension",345,tickets));
    }
    @Test public void invalidSnapshot() throws Exception {
        JSONObject data = new JSONObject(json);
        data.getJSONObject("lotto").getJSONArray("draws").getJSONObject(1252).put("bonus",6);
        assertThrows(JSONException.class,() -> new Draws(data.toString(),draws));
        data.getJSONObject("lotto").getJSONArray("draws").getJSONObject(1252).put("bonus",18);
        data.getJSONObject("pension").put("retrievedAt","2020-01-01T00:00:00Z");
        assertThrows(JSONException.class,() -> new Draws(data.toString(),draws));
    }
    @Test public void acceptsCanonicalNewerReleaseOnly() throws Exception {
        String meta = "{'tag_name':'v1.10.0','draft':false,'prerelease':false,'assets':[{'browser_download_url':"+
             "'https://github.com/Garim12/LottoRandom/releases/download/v1.10.0/LottoRandom-v1.10.0.apk','digest':'sha256:"+"a".repeat(64)+"'}]}";
        assertEquals("1.10.0",Release.parse(meta,"1.9.9").version);
        assertNull(Release.parse(meta,"1.10.0"));
        assertNull(Release.parse(meta,"2.0.0"));
        assertThrows(JSONException.class,() -> Release.parse(meta.replace("github.com","other.test"),"1.0.0"));
        assertThrows(JSONException.class,() -> Release.parse(meta.replace("sha256","sha1"),"1.0.0"));
    }
}
