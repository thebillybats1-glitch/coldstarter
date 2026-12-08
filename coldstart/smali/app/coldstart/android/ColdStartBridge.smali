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
