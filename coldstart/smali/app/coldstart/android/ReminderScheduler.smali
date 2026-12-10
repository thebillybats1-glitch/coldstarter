.class public Lapp/coldstart/android/ReminderScheduler;
.super Ljava/lang/Object;

.field public static final CHANNEL_ID:Ljava/lang/String; = "coldstart_pomodoro"
.field public static final TASK_CHANNEL_ID:Ljava/lang/String; = "coldstart_reminders"
.field public static final PREFS_NAME:Ljava/lang/String; = "coldstart_store"
.field public static final KEY_REMINDERS:Ljava/lang/String; = "reminders"
.field public static final KEY_ALARM_COUNT:Ljava/lang/String; = "reminder_alarm_count"
.field public static final KEY_TASK_REMINDERS:Ljava/lang/String; = "task_reminders"
.field public static final KEY_TASK_IDS:Ljava/lang/String; = "task_reminder_ids"
.field public static final REQ_BASE:I = 0x2710
.field public static final REQ_SESSION_END:I = 0x182b9

.method public constructor <init>()V
    .locals 0

    invoke-direct {p0}, Ljava/lang/Object;-><init>()V
    return-void
.end method

.method public static ensureChannel(Landroid/content/Context;)V
    .locals 5

    :try_start
    const-string v0, "notification"
    invoke-virtual {p0, v0}, Landroid/content/Context;->getSystemService(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v0
    check-cast v0, Landroid/app/NotificationManager;
    if-eqz v0, :cond_ret

    const/4 v4, 0x4

    new-instance v1, Landroid/app/NotificationChannel;
    const-string v2, "coldstart_pomodoro"
    const-string v3, "Focus Reminders"
    invoke-direct {v1, v2, v3, v4}, Landroid/app/NotificationChannel;-><init>(Ljava/lang/String;Ljava/lang/CharSequence;I)V

    const-string v2, "Scheduled Pomodoro consistency reminders and session completion alerts"
    invoke-virtual {v1, v2}, Landroid/app/NotificationChannel;->setDescription(Ljava/lang/String;)V

    invoke-virtual {v0, v1}, Landroid/app/NotificationManager;->createNotificationChannel(Landroid/app/NotificationChannel;)V

    new-instance v1, Landroid/app/NotificationChannel;
    const-string v2, "coldstart_reminders"
    const-string v3, "Task Reminders"
    invoke-direct {v1, v2, v3, v4}, Landroid/app/NotificationChannel;-><init>(Ljava/lang/String;Ljava/lang/CharSequence;I)V

    const-string v2, "Interactive to-do reminders with Mark Done and Snooze actions"
    invoke-virtual {v1, v2}, Landroid/app/NotificationChannel;->setDescription(Ljava/lang/String;)V

    const/4 v2, 0x1
    invoke-virtual {v1, v2}, Landroid/app/NotificationChannel;->setLockscreenVisibility(I)V
    invoke-virtual {v1, v2}, Landroid/app/NotificationChannel;->enableVibration(Z)V

    invoke-virtual {v0, v1}, Landroid/app/NotificationManager;->createNotificationChannel(Landroid/app/NotificationChannel;)V
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :catch_all

    :cond_ret
    :catch_all
    return-void
.end method

.method private static scheduleAlarm(Landroid/content/Context;Landroid/app/AlarmManager;JLandroid/app/PendingIntent;)V
    .locals 5

    :try_start_outer
    sget v0, Landroid/os/Build$VERSION;->SDK_INT:I
    const/16 v1, 0x1f
    if-lt v0, v1, :cond_exact

    invoke-virtual {p1}, Landroid/app/AlarmManager;->canScheduleExactAlarms()Z
    move-result v0
    if-eqz v0, :cond_inexact

    :cond_exact
    :try_start_clock
    new-instance v0, Landroid/content/Intent;
    const-class v1, Lapp/coldstart/android/MainActivity;
    invoke-direct {v0, p0, v1}, Landroid/content/Intent;-><init>(Landroid/content/Context;Ljava/lang/Class;)V
    const/high16 v1, 0x34000000
    invoke-virtual {v0, v1}, Landroid/content/Intent;->setFlags(I)Landroid/content/Intent;
    const-string v1, "pomo_open"
    const/4 v2, 0x1
    invoke-virtual {v0, v1, v2}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Z)Landroid/content/Intent;

    const v1, 0x182bc
    const/high16 v2, 0xc000000
    invoke-static {p0, v1, v0, v2}, Landroid/app/PendingIntent;->getActivity(Landroid/content/Context;ILandroid/content/Intent;I)Landroid/app/PendingIntent;
    move-result-object v0

    new-instance v1, Landroid/app/AlarmManager$AlarmClockInfo;
    invoke-direct {v1, p2, p3, v0}, Landroid/app/AlarmManager$AlarmClockInfo;-><init>(JLandroid/app/PendingIntent;)V
    invoke-virtual {p1, v1, p4}, Landroid/app/AlarmManager;->setAlarmClock(Landroid/app/AlarmManager$AlarmClockInfo;Landroid/app/PendingIntent;)V
    return-void
    :try_end_clock
    .catch Ljava/lang/Throwable; {:try_start_clock .. :try_end_clock} :catch_clock

    :catch_clock
    :try_start_exact
    const/4 v0, 0x0
    invoke-virtual {p1, v0, p2, p3, p4}, Landroid/app/AlarmManager;->setExactAndAllowWhileIdle(IJLandroid/app/PendingIntent;)V
    return-void
    :try_end_exact
    .catch Ljava/lang/Throwable; {:try_start_exact .. :try_end_exact} :catch_exact

    :catch_exact
    :cond_inexact
    const/4 v0, 0x0
    invoke-virtual {p1, v0, p2, p3, p4}, Landroid/app/AlarmManager;->setAndAllowWhileIdle(IJLandroid/app/PendingIntent;)V
    :try_end_outer
    .catch Ljava/lang/Throwable; {:try_start_outer .. :try_end_outer} :catch_outer

    :catch_outer
    return-void
.end method

.method public static computeNextTrigger(III)J
    .locals 11

    # p0 = hour (0-23), p1 = minute (0-59), p2 = daysMask (bit 0=Sun .. bit 6=Sat, 0=every day)
    invoke-static {}, Ljava/lang/System;->currentTimeMillis()J
    move-result-wide v0
    const-wide/16 v2, 0x7d0
    add-long/2addr v0, v2

    const/4 v4, 0x0

    :loop_start
    const/16 v5, 0x8
    if-ge v4, v5, :loop_end

    invoke-static {}, Ljava/util/Calendar;->getInstance()Ljava/util/Calendar;
    move-result-object v6

    const/4 v5, 0x5
    invoke-virtual {v6, v5, v4}, Ljava/util/Calendar;->add(II)V

    const/16 v5, 0xb
    invoke-virtual {v6, v5, p0}, Ljava/util/Calendar;->set(II)V

    const/16 v5, 0xc
    invoke-virtual {v6, v5, p1}, Ljava/util/Calendar;->set(II)V

    const/16 v5, 0xd
    const/4 v7, 0x0
    invoke-virtual {v6, v5, v7}, Ljava/util/Calendar;->set(II)V

    const/16 v5, 0xe
    invoke-virtual {v6, v5, v7}, Ljava/util/Calendar;->set(II)V

    if-eqz p2, :check_time
    const/4 v5, 0x7
    invoke-virtual {v6, v5}, Ljava/util/Calendar;->get(I)I
    move-result v8
    add-int/lit8 v8, v8, -0x1
    shr-int v9, p2, v8
    and-int/lit8 v9, v9, 0x1
    if-nez v9, :check_time
    goto :loop_next

    :check_time
    invoke-virtual {v6}, Ljava/util/Calendar;->getTimeInMillis()J
    move-result-wide v9
    cmp-long v5, v9, v0
    if-lez v5, :loop_next
    return-wide v9

    :loop_next
    add-int/lit8 v4, v4, 0x1
    goto :loop_start

    :loop_end
    const-wide/16 v9, 0x0
    return-wide v9
.end method

