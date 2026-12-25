package io.github.garim12.lottorandom;

import android.content.*;
import android.net.Uri;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;

/** Opens an official product page in the browser's in-app tab, with the planned numbers below it. */
final class Official {
    // Custom Tabs protocol keys. The browser keeps the page, sign-in and purchase; the app sees none of them.
    private static final String TAB = "android.support.customtabs.extra.";
    static String lines(boolean lotto,String codes) {
        if (codes == null || !codes.isEmpty() && !codes.matches(lotto ? "\\d{12}(,\\d{12}){0,4}" : "[1-5]\\d{6}(,[1-5]\\d{6}){0,4}"))
            throw new IllegalArgumentException();
        if (codes.isEmpty()) return "";
        StringBuilder out = new StringBuilder();
        char row = 'A';
        for (String code : codes.split(",")) {
            if (out.length() > 0) out.append('\n');
            if (lotto) out.append(row++).append(' ').append(code.replaceAll("(..)"," $1"));
            else out.append(code.charAt(0)).append("\uC870 ").append(code.substring(1));
        }
        return out.toString();
    }
    static Intent intent(Context c,String game,String lotto,String pension) {
        if (!"lotto".equals(game) && !"pension".equals(game)) throw new IllegalArgumentException();
        String left = lines(true,lotto), right = lines(false,pension);
        Bundle session = new Bundle();
        session.putBinder(TAB+"SESSION",null);
        Intent tab = new Intent(Intent.ACTION_VIEW,Uri.parse("https://www.dhlottery.co.kr/"+("lotto".equals(game)?"lt645":"pt720")+"/intro"))
                .putExtras(session).putExtra(TAB+"TOOLBAR_COLOR",0xff064e3b);
        // An app that claims the site's links could not sell tickets and would receive the numbers, so name the browser.
        android.content.pm.PackageManager pm = c.getPackageManager();
        ComponentName browser = new Intent(Intent.ACTION_VIEW,Uri.parse("https://")).addCategory(Intent.CATEGORY_BROWSABLE).resolveActivity(pm);
        if (browser == null || tab.setPackage(browser.getPackageName()).resolveActivity(pm) == null) return tab.setPackage(null);
        if (left.isEmpty() && right.isEmpty()) return tab;
        RemoteViews strip = new RemoteViews(c.getPackageName(),R.layout.official);
        android.content.res.Configuration screen = c.getResources().getConfiguration();
        // Follow the font setting until five rows pass the strip height Chrome shows (measured at about 116dp; the
        // documented 56dp cannot hold five readable rows) or a row would wrap: 56dp of spacing and up to 16 em of text.
        float size = Math.min(Math.min(16*screen.fontScale,17),(screen.screenWidthDp-56)/16f);
        column(strip,R.id.strip_lotto,left,size);
        column(strip,R.id.strip_pension,right,size);
        return tab.putExtra(TAB+"EXTRA_REMOTEVIEWS",strip);
    }
    private static void column(RemoteViews strip,int id,String text,float size) {
        strip.setViewVisibility(id,text.isEmpty()?View.GONE:View.VISIBLE);
        strip.setTextViewText(id,text);
        strip.setTextViewTextSize(id,TypedValue.COMPLEX_UNIT_DIP,size);
    }
}
