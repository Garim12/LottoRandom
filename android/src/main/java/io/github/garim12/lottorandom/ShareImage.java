package io.github.garim12.lottorandom;

import android.content.Context;
import android.net.Uri;
import android.util.Base64;
import androidx.core.content.FileProvider;
import java.io.*;

final class ShareImage {
    static Uri save(Context c,String data) throws IOException {
        byte[] png=Base64.decode(data,Base64.DEFAULT);
        byte[] signature={(byte)137,80,78,71,13,10,26,10};
        if(png.length<signature.length) throw new IOException();
        for(int i=0;i<signature.length;i++) if(signature[i]!=png[i]) throw new IOException();
        File dir=new File(c.getCacheDir(),"shared-results");
        if(!dir.isDirectory()&&!dir.mkdirs())throw new IOException();
        File[] old=dir.listFiles();
        if(old!=null)for(File file:old)if(file.lastModified()<System.currentTimeMillis()-86400000L)file.delete();
        File image=File.createTempFile("result-",".png",dir);
        try(FileOutputStream stream=new FileOutputStream(image)){stream.write(png);}
        return FileProvider.getUriForFile(c,c.getPackageName()+".updates",image);
    }
}