.method public static scheduleAll(Landroid/content/Context;Ljava/lang/String;)V
    .locals 14

    :try_start
    const-string v0, "alarm"
    invoke-virtual {p0, v0}, Landroid/content/Context;->getSystemService(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v0
    check-cast v0, Landroid/app/AlarmManager;
    if-eqz v0, :cond_ret

    const-string v1, "coldstart_store"
    const/4 v2, 0x0
    invoke-virtual {p0, v1, v2}, Landroid/content/Context;->getSharedPreferences(Ljava/lang/String;I)Landroid/content/SharedPreferences;
    move-result-object v1

    const-string v3, "reminder_alarm_count"
    invoke-interface {v1, v3, v2}, Landroid/content/SharedPreferences;->getInt(Ljava/lang/String;I)I
    move-result v3

    # Cancel previously scheduled alarms (10000 .. 10000 + prevCount - 1)
    const/4 v4, 0x0
    :cancel_loop
    if-ge v4, v3, :cancel_done

    new-instance v5, Landroid/content/Intent;
    const-class v6, Lapp/coldstart/android/ReminderReceiver;
    invoke-direct {v5, p0, v6}, Landroid/content/Intent;-><init>(Landroid/content/Context;Ljava/lang/Class;)V

    add-int/lit16 v6, v4, 0x2710
    const/high16 v7, 0xc000000
    invoke-static {p0, v6, v5, v7}, Landroid/app/PendingIntent;->getBroadcast(Landroid/content/Context;ILandroid/content/Intent;I)Landroid/app/PendingIntent;
    move-result-object v5
    invoke-virtual {v0, v5}, Landroid/app/AlarmManager;->cancel(Landroid/app/PendingIntent;)V

    add-int/lit8 v4, v4, 0x1
    goto :cancel_loop

    :cancel_done
    const/4 v4, 0x0

    if-eqz p1, :save_count
    invoke-virtual {p1}, Ljava/lang/String;->length()I
    move-result v5
    if-lez v5, :save_count

    new-instance v5, Lorg/json/JSONArray;
    invoke-direct {v5, p1}, Lorg/json/JSONArray;-><init>(Ljava/lang/String;)V

    invoke-virtual {v5}, Lorg/json/JSONArray;->length()I
    move-result v6
    const/4 v7, 0x0

    :sched_loop
    if-ge v7, v6, :save_count

    invoke-virtual {v5, v7}, Lorg/json/JSONArray;->optJSONObject(I)Lorg/json/JSONObject;
    move-result-object v8
    if-eqz v8, :sched_next

    const-string v9, "hour"
    const/16 v10, 0x9
    invoke-virtual {v8, v9, v10}, Lorg/json/JSONObject;->optInt(Ljava/lang/String;I)I
    move-result v9

    const-string v10, "minute"
    const/4 v11, 0x0
    invoke-virtual {v8, v10, v11}, Lorg/json/JSONObject;->optInt(Ljava/lang/String;I)I
    move-result v10

    const-string v11, "daysMask"
    const/16 v12, 0x7f
    invoke-virtual {v8, v11, v12}, Lorg/json/JSONObject;->optInt(Ljava/lang/String;I)I
    move-result v11

    invoke-static {v9, v10, v11}, Lapp/coldstart/android/ReminderScheduler;->computeNextTrigger(III)J
    move-result-wide v12

    const-wide/16 v9, 0x0
    cmp-long v11, v12, v9
    if-lez v11, :sched_next

    new-instance v9, Landroid/content/Intent;
    const-class v10, Lapp/coldstart/android/ReminderReceiver;
    invoke-direct {v9, p0, v10}, Landroid/content/Intent;-><init>(Landroid/content/Context;Ljava/lang/Class;)V

    const-string v10, "kind"
    const-string v11, "reminder"
    invoke-virtual {v9, v10, v11}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Ljava/lang/String;)Landroid/content/Intent;

    const-string v10, "task"
    const-string v11, "Focus"
    invoke-virtual {v8, v10, v11}, Lorg/json/JSONObject;->optString(Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;
    move-result-object v11
    invoke-virtual {v9, v10, v11}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Ljava/lang/String;)Landroid/content/Intent;

    const-string v10, "durationMin"
    const/16 v11, 0x19
    invoke-virtual {v8, v10, v11}, Lorg/json/JSONObject;->optInt(Ljava/lang/String;I)I
    move-result v11
    const-string v10, "duration"
    invoke-virtual {v9, v10, v11}, Landroid/content/Intent;->putExtra(Ljava/lang/String;I)Landroid/content/Intent;

    const-string v10, "id"
    const-string v11, ""
    invoke-virtual {v8, v10, v11}, Lorg/json/JSONObject;->optString(Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;
    move-result-object v11
    const-string v10, "reminder_id"
    invoke-virtual {v9, v10, v11}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Ljava/lang/String;)Landroid/content/Intent;

    const/16 v10, 0x4e20
    add-int/2addr v10, v4
    const-string v11, "notif_id"
    invoke-virtual {v9, v11, v10}, Landroid/content/Intent;->putExtra(Ljava/lang/String;I)Landroid/content/Intent;

    add-int/lit16 v10, v4, 0x2710
    const/high16 v11, 0xc000000
    invoke-static {p0, v10, v9, v11}, Landroid/app/PendingIntent;->getBroadcast(Landroid/content/Context;ILandroid/content/Intent;I)Landroid/app/PendingIntent;
    move-result-object v9

    invoke-static {p0, v0, v12, v13, v9}, Lapp/coldstart/android/ReminderScheduler;->scheduleAlarm(Landroid/content/Context;Landroid/app/AlarmManager;JLandroid/app/PendingIntent;)V
    add-int/lit8 v4, v4, 0x1

    :sched_next
    add-int/lit8 v7, v7, 0x1
    goto :sched_loop

    :save_count
    invoke-interface {v1}, Landroid/content/SharedPreferences;->edit()Landroid/content/SharedPreferences$Editor;
    move-result-object v1
    const-string v2, "reminder_alarm_count"
    invoke-interface {v1, v2, v4}, Landroid/content/SharedPreferences$Editor;->putInt(Ljava/lang/String;I)Landroid/content/SharedPreferences$Editor;
    move-result-object v1
    invoke-interface {v1}, Landroid/content/SharedPreferences$Editor;->apply()V
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :catch_all

    :cond_ret
    :catch_all
    return-void
.end method

.method public static scheduleSessionEnd(Landroid/content/Context;Ljava/lang/String;JI)V
    .locals 4

    :try_start
    const-string v0, "alarm"
    invoke-virtual {p0, v0}, Landroid/content/Context;->getSystemService(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v0
    check-cast v0, Landroid/app/AlarmManager;
    if-eqz v0, :cond_ret

    new-instance v1, Landroid/content/Intent;
    const-class v2, Lapp/coldstart/android/ReminderReceiver;
    invoke-direct {v1, p0, v2}, Landroid/content/Intent;-><init>(Landroid/content/Context;Ljava/lang/Class;)V

    const-string v2, "kind"
    const-string v3, "complete"
    invoke-virtual {v1, v2, v3}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Ljava/lang/String;)Landroid/content/Intent;

    const-string v2, "task"
    if-nez p1, :has_task
    const-string p1, "Focus"
    :has_task
    invoke-virtual {v1, v2, p1}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Ljava/lang/String;)Landroid/content/Intent;

    const-string v2, "break_min"
    invoke-virtual {v1, v2, p4}, Landroid/content/Intent;->putExtra(Ljava/lang/String;I)Landroid/content/Intent;

    const v2, 0x182b9
    const/high16 v3, 0xc000000
    invoke-static {p0, v2, v1, v3}, Landroid/app/PendingIntent;->getBroadcast(Landroid/content/Context;ILandroid/content/Intent;I)Landroid/app/PendingIntent;
    move-result-object v1

    invoke-static {p0, v0, p2, p3, v1}, Lapp/coldstart/android/ReminderScheduler;->scheduleAlarm(Landroid/content/Context;Landroid/app/AlarmManager;JLandroid/app/PendingIntent;)V
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :catch_all

    :cond_ret
    :catch_all
    return-void
.end method

