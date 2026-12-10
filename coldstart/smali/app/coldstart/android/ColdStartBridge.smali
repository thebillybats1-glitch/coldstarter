.class public Lapp/coldstart/android/ColdStartBridge;
.super Ljava/lang/Object;

.field private static volatile pendingLaunchJson:Ljava/lang/String;
.field private final context:Landroid/content/Context;

.method static constructor <clinit>()V
    .locals 1

    const-string v0, ""
    sput-object v0, Lapp/coldstart/android/ColdStartBridge;->pendingLaunchJson:Ljava/lang/String;
    return-void
.end method

.method public constructor <init>(Landroid/content/Context;)V
    .locals 0

    invoke-direct {p0}, Ljava/lang/Object;-><init>()V
    iput-object p1, p0, Lapp/coldstart/android/ColdStartBridge;->context:Landroid/content/Context;
    return-void
.end method

.method public static setPendingLaunch(Ljava/lang/String;)V
    .locals 0

    if-nez p0, :store
    const-string p0, ""
    :store
    sput-object p0, Lapp/coldstart/android/ColdStartBridge;->pendingLaunchJson:Ljava/lang/String;
    return-void
.end method

.method public save(Ljava/lang/String;)V
    .locals 3
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    iget-object v0, p0, Lapp/coldstart/android/ColdStartBridge;->context:Landroid/content/Context;
    const-string v1, "coldstart_store"
    const/4 v2, 0x0
    invoke-virtual {v0, v1, v2}, Landroid/content/Context;->getSharedPreferences(Ljava/lang/String;I)Landroid/content/SharedPreferences;
    move-result-object v0

    invoke-interface {v0}, Landroid/content/SharedPreferences;->edit()Landroid/content/SharedPreferences$Editor;
    move-result-object v0

    const-string v1, "state"
    invoke-interface {v0, v1, p1}, Landroid/content/SharedPreferences$Editor;->putString(Ljava/lang/String;Ljava/lang/String;)Landroid/content/SharedPreferences$Editor;
    move-result-object v0

    invoke-interface {v0}, Landroid/content/SharedPreferences$Editor;->apply()V
    return-void
.end method

