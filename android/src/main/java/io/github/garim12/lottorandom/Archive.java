package io.github.garim12.lottorandom;

import android.content.Context;
import org.json.*;

final class Archive {
    static final String ALERTS="alertLog", PICKS="savedPicks";
    static synchronized String read(Context c,String key) {
        return RefreshJob.prefs(c).getString(key,"[]");
    }
    static synchronized void clear(Context c,String key) {
        RefreshJob.prefs(c).edit().remove(key).apply();
    }
    static synchronized boolean append(Context c,String key,String type,String text) {
        try {
            JSONArray previous=new JSONArray(read(c,key));
            JSONArray rows=new JSONArray();
            rows.put(new JSONObject().put("time",System.currentTimeMillis()).put("type",type).put("text",text));
            for(int i=0;i<previous.length() && rows.length()<100;i++){
                JSONObject item=previous.getJSONObject(i);
                if(PICKS.equals(key) && item.getString("text").equals(text) && item.getString("type").equals(type))continue;
                rows.put(item);
            }
            RefreshJob.prefs(c).edit().putString(key,rows.toString()).apply();
            return true;
        }catch(JSONException ignored){return false;}
    }
}