.method public static cancelSessionEnd(Landroid/content/Context;)V
    .locals 4

    :try_start
    const-string v0, "alarm"
    invoke-virtual {p0, v0}, Landroid/content/Context;->getSystemService(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v0
    check-cast v0, Landroid/app/AlarmManager;
    if-eqz v0, :cond_ret

    new-instance v1, Landroid/content/Intent;
    const-class v2, Lapp/coldstart/android/ReminderReceiver;
    invoke-direct {v1, p0, v2}, Landroid/content/Intent;-><init>(Landroid/content/Context;Ljava/lang/Class;)V

    const v2, 0x182b9
    const/high16 v3, 0xc000000
    invoke-static {p0, v2, v1, v3}, Landroid/app/PendingIntent;->getBroadcast(Landroid/content/Context;ILandroid/content/Intent;I)Landroid/app/PendingIntent;
    move-result-object v1
    invoke-virtual {v0, v1}, Landroid/app/AlarmManager;->cancel(Landroid/app/PendingIntent;)V
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :catch_all

    :cond_ret
    :catch_all
    return-void
.end method

.method public static showTaskNotification(Landroid/content/Context;Ljava/lang/String;ILjava/lang/String;I)V
    .locals 8

    :try_start
    invoke-static {p0}, Lapp/coldstart/android/ReminderScheduler;->ensureChannel(Landroid/content/Context;)V

    const-string v0, "notification"
    invoke-virtual {p0, v0}, Landroid/content/Context;->getSystemService(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v0
    check-cast v0, Landroid/app/NotificationManager;
    if-eqz v0, :cond_ret

    if-eqz p1, :default_task
    invoke-virtual {p1}, Ljava/lang/String;->length()I
    move-result v1
    if-lez v1, :default_task
    goto :task_ok
    :default_task
    const-string p1, "Focus"
    :task_ok

    # Title: "Time to " + task + "!"
    new-instance v1, Ljava/lang/StringBuilder;
    invoke-direct {v1}, Ljava/lang/StringBuilder;-><init>()V
    const-string v2, "Time to "
    invoke-virtual {v1, v2}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    invoke-virtual {v1, p1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    const-string v2, "!"
    invoke-virtual {v1, v2}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    invoke-virtual {v1}, Ljava/lang/StringBuilder;->toString()Ljava/lang/String;
    move-result-object v1

    # Body: "Stay consistent — tap to start your " + duration + "-minute Pomodoro session."
    new-instance v2, Ljava/lang/StringBuilder;
    invoke-direct {v2}, Ljava/lang/StringBuilder;-><init>()V
    const-string v3, "Stay consistent \u2014 tap to start your "
    invoke-virtual {v2, v3}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    invoke-virtual {v2, p2}, Ljava/lang/StringBuilder;->append(I)Ljava/lang/StringBuilder;
    const-string v3, "-minute Pomodoro session."
    invoke-virtual {v2, v3}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    invoke-virtual {v2}, Ljava/lang/StringBuilder;->toString()Ljava/lang/String;
    move-result-object v2

    # Content tap intent (autoStart = false)
    new-instance v3, Landroid/content/Intent;
    const-class v4, Lapp/coldstart/android/MainActivity;
    invoke-direct {v3, p0, v4}, Landroid/content/Intent;-><init>(Landroid/content/Context;Ljava/lang/Class;)V
    const/high16 v4, 0x34000000
    invoke-virtual {v3, v4}, Landroid/content/Intent;->setFlags(I)Landroid/content/Intent;
    const-string v4, "pomo_task"
    invoke-virtual {v3, v4, p1}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Ljava/lang/String;)Landroid/content/Intent;
    const-string v4, "pomo_duration"
    invoke-virtual {v3, v4, p2}, Landroid/content/Intent;->putExtra(Ljava/lang/String;I)Landroid/content/Intent;
    const-string v4, "pomo_autostart"
    const/4 v5, 0x0
    invoke-virtual {v3, v4, v5}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Z)Landroid/content/Intent;
    const-string v4, "pomo_reminder_id"
    if-nez p3, :rid_ok
    const-string p3, ""
    :rid_ok
    invoke-virtual {v3, v4, p3}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Ljava/lang/String;)Landroid/content/Intent;

    mul-int/lit8 v4, p4, 0x2
    const/high16 v5, 0xc000000
    invoke-static {p0, v4, v3, v5}, Landroid/app/PendingIntent;->getActivity(Landroid/content/Context;ILandroid/content/Intent;I)Landroid/app/PendingIntent;
    move-result-object v3

    # "Start Now" action intent (autoStart = true)
    new-instance v4, Landroid/content/Intent;
    const-class v5, Lapp/coldstart/android/MainActivity;
    invoke-direct {v4, p0, v5}, Landroid/content/Intent;-><init>(Landroid/content/Context;Ljava/lang/Class;)V
    const/high16 v5, 0x34000000
    invoke-virtual {v4, v5}, Landroid/content/Intent;->setFlags(I)Landroid/content/Intent;
    const-string v5, "pomo_task"
    invoke-virtual {v4, v5, p1}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Ljava/lang/String;)Landroid/content/Intent;
    const-string v5, "pomo_duration"
    invoke-virtual {v4, v5, p2}, Landroid/content/Intent;->putExtra(Ljava/lang/String;I)Landroid/content/Intent;
    const-string v5, "pomo_autostart"
    const/4 v6, 0x1
    invoke-virtual {v4, v5, v6}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Z)Landroid/content/Intent;
    const-string v5, "pomo_reminder_id"
    invoke-virtual {v4, v5, p3}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Ljava/lang/String;)Landroid/content/Intent;

    mul-int/lit8 v5, p4, 0x2
    add-int/lit8 v5, v5, 0x1
    const/high16 v6, 0xc000000
    invoke-static {p0, v5, v4, v6}, Landroid/app/PendingIntent;->getActivity(Landroid/content/Context;ILandroid/content/Intent;I)Landroid/app/PendingIntent;
    move-result-object v4

    new-instance v5, Landroid/app/Notification$Action$Builder;
    const v6, 0x1080024
    const-string v7, "Start Now"
    invoke-direct {v5, v6, v7, v4}, Landroid/app/Notification$Action$Builder;-><init>(ILjava/lang/CharSequence;Landroid/app/PendingIntent;)V
    invoke-virtual {v5}, Landroid/app/Notification$Action$Builder;->build()Landroid/app/Notification$Action;
    move-result-object v4

    new-instance v5, Landroid/app/Notification$Builder;
    const-string v6, "coldstart_pomodoro"
    invoke-direct {v5, p0, v6}, Landroid/app/Notification$Builder;-><init>(Landroid/content/Context;Ljava/lang/String;)V

    const v6, 0x108002e
    invoke-virtual {v5, v6}, Landroid/app/Notification$Builder;->setSmallIcon(I)Landroid/app/Notification$Builder;
    const v6, -0xa46be
    invoke-virtual {v5, v6}, Landroid/app/Notification$Builder;->setColor(I)Landroid/app/Notification$Builder;
    invoke-virtual {v5, v1}, Landroid/app/Notification$Builder;->setContentTitle(Ljava/lang/CharSequence;)Landroid/app/Notification$Builder;
    invoke-virtual {v5, v2}, Landroid/app/Notification$Builder;->setContentText(Ljava/lang/CharSequence;)Landroid/app/Notification$Builder;
    const/4 v6, 0x1
    invoke-virtual {v5, v6}, Landroid/app/Notification$Builder;->setAutoCancel(Z)Landroid/app/Notification$Builder;
    invoke-virtual {v5, v3}, Landroid/app/Notification$Builder;->setContentIntent(Landroid/app/PendingIntent;)Landroid/app/Notification$Builder;
    invoke-virtual {v5, v4}, Landroid/app/Notification$Builder;->addAction(Landroid/app/Notification$Action;)Landroid/app/Notification$Builder;

    invoke-virtual {v5}, Landroid/app/Notification$Builder;->build()Landroid/app/Notification;
    move-result-object v5
    invoke-virtual {v0, p4, v5}, Landroid/app/NotificationManager;->notify(ILandroid/app/Notification;)V
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :catch_all

    :cond_ret
    :catch_all
    return-void
.end method

