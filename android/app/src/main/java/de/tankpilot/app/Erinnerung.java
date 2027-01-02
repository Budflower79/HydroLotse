package de.tankpilot.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Erinnerungen als Meldung des Handys, auch bei geschlossener App.
 * Die Seite rechnet die Meldungen im Voraus aus und übergibt sie über die Brücke. Hier werden sie nur
 * aufgehoben und gezeigt. Es ist immer nur der nächste Wecker gestellt. Er ist bewusst ungenau
 * (setAndAllowWhileIdle), das braucht keine Wecker-Berechtigung; Android darf ihn etwas später auslösen.
 * Alles bleibt auf dem Gerät, Internet braucht das nicht.
 */
public class Erinnerung extends BroadcastReceiver {

    static final String ZIEL = "ziel";
    private static final String KANAL = "aufgaben";
    private static final String SPEICHER = "erinnerungen", LISTE = "liste";
    private static final String WECKER = "de.tankpilot.app.ERINNERUNG", PROBE = "de.tankpilot.app.ERINNERUNG_PROBE";
    // War das Handy zur Uhrzeit aus, kommt die Meldung nach dem Einschalten noch, wenn sie höchstens so alt ist.
    private static final long NACHHOLEN = 12 * 3600_000L;

    @Override
    public void onReceive(Context c, Intent intent) {
        String was = intent == null ? null : intent.getAction();
        if (PROBE.equals(was)) {
            zeigen(c, 2, "Probe-Meldung", "So meldet sich die App, wenn etwas ansteht.");
            return;
        }
        // Wecker, Neustart des Handys oder neue Fassung der App: Wecker überleben die letzten beiden nicht
        if (WECKER.equals(was) || Intent.ACTION_BOOT_COMPLETED.equals(was) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(was)) verarbeiten(c);
    }

    static synchronized void setzen(Context c, String liste) {
        try {
            JSONArray sauber = new JSONArray(liste); // Unbrauchbares lässt den alten Stand stehen
            speicher(c).edit().putString(LISTE, sauber.toString()).commit();
        } catch (Exception e) {
            return;
        }
        stellen(c, lesen(c));
    }

    static void probe(Context c) {
        wecker(c).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + 60_000L, absicht(c, PROBE));
    }

    static boolean erlaubt(Context c) {
        NotificationManager m = c.getSystemService(NotificationManager.class);
        kanal(m);
        NotificationChannel k = m.getNotificationChannel(KANAL);
        return m.areNotificationsEnabled() && k != null && k.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    /** Fälliges zeigen (nur das Neueste), Vergangenes wegräumen, den nächsten Wecker stellen. */
    private static synchronized void verarbeiten(Context c) {
        JSONArray alle = lesen(c), rest = new JSONArray();
        long jetzt = System.currentTimeMillis();
        JSONObject dran = null;
        for (int i = 0; i < alle.length(); i++) {
            JSONObject x = alle.optJSONObject(i);
            if (x == null) continue;
            long zeit = x.optLong("zeit");
            if (zeit > jetzt) rest.put(x);
            else if (jetzt - zeit <= NACHHOLEN && (dran == null || zeit > dran.optLong("zeit"))) dran = x;
        }
        speicher(c).edit().putString(LISTE, rest.toString()).commit();
        if (dran != null) zeigen(c, 1, dran.optString("titel"), dran.optString("text"));
        stellen(c, rest);
    }

    private static void stellen(Context c, JSONArray liste) {
        long naechste = Long.MAX_VALUE;
        for (int i = 0; i < liste.length(); i++) {
            JSONObject x = liste.optJSONObject(i);
            if (x != null && x.optLong("zeit") > 0) naechste = Math.min(naechste, x.optLong("zeit"));
        }
        PendingIntent p = absicht(c, WECKER);
        if (naechste == Long.MAX_VALUE) wecker(c).cancel(p);
        else wecker(c).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, naechste, p);
    }

    private static void zeigen(Context c, int nummer, String titel, String text) {
        if (!erlaubt(c)) return;
        Intent auf = new Intent(c, MainActivity.class).putExtra(ZIEL, "aufgaben")
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent tippen = PendingIntent.getActivity(c, 0, auf, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        // Auf dem Sperrbildschirm stehen keine Tank- und Sortennamen, wenn das Handy private Inhalte verbirgt
        Notification offen = new Notification.Builder(c, KANAL).setSmallIcon(R.drawable.ic_erinnerung)
                .setContentTitle("Es steht etwas an").build();
        Notification n = new Notification.Builder(c, KANAL).setSmallIcon(R.drawable.ic_erinnerung)
                .setContentTitle(titel).setContentText(text).setStyle(new Notification.BigTextStyle().bigText(text))
                .setContentIntent(tippen).setAutoCancel(true).setCategory(Notification.CATEGORY_REMINDER)
                .setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(offen).build();
        c.getSystemService(NotificationManager.class).notify(nummer, n);
    }

    private static void kanal(NotificationManager m) {
        NotificationChannel k = new NotificationChannel(KANAL, "Aufgaben", NotificationManager.IMPORTANCE_DEFAULT);
        k.setDescription("Einmal am Tag, wenn etwas ansteht");
        k.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        m.createNotificationChannel(k);
    }

    private static PendingIntent absicht(Context c, String was) {
        return PendingIntent.getBroadcast(c, 0, new Intent(c, Erinnerung.class).setAction(was),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static AlarmManager wecker(Context c) {
        return c.getSystemService(AlarmManager.class);
    }

    private static SharedPreferences speicher(Context c) {
        return c.getSharedPreferences(SPEICHER, Context.MODE_PRIVATE);
    }

    private static JSONArray lesen(Context c) {
        try {
            return new JSONArray(speicher(c).getString(LISTE, "[]"));
        } catch (Exception e) {
            return new JSONArray();
        }
    }
}