.method public load()Ljava/lang/String;
    .locals 3
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    iget-object v0, p0, Lapp/coldstart/android/ColdStartBridge;->context:Landroid/content/Context;
    const-string v1, "coldstart_store"
    const/4 v2, 0x0
    invoke-virtual {v0, v1, v2}, Landroid/content/Context;->getSharedPreferences(Ljava/lang/String;I)Landroid/content/SharedPreferences;
    move-result-object v0

    const-string v1, "state"
    const-string v2, ""
    invoke-interface {v0, v1, v2}, Landroid/content/SharedPreferences;->getString(Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;
    move-result-object v0
    return-object v0
.end method

.method public hasNotificationPermission()Z
    .locals 3
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    sget v0, Landroid/os/Build$VERSION;->SDK_INT:I
    const/16 v1, 0x21
    const/4 v2, 0x1
    if-ge v0, v1, :check_perm
    return v2

    :check_perm
    iget-object v0, p0, Lapp/coldstart/android/ColdStartBridge;->context:Landroid/content/Context;
    const-string v1, "android.permission.POST_NOTIFICATIONS"
    invoke-virtual {v0, v1}, Landroid/content/Context;->checkSelfPermission(Ljava/lang/String;)I
    move-result v0
    if-nez v0, :denied
    return v2

    :denied
    const/4 v2, 0x0
    return v2
.end method

.method public requestNotificationPermission()Ljava/lang/String;
    .locals 4
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    invoke-virtual {p0}, Lapp/coldstart/android/ColdStartBridge;->hasNotificationPermission()Z
    move-result v0
    if-eqz v0, :need_prompt
    const-string v0, "granted"
    return-object v0

    :need_prompt
    iget-object v0, p0, Lapp/coldstart/android/ColdStartBridge;->context:Landroid/content/Context;
    instance-of v1, v0, Landroid/app/Activity;
    if-eqz v1, :not_activity
    check-cast v0, Landroid/app/Activity;

    const/4 v1, 0x1
    new-array v1, v1, [Ljava/lang/String;
    const/4 v2, 0x0
    const-string v3, "android.permission.POST_NOTIFICATIONS"
    aput-object v3, v1, v2

    const/16 v2, 0x3e9
    invoke-virtual {v0, v1, v2}, Landroid/app/Activity;->requestPermissions([Ljava/lang/String;I)V
    const-string v0, "prompted"
    return-object v0

    :not_activity
    const-string v0, "denied"
    return-object v0
.end method

.method public syncReminders(Ljava/lang/String;)V
    .locals 3
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    if-nez p1, :non_null
    const-string p1, "[]"
    :non_null

    iget-object v0, p0, Lapp/coldstart/android/ColdStartBridge;->context:Landroid/content/Context;
    const-string v1, "coldstart_store"
    const/4 v2, 0x0
    invoke-virtual {v0, v1, v2}, Landroid/content/Context;->getSharedPreferences(Ljava/lang/String;I)Landroid/content/SharedPreferences;
    move-result-object v1

    invoke-interface {v1}, Landroid/content/SharedPreferences;->edit()Landroid/content/SharedPreferences$Editor;
    move-result-object v1
    const-string v2, "reminders"
    invoke-interface {v1, v2, p1}, Landroid/content/SharedPreferences$Editor;->putString(Ljava/lang/String;Ljava/lang/String;)Landroid/content/SharedPreferences$Editor;
    move-result-object v1
    invoke-interface {v1}, Landroid/content/SharedPreferences$Editor;->apply()V

    invoke-static {v0, p1}, Lapp/coldstart/android/ReminderScheduler;->scheduleAll(Landroid/content/Context;Ljava/lang/String;)V
    return-void
.end method

.method public syncTaskReminders(Ljava/lang/String;)V
    .locals 3
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    if-nez p1, :non_null
    const-string p1, "[]"
    :non_null

    iget-object v0, p0, Lapp/coldstart/android/ColdStartBridge;->context:Landroid/content/Context;
    const-string v1, "coldstart_store"
    const/4 v2, 0x0
    invoke-virtual {v0, v1, v2}, Landroid/content/Context;->getSharedPreferences(Ljava/lang/String;I)Landroid/content/SharedPreferences;
    move-result-object v1

    invoke-interface {v1}, Landroid/content/SharedPreferences;->edit()Landroid/content/SharedPreferences$Editor;
    move-result-object v1
    const-string v2, "task_reminders"
    invoke-interface {v1, v2, p1}, Landroid/content/SharedPreferences$Editor;->putString(Ljava/lang/String;Ljava/lang/String;)Landroid/content/SharedPreferences$Editor;
    move-result-object v1
    invoke-interface {v1}, Landroid/content/SharedPreferences$Editor;->apply()V

    invoke-static {v0, p1}, Lapp/coldstart/android/ReminderScheduler;->scheduleTaskReminders(Landroid/content/Context;Ljava/lang/String;)V
    return-void
.end method

.method public scheduleTaskReminder(ILjava/lang/String;Ljava/lang/String;J)V
    .locals 6
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    iget-object v0, p0, Lapp/coldstart/android/ColdStartBridge;->context:Landroid/content/Context;
    move v1, p1
    move-object v2, p2
    move-object v3, p3
    move-wide v4, p4
    invoke-static/range {v0 .. v5}, Lapp/coldstart/android/ReminderScheduler;->scheduleTaskReminder(Landroid/content/Context;ILjava/lang/String;Ljava/lang/String;J)V
    return-void
.end method

.method public cancelTaskReminder(I)V
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    iget-object v0, p0, Lapp/coldstart/android/ColdStartBridge;->context:Landroid/content/Context;
    invoke-static {v0, p1}, Lapp/coldstart/android/ReminderScheduler;->cancelTaskReminder(Landroid/content/Context;I)V
    return-void
.end method

.method public dismissTaskNotification(I)V
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    iget-object v0, p0, Lapp/coldstart/android/ColdStartBridge;->context:Landroid/content/Context;
    invoke-static {v0, p1}, Lapp/coldstart/android/ReminderScheduler;->dismissTaskNotification(Landroid/content/Context;I)V
    return-void
.end method

.method public scheduleSessionEnd(Ljava/lang/String;JI)V
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    iget-object v0, p0, Lapp/coldstart/android/ColdStartBridge;->context:Landroid/content/Context;
    invoke-static {v0, p1, p2, p3, p4}, Lapp/coldstart/android/ReminderScheduler;->scheduleSessionEnd(Landroid/content/Context;Ljava/lang/String;JI)V
    return-void
.end method

.method public cancelSessionEnd()V
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    iget-object v0, p0, Lapp/coldstart/android/ColdStartBridge;->context:Landroid/content/Context;
    invoke-static {v0}, Lapp/coldstart/android/ReminderScheduler;->cancelSessionEnd(Landroid/content/Context;)V
    return-void
.end method

.method public showNotification(Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;I)V
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    iget-object v0, p0, Lapp/coldstart/android/ColdStartBridge;->context:Landroid/content/Context;
    invoke-static {v0, p1, p2, p3, p4}, Lapp/coldstart/android/ReminderScheduler;->showCustomNotification(Landroid/content/Context;Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;I)V
    return-void
.end method

.method public consumePendingLaunch()Ljava/lang/String;
    .locals 2
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    sget-object v0, Lapp/coldstart/android/ColdStartBridge;->pendingLaunchJson:Ljava/lang/String;
    const-string v1, ""
    sput-object v1, Lapp/coldstart/android/ColdStartBridge;->pendingLaunchJson:Ljava/lang/String;
    return-object v0
.end method

.method public canScheduleExactAlarms()Z
    .locals 3
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    const/4 v0, 0x1
    :try_start
    sget v1, Landroid/os/Build$VERSION;->SDK_INT:I
    const/16 v2, 0x1f
    if-ge v1, v2, :check_am
    return v0

    :check_am
    iget-object v1, p0, Lapp/coldstart/android/ColdStartBridge;->context:Landroid/content/Context;
    const-string v2, "alarm"
    invoke-virtual {v1, v2}, Landroid/content/Context;->getSystemService(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v1
    check-cast v1, Landroid/app/AlarmManager;
    if-eqz v1, :cond_ret

    invoke-virtual {v1}, Landroid/app/AlarmManager;->canScheduleExactAlarms()Z
    move-result v0
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :catch_all

    :catch_all
    :cond_ret
    return v0
.end method

.method public isIgnoringBatteryOptimizations()Z
    .locals 4
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    const/4 v0, 0x1
    :try_start
    iget-object v1, p0, Lapp/coldstart/android/ColdStartBridge;->context:Landroid/content/Context;
    const-string v2, "power"
    invoke-virtual {v1, v2}, Landroid/content/Context;->getSystemService(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v2
    check-cast v2, Landroid/os/PowerManager;
    if-eqz v2, :cond_ret

    invoke-virtual {v1}, Landroid/content/Context;->getPackageName()Ljava/lang/String;
    move-result-object v3
    invoke-virtual {v2, v3}, Landroid/os/PowerManager;->isIgnoringBatteryOptimizations(Ljava/lang/String;)Z
    move-result v0
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :catch_all

    :catch_all
    :cond_ret
    return v0
.end method

.method public openExactAlarmSettings()V
    .locals 5
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    iget-object v0, p0, Lapp/coldstart/android/ColdStartBridge;->context:Landroid/content/Context;
    :try_start_exact
    sget v1, Landroid/os/Build$VERSION;->SDK_INT:I
    const/16 v2, 0x1f
    if-lt v1, v2, :fallback_app

    new-instance v1, Ljava/lang/StringBuilder;
    invoke-direct {v1}, Ljava/lang/StringBuilder;-><init>()V
    const-string v2, "package:"
    invoke-virtual {v1, v2}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    invoke-virtual {v0}, Landroid/content/Context;->getPackageName()Ljava/lang/String;
    move-result-object v2
    invoke-virtual {v1, v2}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    invoke-virtual {v1}, Ljava/lang/StringBuilder;->toString()Ljava/lang/String;
    move-result-object v1
    invoke-static {v1}, Landroid/net/Uri;->parse(Ljava/lang/String;)Landroid/net/Uri;
    move-result-object v1

    new-instance v2, Landroid/content/Intent;
    const-string v3, "android.settings.REQUEST_SCHEDULE_EXACT_ALARM"
    invoke-direct {v2, v3, v1}, Landroid/content/Intent;-><init>(Ljava/lang/String;Landroid/net/Uri;)V
    const/high16 v3, 0x10000000
    invoke-virtual {v2, v3}, Landroid/content/Intent;->addFlags(I)Landroid/content/Intent;
    invoke-virtual {v0, v2}, Landroid/content/Context;->startActivity(Landroid/content/Intent;)V
    return-void
    :try_end_exact
    .catch Ljava/lang/Throwable; {:try_start_exact .. :try_end_exact} :catch_exact

    :catch_exact
    :fallback_app
    :try_start_fb
    new-instance v1, Ljava/lang/StringBuilder;
    invoke-direct {v1}, Ljava/lang/StringBuilder;-><init>()V
    const-string v2, "package:"
    invoke-virtual {v1, v2}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    invoke-virtual {v0}, Landroid/content/Context;->getPackageName()Ljava/lang/String;
    move-result-object v2
    invoke-virtual {v1, v2}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    invoke-virtual {v1}, Ljava/lang/StringBuilder;->toString()Ljava/lang/String;
    move-result-object v1
    invoke-static {v1}, Landroid/net/Uri;->parse(Ljava/lang/String;)Landroid/net/Uri;
    move-result-object v1

    new-instance v2, Landroid/content/Intent;
    const-string v3, "android.settings.APPLICATION_DETAILS_SETTINGS"
    invoke-direct {v2, v3, v1}, Landroid/content/Intent;-><init>(Ljava/lang/String;Landroid/net/Uri;)V
    const/high16 v3, 0x10000000
    invoke-virtual {v2, v3}, Landroid/content/Intent;->addFlags(I)Landroid/content/Intent;
    invoke-virtual {v0, v2}, Landroid/content/Context;->startActivity(Landroid/content/Intent;)V
    :try_end_fb
    .catch Ljava/lang/Throwable; {:try_start_fb .. :try_end_fb} :catch_fb

    :catch_fb
    return-void
.end method

.method public openBatterySettings()V
    .locals 5
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    iget-object v0, p0, Lapp/coldstart/android/ColdStartBridge;->context:Landroid/content/Context;
    :try_start_bat
    new-instance v1, Landroid/content/Intent;
    const-string v2, "android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS"
    invoke-direct {v1, v2}, Landroid/content/Intent;-><init>(Ljava/lang/String;)V
    const/high16 v2, 0x10000000
    invoke-virtual {v1, v2}, Landroid/content/Intent;->addFlags(I)Landroid/content/Intent;
    invoke-virtual {v0, v1}, Landroid/content/Context;->startActivity(Landroid/content/Intent;)V
    return-void
    :try_end_bat
    .catch Ljava/lang/Throwable; {:try_start_bat .. :try_end_bat} :catch_bat

    :catch_bat
    :try_start_fb
    new-instance v1, Ljava/lang/StringBuilder;
    invoke-direct {v1}, Ljava/lang/StringBuilder;-><init>()V
    const-string v2, "package:"
    invoke-virtual {v1, v2}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    invoke-virtual {v0}, Landroid/content/Context;->getPackageName()Ljava/lang/String;
    move-result-object v2
    invoke-virtual {v1, v2}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    invoke-virtual {v1}, Ljava/lang/StringBuilder;->toString()Ljava/lang/String;
    move-result-object v1
    invoke-static {v1}, Landroid/net/Uri;->parse(Ljava/lang/String;)Landroid/net/Uri;
    move-result-object v1

    new-instance v2, Landroid/content/Intent;
    const-string v3, "android.settings.APPLICATION_DETAILS_SETTINGS"
    invoke-direct {v2, v3, v1}, Landroid/content/Intent;-><init>(Ljava/lang/String;Landroid/net/Uri;)V
    const/high16 v3, 0x10000000
    invoke-virtual {v2, v3}, Landroid/content/Intent;->addFlags(I)Landroid/content/Intent;
    invoke-virtual {v0, v2}, Landroid/content/Context;->startActivity(Landroid/content/Intent;)V
    :try_end_fb
    .catch Ljava/lang/Throwable; {:try_start_fb .. :try_end_fb} :catch_fb

    :catch_fb
    return-void
.end method