.method public static showCompletionNotification(Landroid/content/Context;Ljava/lang/String;I)V
    .locals 6

    :try_start
    invoke-static {p0}, Lapp/coldstart/android/ReminderScheduler;->ensureChannel(Landroid/content/Context;)V

    const-string v0, "notification"
    invoke-virtual {p0, v0}, Landroid/content/Context;->getSystemService(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v0
    check-cast v0, Landroid/app/NotificationManager;
    if-eqz v0, :cond_ret

    if-eqz p1, :def_task
    invoke-virtual {p1}, Ljava/lang/String;->length()I
    move-result v1
    if-lez v1, :def_task
    goto :t_ok
    :def_task
    const-string p1, "Pomodoro"
    :t_ok

    new-instance v1, Ljava/lang/StringBuilder;
    invoke-direct {v1}, Ljava/lang/StringBuilder;-><init>()V
    invoke-virtual {v1, p1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    const-string v2, " session complete!"
    invoke-virtual {v1, v2}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    invoke-virtual {v1}, Ljava/lang/StringBuilder;->toString()Ljava/lang/String;
    move-result-object v1

    new-instance v2, Ljava/lang/StringBuilder;
    invoke-direct {v2}, Ljava/lang/StringBuilder;-><init>()V
    const-string v3, "Take a "
    invoke-virtual {v2, v3}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    invoke-virtual {v2, p2}, Ljava/lang/StringBuilder;->append(I)Ljava/lang/StringBuilder;
    const-string v3, "-minute break."
    invoke-virtual {v2, v3}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    invoke-virtual {v2}, Ljava/lang/StringBuilder;->toString()Ljava/lang/String;
    move-result-object v2

    new-instance v3, Landroid/content/Intent;
    const-class v4, Lapp/coldstart/android/MainActivity;
    invoke-direct {v3, p0, v4}, Landroid/content/Intent;-><init>(Landroid/content/Context;Ljava/lang/Class;)V
    const/high16 v4, 0x34000000
    invoke-virtual {v3, v4}, Landroid/content/Intent;->setFlags(I)Landroid/content/Intent;
    const-string v4, "pomo_open"
    const/4 v5, 0x1
    invoke-virtual {v3, v4, v5}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Z)Landroid/content/Intent;

    const v4, 0x182ba
    const/high16 v5, 0xc000000
    invoke-static {p0, v4, v3, v5}, Landroid/app/PendingIntent;->getActivity(Landroid/content/Context;ILandroid/content/Intent;I)Landroid/app/PendingIntent;
    move-result-object v3

    new-instance v4, Landroid/app/Notification$Builder;
    const-string v5, "coldstart_pomodoro"
    invoke-direct {v4, p0, v5}, Landroid/app/Notification$Builder;-><init>(Landroid/content/Context;Ljava/lang/String;)V

    const v5, 0x108002e
    invoke-virtual {v4, v5}, Landroid/app/Notification$Builder;->setSmallIcon(I)Landroid/app/Notification$Builder;
    const v5, -0xa46be
    invoke-virtual {v4, v5}, Landroid/app/Notification$Builder;->setColor(I)Landroid/app/Notification$Builder;
    invoke-virtual {v4, v1}, Landroid/app/Notification$Builder;->setContentTitle(Ljava/lang/CharSequence;)Landroid/app/Notification$Builder;
    invoke-virtual {v4, v2}, Landroid/app/Notification$Builder;->setContentText(Ljava/lang/CharSequence;)Landroid/app/Notification$Builder;
    const/4 v5, 0x1
    invoke-virtual {v4, v5}, Landroid/app/Notification$Builder;->setAutoCancel(Z)Landroid/app/Notification$Builder;
    invoke-virtual {v4, v3}, Landroid/app/Notification$Builder;->setContentIntent(Landroid/app/PendingIntent;)Landroid/app/Notification$Builder;

    invoke-virtual {v4}, Landroid/app/Notification$Builder;->build()Landroid/app/Notification;
    move-result-object v4
    const v5, 0x182ba
    invoke-virtual {v0, v5, v4}, Landroid/app/NotificationManager;->notify(ILandroid/app/Notification;)V
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :catch_all

    :cond_ret
    :catch_all
    return-void
.end method

.method public static showCustomNotification(Landroid/content/Context;Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;I)V
    .locals 6

    :try_start
    invoke-static {p0}, Lapp/coldstart/android/ReminderScheduler;->ensureChannel(Landroid/content/Context;)V

    const-string v0, "notification"
    invoke-virtual {p0, v0}, Landroid/content/Context;->getSystemService(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v0
    check-cast v0, Landroid/app/NotificationManager;
    if-eqz v0, :cond_ret

    new-instance v1, Landroid/content/Intent;
    const-class v2, Lapp/coldstart/android/MainActivity;
    invoke-direct {v1, p0, v2}, Landroid/content/Intent;-><init>(Landroid/content/Context;Ljava/lang/Class;)V
    const/high16 v2, 0x34000000
    invoke-virtual {v1, v2}, Landroid/content/Intent;->setFlags(I)Landroid/content/Intent;
    const-string v2, "pomo_open"
    const/4 v3, 0x1
    invoke-virtual {v1, v2, v3}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Z)Landroid/content/Intent;

    if-eqz p3, :skip_task
    invoke-virtual {p3}, Ljava/lang/String;->length()I
    move-result v2
    if-lez v2, :skip_task
    const-string v2, "pomo_task"
    invoke-virtual {v1, v2, p3}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Ljava/lang/String;)Landroid/content/Intent;
    const-string v2, "pomo_duration"
    invoke-virtual {v1, v2, p4}, Landroid/content/Intent;->putExtra(Ljava/lang/String;I)Landroid/content/Intent;
    :skip_task

    const v2, 0x182bb
    const/high16 v3, 0xc000000
    invoke-static {p0, v2, v1, v3}, Landroid/app/PendingIntent;->getActivity(Landroid/content/Context;ILandroid/content/Intent;I)Landroid/app/PendingIntent;
    move-result-object v1

    new-instance v2, Landroid/app/Notification$Builder;
    const-string v3, "coldstart_pomodoro"
    invoke-direct {v2, p0, v3}, Landroid/app/Notification$Builder;-><init>(Landroid/content/Context;Ljava/lang/String;)V

    const v3, 0x108002e
    invoke-virtual {v2, v3}, Landroid/app/Notification$Builder;->setSmallIcon(I)Landroid/app/Notification$Builder;
    const v3, -0xa46be
    invoke-virtual {v2, v3}, Landroid/app/Notification$Builder;->setColor(I)Landroid/app/Notification$Builder;
    invoke-virtual {v2, p1}, Landroid/app/Notification$Builder;->setContentTitle(Ljava/lang/CharSequence;)Landroid/app/Notification$Builder;
    invoke-virtual {v2, p2}, Landroid/app/Notification$Builder;->setContentText(Ljava/lang/CharSequence;)Landroid/app/Notification$Builder;
    const/4 v3, 0x1
    invoke-virtual {v2, v3}, Landroid/app/Notification$Builder;->setAutoCancel(Z)Landroid/app/Notification$Builder;
    invoke-virtual {v2, v1}, Landroid/app/Notification$Builder;->setContentIntent(Landroid/app/PendingIntent;)Landroid/app/Notification$Builder;

    invoke-virtual {v2}, Landroid/app/Notification$Builder;->build()Landroid/app/Notification;
    move-result-object v2
    const v3, 0x182bb
    invoke-virtual {v0, v3, v2}, Landroid/app/NotificationManager;->notify(ILandroid/app/Notification;)V
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :catch_all

    :cond_ret
    :catch_all
    return-void
.end method

.method public static scheduleTaskReminder(Landroid/content/Context;ILjava/lang/String;Ljava/lang/String;J)V
    .locals 5

    :try_start
    invoke-static {}, Ljava/lang/System;->currentTimeMillis()J
    move-result-wide v0
    cmp-long v2, p4, v0
    if-lez v2, :cond_ret

    const-string v0, "alarm"
    invoke-virtual {p0, v0}, Landroid/content/Context;->getSystemService(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v0
    check-cast v0, Landroid/app/AlarmManager;
    if-eqz v0, :cond_ret

    new-instance v1, Landroid/content/Intent;
    const-class v2, Lapp/coldstart/android/ReminderReceiver;
    invoke-direct {v1, p0, v2}, Landroid/content/Intent;-><init>(Landroid/content/Context;Ljava/lang/Class;)V

    const-string v2, "kind"
    const-string v3, "todo_reminder"
    invoke-virtual {v1, v2, v3}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Ljava/lang/String;)Landroid/content/Intent;

    const-string v2, "todo_id"
    if-nez p2, :has_tid
    const-string p2, ""
    :has_tid
    invoke-virtual {v1, v2, p2}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Ljava/lang/String;)Landroid/content/Intent;

    const-string v2, "task"
    if-eqz p3, :def_title
    invoke-virtual {p3}, Ljava/lang/String;->length()I
    move-result v3
    if-lez v3, :def_title
    goto :has_title
    :def_title
    const-string p3, "Task Reminder"
    :has_title
    invoke-virtual {v1, v2, p3}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Ljava/lang/String;)Landroid/content/Intent;

    const-string v2, "notif_id"
    invoke-virtual {v1, v2, p1}, Landroid/content/Intent;->putExtra(Ljava/lang/String;I)Landroid/content/Intent;

    const/high16 v2, 0xc000000
    invoke-static {p0, p1, v1, v2}, Landroid/app/PendingIntent;->getBroadcast(Landroid/content/Context;ILandroid/content/Intent;I)Landroid/app/PendingIntent;
    move-result-object v1

    invoke-static {p0, v0, p4, p5, v1}, Lapp/coldstart/android/ReminderScheduler;->scheduleAlarm(Landroid/content/Context;Landroid/app/AlarmManager;JLandroid/app/PendingIntent;)V
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :catch_all

    :cond_ret
    :catch_all
    return-void
