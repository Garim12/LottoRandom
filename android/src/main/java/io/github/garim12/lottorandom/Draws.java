package io.github.garim12.lottorandom;

import org.json.*;
import java.time.*;
import java.util.*;

final class Draws {
    static final String[] GAMES = {"lotto", "pension"};
    private final JSONObject data;
    Draws(String text, Draws previous) throws JSONException {
        data = new JSONObject(text);
        for (String game : GAMES) {
            JSONObject history = data.getJSONObject(game);
            JSONArray rows = rows(game);
            boolean lotto = game.equals("lotto");
            require(history.getString("source").equals("https://www.dhlottery.co.kr/" + (lotto ? "lt645" : "pt720") + "/result"));
            Instant time = Instant.parse(history.getString("retrievedAt"));
            require(rows.length() >= 101 && rows.length() <= 10000);
            if (previous != null) {
                require(rows.length() >= previous.rows(game).length());
                require(!time.isBefore(Instant.parse(previous.data.getJSONObject(game).getString("retrievedAt"))));
            }
            JSONObject report = data.getJSONObject("reports").getJSONObject(game);
            int rounds = rows.length() - 100;
            require(report.getInt("end") == rows.length() && report.getInt("start") == 101 &&
                    report.getInt("rounds") == rounds && report.getInt("samples") == 5);
            String[] strategies = "random frequency ranges similarity ml gap pattern fibonacci sum custom ensemble bayes monte recent adaptive".split(" ");
            JSONArray results = report.getJSONArray("results");
            require(results.length() == strategies.length);
            for (String key : new String[]{"ml","frequency","gap","fibonacci"})
                integer(report.getJSONObject("weights").get(key), key.equals("ml") ? 1 : 0, 10);
            for (int i=0; i<strategies.length; i++) {
                JSONObject r = results.getJSONObject(i);
                require(r.getString("id").equals(strategies[i]) && r.get("significant") instanceof Boolean);
                for (String k : new String[]{"mean","margin","delta"}) require(r.get(k) instanceof Number);
                JSONArray trend = r.getJSONArray("trend"), ranks = r.getJSONArray("ranks");
                require(trend.length() == (rounds+24)/25 && ranks.length() == 9);
                for (int t=0; t<trend.length(); t++) require(trend.get(t) instanceof Number);
                int total = 0;
                for (int t=0; t<9; t++) total += integer(ranks.get(t),0,5*rounds);
                require(total == 5*rounds);
            }
            LocalDate last = LocalDate.MIN;
            for (int i=0; i<rows.length(); i++) {
                JSONObject row = rows.getJSONObject(i);
                LocalDate date = LocalDate.parse(row.getString("date"));
                require(date.isAfter(last));
                last = date;
                integer(row.get("round"), i+1, i+1);
                if (lotto) {
                    Set<Long> seen = new HashSet<>();
                    seen.add(integer(row.get("bonus"),1,45));
                    JSONArray nums = row.getJSONArray("numbers"), prizes = row.getJSONArray("prizes");
                    require(nums.length() == 6 && prizes.length() == 5);
                    for (int j=0; j<6; j++) require(seen.add(integer(nums.get(j),1,45)));
                    for (int j=0; j<5; j++) integer(prizes.get(j),0,1000000000000L);
                } else {
                    integer(row.get("group"),1,5);
                    require(row.get("number") instanceof String && row.getString("number").matches("[0-9]{6}") &&
                        row.get("bonus") instanceof String && row.getString("bonus").matches("[0-9]{6}") &&
                        !row.getString("number").equals(row.getString("bonus")));
                }
            }
        }
    }
    static void require(boolean ok) throws JSONException {
        if (!ok) throw new JSONException("Invalid result");
    }
    private static long integer(Object value, long min, long max) throws JSONException {
        require(value instanceof Number);
        Number n = (Number) value;
        require(n.doubleValue() == n.longValue() && n.longValue() >= min && n.longValue() <= max);
        return n.longValue();
    }
    JSONArray rows(String game) throws JSONException { return data.getJSONObject(game).getJSONArray("draws"); }
    static String label(String game) { return game.equals("lotto") ? "로또" : "연금복권"; }
    static String numbers(JSONObject row) throws JSONException {
        if (row.has("numbers")) return row.getJSONArray("numbers").join(" ") + " + " + row.getInt("bonus");
        return row.getInt("group")+"조 "+row.getString("number")+" · 보너스 "+row.getString("bonus");
    }
    static boolean wins(JSONObject row, String code) throws JSONException {
        if (!row.has("numbers"))
            return code.endsWith(row.getString("number").substring(5)) || code.substring(1).equals(row.getString("bonus"));
        int matches = 0;
        for (int i=0; i<6; i++) {
            int number = Integer.parseInt(code.substring(2*i, 2*i+2));
            for (int j=0; j<6; j++) if (row.getJSONArray("numbers").getInt(j) == number) matches++;
        }
        return matches >= 3;
    }
    int latestWin(String game,int after,JSONArray tickets) throws JSONException {
        JSONArray rows=rows(game);
        int latest=0;
        for(int i=0;i<tickets.length();i++) {
            JSONArray t=tickets.getJSONArray(i);
            int round=t.getInt(1);
            if(game.equals(t.getString(0)) && round>Math.max(latest,after) && round<=rows.length() &&
                wins(rows.getJSONObject(round-1),t.getString(2))) latest=round;
        }
        return latest;
    }
    int countWins(String game, int after, JSONArray tickets) throws JSONException {
        JSONArray rows = rows(game);
        int count = 0;
        for (int i=0; i<tickets.length(); i++) {
            JSONArray ticket = tickets.getJSONArray(i);
            int round = ticket.getInt(1);
            if (game.equals(ticket.getString(0)) && round > after && round <= rows.length() &&
                    wins(rows.getJSONObject(round-1),ticket.getString(2))) count++;
        }
        return count;
    }
}
