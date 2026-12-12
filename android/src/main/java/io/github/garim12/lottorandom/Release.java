package io.github.garim12.lottorandom;

import org.json.*;

final class Release {
    final String version, url, digest;
    private Release(String version, String url, String digest) {
        this.version = version;
        this.url = url;
        this.digest = digest;
    }
    static Release parse(String json, String current) throws JSONException {
        JSONObject release = new JSONObject(json);
        String tag = release.getString("tag_name");
        Draws.require(!release.getBoolean("draft") && !release.getBoolean("prerelease")
            && tag.matches("v[0-9]{1,6}[.][0-9]{1,6}[.][0-9]{1,6}"));
        String[] a = tag.substring(1).split("[.]"), b = current.split("[.]");
        int cmp = 0;
        for (int i=0; i<3 && cmp==0; i++) cmp = Integer.compare(Integer.parseInt(a[i]), Integer.parseInt(b[i]));
        if (cmp <= 0) return null;
        String url = "https://github.com/Garim12/LottoRandom/releases/download/"+tag+"/LottoRandom-"+tag+".apk";
        JSONArray assets = release.getJSONArray("assets");
        for (int i=0; i<assets.length(); i++) {
            JSONObject file = assets.getJSONObject(i);
            if (url.equals(file.getString("browser_download_url"))) {
                String digest = file.getString("digest");
                Draws.require(digest.matches("sha256:[a-f0-9]{64}"));
                return new Release(tag.substring(1),url,digest.substring(7));
            }
        }
        throw new JSONException("No APK");
    }
}