.end method

.method public static cancelTaskReminder(Landroid/content/Context;I)V
    .locals 4

    :try_start
    const-string v0, "alarm"
    invoke-virtual {p0, v0}, Landroid/content/Context;->getSystemService(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v0
    check-cast v0, Landroid/app/AlarmManager;
    if-eqz v0, :cancel_notif

    new-instance v1, Landroid/content/Intent;
    const-class v2, Lapp/coldstart/android/ReminderReceiver;
    invoke-direct {v1, p0, v2}, Landroid/content/Intent;-><init>(Landroid/content/Context;Ljava/lang/Class;)V

    const/high16 v2, 0xc000000
    invoke-static {p0, p1, v1, v2}, Landroid/app/PendingIntent;->getBroadcast(Landroid/content/Context;ILandroid/content/Intent;I)Landroid/app/PendingIntent;
    move-result-object v1
    invoke-virtual {v0, v1}, Landroid/app/AlarmManager;->cancel(Landroid/app/PendingIntent;)V

    :cancel_notif
    const-string v0, "notification"
    invoke-virtual {p0, v0}, Landroid/content/Context;->getSystemService(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v0
    check-cast v0, Landroid/app/NotificationManager;
    if-eqz v0, :cond_ret
    invoke-virtual {v0, p1}, Landroid/app/NotificationManager;->cancel(I)V
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :catch_all

    :cond_ret
    :catch_all
    return-void
.end method

.method public static scheduleTaskReminders(Landroid/content/Context;Ljava/lang/String;)V
    .locals 14

    :try_start
    const-string v0, "coldstart_store"
    const/4 v1, 0x0
    invoke-virtual {p0, v0, v1}, Landroid/content/Context;->getSharedPreferences(Ljava/lang/String;I)Landroid/content/SharedPreferences;
    move-result-object v0

    # Cancel previously scheduled task reminder IDs
    const-string v2, "task_reminder_ids"
    const-string v3, ""
    invoke-interface {v0, v2, v3}, Landroid/content/SharedPreferences;->getString(Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;
    move-result-object v2

    if-eqz v2, :cancel_done
    invoke-virtual {v2}, Ljava/lang/String;->length()I
    move-result v3
    if-lez v3, :cancel_done

    const-string v3, ","
    invoke-virtual {v2, v3}, Ljava/lang/String;->split(Ljava/lang/String;)[Ljava/lang/String;
    move-result-object v2
    array-length v3, v2
    const/4 v4, 0x0

    :cancel_loop
    if-ge v4, v3, :cancel_done
    aget-object v5, v2, v4
    if-eqz v5, :cancel_next
    invoke-virtual {v5}, Ljava/lang/String;->length()I
    move-result v6
    if-lez v6, :cancel_next

    :try_parse_old
    invoke-static {v5}, Ljava/lang/Integer;->parseInt(Ljava/lang/String;)I
    move-result v5
    invoke-static {p0, v5}, Lapp/coldstart/android/ReminderScheduler;->cancelTaskReminder(Landroid/content/Context;I)V
    :try_parse_old_end
    .catch Ljava/lang/Throwable; {:try_parse_old .. :try_parse_old_end} :cancel_next

    :cancel_next
    add-int/lit8 v4, v4, 0x1
    goto :cancel_loop

    :cancel_done
    new-instance v2, Ljava/lang/StringBuilder;
    invoke-direct {v2}, Ljava/lang/StringBuilder;-><init>()V

    if-eqz p1, :save_ids
    invoke-virtual {p1}, Ljava/lang/String;->length()I
    move-result v3
    if-lez v3, :save_ids

    invoke-static {}, Ljava/lang/System;->currentTimeMillis()J
    move-result-wide v3

    new-instance v5, Lorg/json/JSONArray;
    invoke-direct {v5, p1}, Lorg/json/JSONArray;-><init>(Ljava/lang/String;)V

    invoke-virtual {v5}, Lorg/json/JSONArray;->length()I
    move-result v6
    const/4 v7, 0x0

    :sched_loop
    if-ge v7, v6, :save_ids

    invoke-virtual {v5, v7}, Lorg/json/JSONArray;->optJSONObject(I)Lorg/json/JSONObject;
    move-result-object v8
    if-eqz v8, :sched_next

    const-string v9, "notificationId"
    invoke-virtual {v8, v9, v1}, Lorg/json/JSONObject;->optInt(Ljava/lang/String;I)I
    move-result v9
    if-lez v9, :sched_next

    const-string v10, "triggerAtMs"
    const-wide/16 v11, 0x0
    invoke-virtual {v8, v10, v11, v12}, Lorg/json/JSONObject;->optLong(Ljava/lang/String;J)J
    move-result-wide v11

    cmp-long v10, v11, v3
    if-lez v10, :sched_next

    const-string v10, "id"
    const-string v13, ""
    invoke-virtual {v8, v10, v13}, Lorg/json/JSONObject;->optString(Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;
    move-result-object v10

    const-string v13, "title"
    const-string v1, "Task Reminder"
    invoke-virtual {v8, v13, v1}, Lorg/json/JSONObject;->optString(Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;
    move-result-object v13
    const/4 v1, 0x0

    move-object v8, p0
    invoke-static/range {v8 .. v13}, Lapp/coldstart/android/ReminderScheduler;->scheduleTaskReminderReordered(Landroid/content/Context;ILjava/lang/String;JLjava/lang/String;)V

    invoke-virtual {v2}, Ljava/lang/StringBuilder;->length()I
    move-result v8
    if-lez v8, :append_id
    const-string v8, ","
    invoke-virtual {v2, v8}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    :append_id
    invoke-virtual {v2, v9}, Ljava/lang/StringBuilder;->append(I)Ljava/lang/StringBuilder;

    :sched_next
    add-int/lit8 v7, v7, 0x1
    goto :sched_loop

    :save_ids
    invoke-interface {v0}, Landroid/content/SharedPreferences;->edit()Landroid/content/SharedPreferences$Editor;
    move-result-object v0
    const-string v1, "task_reminder_ids"
    invoke-virtual {v2}, Ljava/lang/StringBuilder;->toString()Ljava/lang/String;
    move-result-object v2
    invoke-interface {v0, v1, v2}, Landroid/content/SharedPreferences$Editor;->putString(Ljava/lang/String;Ljava/lang/String;)Landroid/content/SharedPreferences$Editor;
    move-result-object v0
    invoke-interface {v0}, Landroid/content/SharedPreferences$Editor;->apply()V
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :catch_all

    :catch_all
    return-void
.end method

.method private static scheduleTaskReminderReordered(Landroid/content/Context;ILjava/lang/String;JLjava/lang/String;)V
    .locals 6

    move-object v0, p0
    move v1, p1
    move-object v2, p2
    move-object v3, p5
    move-wide v4, p3
    invoke-static/range {v0 .. v5}, Lapp/coldstart/android/ReminderScheduler;->scheduleTaskReminder(Landroid/content/Context;ILjava/lang/String;Ljava/lang/String;J)V
    return-void
.end method

.method public static dismissTaskNotification(Landroid/content/Context;I)V
    .locals 2

    :try_start
    const-string v0, "notification"
    invoke-virtual {p0, v0}, Landroid/content/Context;->getSystemService(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v0
    check-cast v0, Landroid/app/NotificationManager;
    if-eqz v0, :cond_ret
    invoke-virtual {v0, p1}, Landroid/app/NotificationManager;->cancel(I)V
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :catch_all

    :cond_ret
    :catch_all
    return-void
.end method

.method private static formatIsoUtc(J)Ljava/lang/String;
    .locals 4

    new-instance v0, Ljava/text/SimpleDateFormat;
    const-string v1, "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'"
    sget-object v2, Ljava/util/Locale;->US:Ljava/util/Locale;
    invoke-direct {v0, v1, v2}, Ljava/text/SimpleDateFormat;-><init>(Ljava/lang/String;Ljava/util/Locale;)V

    const-string v1, "UTC"
    invoke-static {v1}, Ljava/util/TimeZone;->getTimeZone(Ljava/lang/String;)Ljava/util/TimeZone;
    move-result-object v1
    invoke-virtual {v0, v1}, Ljava/text/DateFormat;->setTimeZone(Ljava/util/TimeZone;)V

    new-instance v1, Ljava/util/Date;
    invoke-direct {v1, p0, p1}, Ljava/util/Date;-><init>(J)V
    invoke-virtual {v0, v1}, Ljava/text/DateFormat;->format(Ljava/util/Date;)Ljava/lang/String;
    move-result-object v0
    return-object v0
.end method

.method private static formatLocalDate(J)Ljava/lang/String;
    .locals 3

    new-instance v0, Ljava/text/SimpleDateFormat;
    const-string v1, "yyyy-MM-dd"
    sget-object v2, Ljava/util/Locale;->US:Ljava/util/Locale;
    invoke-direct {v0, v1, v2}, Ljava/text/SimpleDateFormat;-><init>(Ljava/lang/String;Ljava/util/Locale;)V

    new-instance v1, Ljava/util/Date;
    invoke-direct {v1, p0, p1}, Ljava/util/Date;-><init>(J)V
    invoke-virtual {v0, v1}, Ljava/text/DateFormat;->format(Ljava/util/Date;)Ljava/lang/String;
    move-result-object v0
    return-object v0
.end method

.method public static handleTodoMarkDone(Landroid/content/Context;Ljava/lang/String;I)V
    .locals 12

    :try_start
    invoke-static {p0, p2}, Lapp/coldstart/android/ReminderScheduler;->cancelTaskReminder(Landroid/content/Context;I)V

    if-eqz p1, :cond_ret
    invoke-virtual {p1}, Ljava/lang/String;->length()I
    move-result v0
    if-lez v0, :cond_ret

    const-string v0, "coldstart_store"
    const/4 v1, 0x0
    invoke-virtual {p0, v0, v1}, Landroid/content/Context;->getSharedPreferences(Ljava/lang/String;I)Landroid/content/SharedPreferences;
    move-result-object v0

    invoke-static {}, Ljava/lang/System;->currentTimeMillis()J
    move-result-wide v2

    # 1. Update persisted state.todos in SharedPreferences
    const-string v4, "state"
    const-string v5, ""
    invoke-interface {v0, v4, v5}, Landroid/content/SharedPreferences;->getString(Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;
    move-result-object v4

    if-eqz v4, :update_reminders_cache
    invoke-virtual {v4}, Ljava/lang/String;->length()I
    move-result v5
    if-lez v5, :update_reminders_cache

    new-instance v5, Lorg/json/JSONObject;
    invoke-direct {v5, v4}, Lorg/json/JSONObject;-><init>(Ljava/lang/String;)V

    const-string v6, "todos"
    invoke-virtual {v5, v6}, Lorg/json/JSONObject;->optJSONArray(Ljava/lang/String;)Lorg/json/JSONArray;
    move-result-object v6
    if-eqz v6, :update_reminders_cache

    invoke-virtual {v6}, Lorg/json/JSONArray;->length()I
    move-result v7
    const/4 v8, 0x0
    const/4 v9, 0x0

    :todo_loop
    if-ge v8, v7, :todo_done
    invoke-virtual {v6, v8}, Lorg/json/JSONArray;->optJSONObject(I)Lorg/json/JSONObject;
    move-result-object v10
    if-eqz v10, :todo_next

    const-string v11, "id"
    const-string v1, ""
    invoke-virtual {v10, v11, v1}, Lorg/json/JSONObject;->optString(Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;
    move-result-object v11
    invoke-virtual {p1, v11}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v11
    if-eqz v11, :todo_next

    const-string v11, "completed"
    const/4 v1, 0x1
    invoke-virtual {v10, v11, v1}, Lorg/json/JSONObject;->put(Ljava/lang/String;Z)Lorg/json/JSONObject;

    const-string v11, "completedAt"
    invoke-virtual {v10, v11, v2, v3}, Lorg/json/JSONObject;->put(Ljava/lang/String;J)Lorg/json/JSONObject;

    const-string v11, "updatedAt"
    invoke-virtual {v10, v11, v2, v3}, Lorg/json/JSONObject;->put(Ljava/lang/String;J)Lorg/json/JSONObject;
    const/4 v9, 0x1
    goto :todo_done

    :todo_next
    add-int/lit8 v8, v8, 0x1
    goto :todo_loop

    :todo_done
    if-eqz v9, :update_reminders_cache
    invoke-interface {v0}, Landroid/content/SharedPreferences;->edit()Landroid/content/SharedPreferences$Editor;
    move-result-object v6
    const-string v7, "state"
    invoke-virtual {v5}, Lorg/json/JSONObject;->toString()Ljava/lang/String;
    move-result-object v5
    invoke-interface {v6, v7, v5}, Landroid/content/SharedPreferences$Editor;->putString(Ljava/lang/String;Ljava/lang/String;)Landroid/content/SharedPreferences$Editor;
    move-result-object v6
    invoke-interface {v6}, Landroid/content/SharedPreferences$Editor;->apply()V

    # 2. Remove task from persisted task_reminders cache
    :update_reminders_cache
    const-string v4, "task_reminders"
    const-string v5, ""
    invoke-interface {v0, v4, v5}, Landroid/content/SharedPreferences;->getString(Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;
    move-result-object v4

    if-eqz v4, :notify_webview
    invoke-virtual {v4}, Ljava/lang/String;->length()I
    move-result v5
    if-lez v5, :notify_webview

    new-instance v5, Lorg/json/JSONArray;
    invoke-direct {v5, v4}, Lorg/json/JSONArray;-><init>(Ljava/lang/String;)V
    new-instance v6, Lorg/json/JSONArray;
    invoke-direct {v6}, Lorg/json/JSONArray;-><init>()V

    invoke-virtual {v5}, Lorg/json/JSONArray;->length()I
    move-result v7
    const/4 v8, 0x0

    :rem_loop
    if-ge v8, v7, :rem_save
    invoke-virtual {v5, v8}, Lorg/json/JSONArray;->optJSONObject(I)Lorg/json/JSONObject;
    move-result-object v9
    if-eqz v9, :rem_next
    const-string v10, "id"
    const-string v11, ""
    invoke-virtual {v9, v10, v11}, Lorg/json/JSONObject;->optString(Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;
    move-result-object v10
    invoke-virtual {p1, v10}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v10
    if-nez v10, :rem_next
    invoke-virtual {v6, v9}, Lorg/json/JSONArray;->put(Ljava/lang/Object;)Lorg/json/JSONArray;

    :rem_next
    add-int/lit8 v8, v8, 0x1
    goto :rem_loop

    :rem_save
    invoke-interface {v0}, Landroid/content/SharedPreferences;->edit()Landroid/content/SharedPreferences$Editor;
    move-result-object v0
    const-string v4, "task_reminders"
    invoke-virtual {v6}, Lorg/json/JSONArray;->toString()Ljava/lang/String;
    move-result-object v5
    invoke-interface {v0, v4, v5}, Landroid/content/SharedPreferences$Editor;->putString(Ljava/lang/String;Ljava/lang/String;)Landroid/content/SharedPreferences$Editor;
    move-result-object v0
    invoke-interface {v0}, Landroid/content/SharedPreferences$Editor;->apply()V

    # 3. Notify live WebView if mounted
    :notify_webview
    const-string v4, "MARK_DONE"
    move-object v5, p1
    move v6, p2
    const-wide/16 v7, 0x0
    invoke-static/range {v4 .. v8}, Lapp/coldstart/android/MainActivity;->notifyTaskAction(Ljava/lang/String;Ljava/lang/String;IJ)V
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :catch_all

    :cond_ret
    :catch_all
    return-void
.end method

.method public static handleTodoSnooze(Landroid/content/Context;Ljava/lang/String;Ljava/lang/String;I)V
    .locals 12

    :try_start
    invoke-static {p0, p3}, Lapp/coldstart/android/ReminderScheduler;->dismissTaskNotification(Landroid/content/Context;I)V

    if-eqz p1, :cond_ret
    invoke-virtual {p1}, Ljava/lang/String;->length()I
    move-result v0
    if-lez v0, :cond_ret

    invoke-static {}, Ljava/lang/System;->currentTimeMillis()J
    move-result-wide v0
    const-wide/32 v2, 0xdbba0
    add-long/2addr v2, v0

    const-string v4, "coldstart_store"
    const/4 v5, 0x0
    invoke-virtual {p0, v4, v5}, Landroid/content/Context;->getSharedPreferences(Ljava/lang/String;I)Landroid/content/SharedPreferences;
    move-result-object v4

    # 1. Update persisted state.todos in SharedPreferences
    const-string v5, "state"
    const-string v6, ""
    invoke-interface {v4, v5, v6}, Landroid/content/SharedPreferences;->getString(Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;
    move-result-object v5

    if-eqz v5, :update_reminders_cache
    invoke-virtual {v5}, Ljava/lang/String;->length()I
    move-result v6
    if-lez v6, :update_reminders_cache

    new-instance v6, Lorg/json/JSONObject;
    invoke-direct {v6, v5}, Lorg/json/JSONObject;-><init>(Ljava/lang/String;)V

    const-string v7, "todos"
    invoke-virtual {v6, v7}, Lorg/json/JSONObject;->optJSONArray(Ljava/lang/String;)Lorg/json/JSONArray;
    move-result-object v7
    if-eqz v7, :update_reminders_cache

    invoke-virtual {v7}, Lorg/json/JSONArray;->length()I
    move-result v8
    const/4 v9, 0x0

    :st_loop
    if-ge v9, v8, :update_reminders_cache
    invoke-virtual {v7, v9}, Lorg/json/JSONArray;->optJSONObject(I)Lorg/json/JSONObject;
    move-result-object v10
    if-eqz v10, :st_next

    const-string v11, "id"
    const-string v5, ""
    invoke-virtual {v10, v11, v5}, Lorg/json/JSONObject;->optString(Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;
    move-result-object v11
    invoke-virtual {p1, v11}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v11
    if-eqz v11, :st_next

    invoke-static {v2, v3}, Lapp/coldstart/android/ReminderScheduler;->formatIsoUtc(J)Ljava/lang/String;
    move-result-object v5
    const-string v11, "dueDate"
    invoke-virtual {v10, v11, v5}, Lorg/json/JSONObject;->put(Ljava/lang/String;Ljava/lang/Object;)Lorg/json/JSONObject;

    invoke-static {v2, v3}, Lapp/coldstart/android/ReminderScheduler;->formatLocalDate(J)Ljava/lang/String;
    move-result-object v5
    const-string v11, "due"
    invoke-virtual {v10, v11, v5}, Lorg/json/JSONObject;->put(Ljava/lang/String;Ljava/lang/Object;)Lorg/json/JSONObject;

    const-string v11, "hasReminder"
    const/4 v5, 0x1
    invoke-virtual {v10, v11, v5}, Lorg/json/JSONObject;->put(Ljava/lang/String;Z)Lorg/json/JSONObject;

    const-string v11, "completed"
    const/4 v5, 0x0
    invoke-virtual {v10, v11, v5}, Lorg/json/JSONObject;->put(Ljava/lang/String;Z)Lorg/json/JSONObject;

    const-string v11, "completedAt"
    sget-object v5, Lorg/json/JSONObject;->NULL:Ljava/lang/Object;
    invoke-virtual {v10, v11, v5}, Lorg/json/JSONObject;->put(Ljava/lang/String;Ljava/lang/Object;)Lorg/json/JSONObject;

    const-string v11, "notificationId"
    invoke-virtual {v10, v11, p3}, Lorg/json/JSONObject;->put(Ljava/lang/String;I)Lorg/json/JSONObject;

    const-string v11, "updatedAt"
    invoke-virtual {v10, v11, v0, v1}, Lorg/json/JSONObject;->put(Ljava/lang/String;J)Lorg/json/JSONObject;

    if-eqz p2, :grab_text
    invoke-virtual {p2}, Ljava/lang/String;->length()I
    move-result v5
    if-nez v5, :save_state
    :grab_text
    const-string v11, "text"
    const-string v5, "Task Reminder"
    invoke-virtual {v10, v11, v5}, Lorg/json/JSONObject;->optString(Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;
    move-result-object p2

    :save_state
    invoke-interface {v4}, Landroid/content/SharedPreferences;->edit()Landroid/content/SharedPreferences$Editor;
    move-result-object v5
    const-string v7, "state"
    invoke-virtual {v6}, Lorg/json/JSONObject;->toString()Ljava/lang/String;
    move-result-object v6
    invoke-interface {v5, v7, v6}, Landroid/content/SharedPreferences$Editor;->putString(Ljava/lang/String;Ljava/lang/String;)Landroid/content/SharedPreferences$Editor;
    move-result-object v5
    invoke-interface {v5}, Landroid/content/SharedPreferences$Editor;->apply()V
    goto :update_reminders_cache

    :st_next
    add-int/lit8 v9, v9, 0x1
    goto :st_loop

    # 2. Update persisted task_reminders cache for reboot safety
    :update_reminders_cache
    if-eqz p2, :def_snooze_title
    invoke-virtual {p2}, Ljava/lang/String;->length()I
    move-result v5
    if-lez v5, :def_snooze_title
    goto :snooze_title_ok
    :def_snooze_title
    const-string p2, "Task Reminder"
    :snooze_title_ok

    const-string v5, "task_reminders"
    const-string v6, "[]"
    invoke-interface {v4, v5, v6}, Landroid/content/SharedPreferences;->getString(Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;
    move-result-object v5

    new-instance v6, Lorg/json/JSONArray;
    invoke-direct {v6, v5}, Lorg/json/JSONArray;-><init>(Ljava/lang/String;)V
    new-instance v7, Lorg/json/JSONArray;
    invoke-direct {v7}, Lorg/json/JSONArray;-><init>()V

    invoke-virtual {v6}, Lorg/json/JSONArray;->length()I
    move-result v8
    const/4 v9, 0x0

    :sr_loop
    if-ge v9, v8, :sr_append
    invoke-virtual {v6, v9}, Lorg/json/JSONArray;->optJSONObject(I)Lorg/json/JSONObject;
    move-result-object v10
    if-eqz v10, :sr_next
    const-string v11, "id"
    const-string v5, ""
    invoke-virtual {v10, v11, v5}, Lorg/json/JSONObject;->optString(Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;
    move-result-object v11
    invoke-virtual {p1, v11}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v11
    if-nez v11, :sr_next
    invoke-virtual {v7, v10}, Lorg/json/JSONArray;->put(Ljava/lang/Object;)Lorg/json/JSONArray;

    :sr_next
    add-int/lit8 v9, v9, 0x1
    goto :sr_loop

    :sr_append
    new-instance v8, Lorg/json/JSONObject;
    invoke-direct {v8}, Lorg/json/JSONObject;-><init>()V
    const-string v9, "id"
    invoke-virtual {v8, v9, p1}, Lorg/json/JSONObject;->put(Ljava/lang/String;Ljava/lang/Object;)Lorg/json/JSONObject;
    const-string v9, "notificationId"
    invoke-virtual {v8, v9, p3}, Lorg/json/JSONObject;->put(Ljava/lang/String;I)Lorg/json/JSONObject;
    const-string v9, "title"
    invoke-virtual {v8, v9, p2}, Lorg/json/JSONObject;->put(Ljava/lang/String;Ljava/lang/Object;)Lorg/json/JSONObject;
    const-string v9, "triggerAtMs"
    invoke-virtual {v8, v9, v2, v3}, Lorg/json/JSONObject;->put(Ljava/lang/String;J)Lorg/json/JSONObject;
    invoke-virtual {v7, v8}, Lorg/json/JSONArray;->put(Ljava/lang/Object;)Lorg/json/JSONArray;

    invoke-interface {v4}, Landroid/content/SharedPreferences;->edit()Landroid/content/SharedPreferences$Editor;
    move-result-object v4
    const-string v5, "task_reminders"
    invoke-virtual {v7}, Lorg/json/JSONArray;->toString()Ljava/lang/String;
    move-result-object v6
    invoke-interface {v4, v5, v6}, Landroid/content/SharedPreferences$Editor;->putString(Ljava/lang/String;Ljava/lang/String;)Landroid/content/SharedPreferences$Editor;
    move-result-object v4
    invoke-interface {v4}, Landroid/content/SharedPreferences$Editor;->apply()V

    # 3. Reschedule exact alarm under the exact same deterministic notification ID
    move-object v4, p0
    move v5, p3
    move-object v6, p1
    move-object v7, p2
    move-wide v8, v2
    invoke-static/range {v4 .. v9}, Lapp/coldstart/android/ReminderScheduler;->scheduleTaskReminder(Landroid/content/Context;ILjava/lang/String;Ljava/lang/String;J)V

    # 4. Notify live WebView if mounted
    const-string v4, "SNOOZE_15M"
    move-object v5, p1
    move v6, p3
    move-wide v7, v2
    invoke-static/range {v4 .. v8}, Lapp/coldstart/android/MainActivity;->notifyTaskAction(Ljava/lang/String;Ljava/lang/String;IJ)V
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :catch_all

    :cond_ret
    :catch_all
    return-void
.end method

.method public static showTodoReminderNotification(Landroid/content/Context;Ljava/lang/String;Ljava/lang/String;I)V
    .locals 8

    :try_start
    invoke-static {p0}, Lapp/coldstart/android/ReminderScheduler;->ensureChannel(Landroid/content/Context;)V

    const-string v0, "notification"
    invoke-virtual {p0, v0}, Landroid/content/Context;->getSystemService(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v0
    check-cast v0, Landroid/app/NotificationManager;
    if-eqz v0, :cond_ret

    if-eqz p1, :def_task
    invoke-virtual {p1}, Ljava/lang/String;->length()I
    move-result v1
    if-lez v1, :def_task
    goto :t_ok
    :def_task
    const-string p1, "You have a scheduled task"
    :t_ok

    if-nez p2, :id_ok
    const-string p2, ""
    :id_ok

    # Tap intent -> opens To-Dos tab
    new-instance v1, Landroid/content/Intent;
    const-class v2, Lapp/coldstart/android/MainActivity;
    invoke-direct {v1, p0, v2}, Landroid/content/Intent;-><init>(Landroid/content/Context;Ljava/lang/Class;)V
    const/high16 v2, 0x34000000
    invoke-virtual {v1, v2}, Landroid/content/Intent;->setFlags(I)Landroid/content/Intent;
    const-string v2, "todo_open"
    const/4 v3, 0x1
    invoke-virtual {v1, v2, v3}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Z)Landroid/content/Intent;
    const-string v2, "todo_id"
    invoke-virtual {v1, v2, p2}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Ljava/lang/String;)Landroid/content/Intent;

    const/high16 v2, 0xc000000
    invoke-static {p0, p3, v1, v2}, Landroid/app/PendingIntent;->getActivity(Landroid/content/Context;ILandroid/content/Intent;I)Landroid/app/PendingIntent;
    move-result-object v1

    # Action 1: "Mark Done" (background broadcast — does NOT open app)
    new-instance v2, Landroid/content/Intent;
    const-class v3, Lapp/coldstart/android/ReminderReceiver;
    invoke-direct {v2, p0, v3}, Landroid/content/Intent;-><init>(Landroid/content/Context;Ljava/lang/Class;)V
    const-string v3, "app.coldstart.ACTION_MARK_DONE"
    invoke-virtual {v2, v3}, Landroid/content/Intent;->setAction(Ljava/lang/String;)Landroid/content/Intent;
    const-string v3, "kind"
    const-string v4, "todo_action_done"
    invoke-virtual {v2, v3, v4}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Ljava/lang/String;)Landroid/content/Intent;
    const-string v3, "todo_id"
    invoke-virtual {v2, v3, p2}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Ljava/lang/String;)Landroid/content/Intent;
    const-string v3, "notif_id"
    invoke-virtual {v2, v3, p3}, Landroid/content/Intent;->putExtra(Ljava/lang/String;I)Landroid/content/Intent;

    const/high16 v3, 0xc000000
    invoke-static {p0, p3, v2, v3}, Landroid/app/PendingIntent;->getBroadcast(Landroid/content/Context;ILandroid/content/Intent;I)Landroid/app/PendingIntent;
    move-result-object v2

    new-instance v3, Landroid/app/Notification$Action$Builder;
    const/4 v4, 0x0
    const-string v5, "Mark Done"
    invoke-direct {v3, v4, v5, v2}, Landroid/app/Notification$Action$Builder;-><init>(ILjava/lang/CharSequence;Landroid/app/PendingIntent;)V
    invoke-virtual {v3}, Landroid/app/Notification$Action$Builder;->build()Landroid/app/Notification$Action;
    move-result-object v2

    # Action 2: "Snooze 15m" (background broadcast — does NOT open app)
    new-instance v3, Landroid/content/Intent;
    const-class v4, Lapp/coldstart/android/ReminderReceiver;
    invoke-direct {v3, p0, v4}, Landroid/content/Intent;-><init>(Landroid/content/Context;Ljava/lang/Class;)V
    const-string v4, "app.coldstart.ACTION_SNOOZE_15M"
    invoke-virtual {v3, v4}, Landroid/content/Intent;->setAction(Ljava/lang/String;)Landroid/content/Intent;
    const-string v4, "kind"
    const-string v5, "todo_action_snooze"
    invoke-virtual {v3, v4, v5}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Ljava/lang/String;)Landroid/content/Intent;
    const-string v4, "todo_id"
    invoke-virtual {v3, v4, p2}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Ljava/lang/String;)Landroid/content/Intent;
    const-string v4, "task"
    invoke-virtual {v3, v4, p1}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Ljava/lang/String;)Landroid/content/Intent;
    const-string v4, "notif_id"
    invoke-virtual {v3, v4, p3}, Landroid/content/Intent;->putExtra(Ljava/lang/String;I)Landroid/content/Intent;

    const/high16 v4, 0xc000000
    invoke-static {p0, p3, v3, v4}, Landroid/app/PendingIntent;->getBroadcast(Landroid/content/Context;ILandroid/content/Intent;I)Landroid/app/PendingIntent;
    move-result-object v3

    new-instance v4, Landroid/app/Notification$Action$Builder;
    const/4 v5, 0x0
    const-string v6, "Snooze 15m"
    invoke-direct {v4, v5, v6, v3}, Landroid/app/Notification$Action$Builder;-><init>(ILjava/lang/CharSequence;Landroid/app/PendingIntent;)V
    invoke-virtual {v4}, Landroid/app/Notification$Action$Builder;->build()Landroid/app/Notification$Action;
    move-result-object v3

    new-instance v4, Landroid/app/Notification$Builder;
    const-string v5, "coldstart_reminders"
    invoke-direct {v4, p0, v5}, Landroid/app/Notification$Builder;-><init>(Landroid/content/Context;Ljava/lang/String;)V

    const v5, 0x108002e
    invoke-virtual {v4, v5}, Landroid/app/Notification$Builder;->setSmallIcon(I)Landroid/app/Notification$Builder;
    const v5, -0xa46be
    invoke-virtual {v4, v5}, Landroid/app/Notification$Builder;->setColor(I)Landroid/app/Notification$Builder;
    const-string v5, "Task Reminder"
    invoke-virtual {v4, v5}, Landroid/app/Notification$Builder;->setContentTitle(Ljava/lang/CharSequence;)Landroid/app/Notification$Builder;
    invoke-virtual {v4, p1}, Landroid/app/Notification$Builder;->setContentText(Ljava/lang/CharSequence;)Landroid/app/Notification$Builder;
    const/4 v5, 0x1
    invoke-virtual {v4, v5}, Landroid/app/Notification$Builder;->setAutoCancel(Z)Landroid/app/Notification$Builder;
    invoke-virtual {v4, v5}, Landroid/app/Notification$Builder;->setVisibility(I)Landroid/app/Notification$Builder;
    const-string v5, "reminder"
    invoke-virtual {v4, v5}, Landroid/app/Notification$Builder;->setCategory(Ljava/lang/String;)Landroid/app/Notification$Builder;
    invoke-virtual {v4, v1}, Landroid/app/Notification$Builder;->setContentIntent(Landroid/app/PendingIntent;)Landroid/app/Notification$Builder;
    invoke-virtual {v4, v2}, Landroid/app/Notification$Builder;->addAction(Landroid/app/Notification$Action;)Landroid/app/Notification$Builder;
    invoke-virtual {v4, v3}, Landroid/app/Notification$Builder;->addAction(Landroid/app/Notification$Action;)Landroid/app/Notification$Builder;

    invoke-virtual {v4}, Landroid/app/Notification$Builder;->build()Landroid/app/Notification;
    move-result-object v4
    invoke-virtual {v0, p3, v4}, Landroid/app/NotificationManager;->notify(ILandroid/app/Notification;)V
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :catch_all

    :cond_ret
    :catch_all
    return-void
.end method
