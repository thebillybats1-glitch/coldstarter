.class public Lapp/coldstart/android/MainActivity;
.super Landroid/app/Activity;

.field private static volatile activeInstance:Lapp/coldstart/android/MainActivity;
.field private webView:Landroid/webkit/WebView;

.method public static notifyTaskAction(Ljava/lang/String;Ljava/lang/String;IJ)V
    .locals 4

    :try_start
    sget-object v0, Lapp/coldstart/android/MainActivity;->activeInstance:Lapp/coldstart/android/MainActivity;
    if-eqz v0, :cond_ret

    iget-object v0, v0, Lapp/coldstart/android/MainActivity;->webView:Landroid/webkit/WebView;
    if-eqz v0, :cond_ret

    new-instance v1, Lorg/json/JSONObject;
    invoke-direct {v1}, Lorg/json/JSONObject;-><init>()V

    const-string v2, "actionId"
    if-nez p0, :act_ok
    const-string p0, ""
    :act_ok
    invoke-virtual {v1, v2, p0}, Lorg/json/JSONObject;->put(Ljava/lang/String;Ljava/lang/Object;)Lorg/json/JSONObject;

    const-string v2, "taskId"
    if-nez p1, :tid_ok
    const-string p1, ""
    :tid_ok
    invoke-virtual {v1, v2, p1}, Lorg/json/JSONObject;->put(Ljava/lang/String;Ljava/lang/Object;)Lorg/json/JSONObject;

    const-string v2, "notificationId"
    invoke-virtual {v1, v2, p2}, Lorg/json/JSONObject;->put(Ljava/lang/String;I)Lorg/json/JSONObject;

    const-string v2, "snoozedUntilMs"
    invoke-virtual {v1, v2, p3, p4}, Lorg/json/JSONObject;->put(Ljava/lang/String;J)Lorg/json/JSONObject;

    new-instance v2, Ljava/lang/StringBuilder;
    invoke-direct {v2}, Ljava/lang/StringBuilder;-><init>()V
    const-string v3, "window.ColdStartNotifications && window.ColdStartNotifications.handleNativeAction && window.ColdStartNotifications.handleNativeAction("
    invoke-virtual {v2, v3}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    invoke-virtual {v1}, Lorg/json/JSONObject;->toString()Ljava/lang/String;
    move-result-object v1
    invoke-static {v1}, Lorg/json/JSONObject;->quote(Ljava/lang/String;)Ljava/lang/String;
    move-result-object v1
    invoke-virtual {v2, v1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    const-string v1, ")"
    invoke-virtual {v2, v1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    invoke-virtual {v2}, Ljava/lang/StringBuilder;->toString()Ljava/lang/String;
    move-result-object v1

    const/4 v2, 0x0
    invoke-virtual {v0, v1, v2}, Landroid/webkit/WebView;->evaluateJavascript(Ljava/lang/String;Landroid/webkit/ValueCallback;)V
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :catch_all

    :cond_ret
    :catch_all
    return-void
.end method

.method public constructor <init>()V
    .locals 0

    invoke-direct {p0}, Landroid/app/Activity;-><init>()V
    return-void
.end method

.method private handleLaunchIntent(Landroid/content/Intent;Z)V
    .locals 6

    if-eqz p1, :cond_ret

    :try_start
    const-string v0, "todo_open"
    const/4 v2, 0x0
    invoke-virtual {p1, v0, v2}, Landroid/content/Intent;->getBooleanExtra(Ljava/lang/String;Z)Z
    move-result v0
    if-eqz v0, :check_pomo

    new-instance v3, Lorg/json/JSONObject;
    invoke-direct {v3}, Lorg/json/JSONObject;-><init>()V

    const-string v4, "openTodos"
    const/4 v5, 0x1
    invoke-virtual {v3, v4, v5}, Lorg/json/JSONObject;->put(Ljava/lang/String;Z)Lorg/json/JSONObject;

    const-string v4, "todo_id"
    invoke-virtual {p1, v4}, Landroid/content/Intent;->getStringExtra(Ljava/lang/String;)Ljava/lang/String;
    move-result-object v4
    if-eqz v4, :skip_todo_id
    const-string v5, "todoId"
    invoke-virtual {v3, v5, v4}, Lorg/json/JSONObject;->put(Ljava/lang/String;Ljava/lang/Object;)Lorg/json/JSONObject;
    :skip_todo_id

    invoke-virtual {v3}, Lorg/json/JSONObject;->toString()Ljava/lang/String;
    move-result-object v3
    invoke-static {v3}, Lapp/coldstart/android/ColdStartBridge;->setPendingLaunch(Ljava/lang/String;)V

    if-eqz p2, :cond_ret
    iget-object v4, p0, Lapp/coldstart/android/MainActivity;->webView:Landroid/webkit/WebView;
    if-eqz v4, :cond_ret
    const-string v5, "window.ColdStartApp && window.ColdStartApp.checkNativeLaunch && window.ColdStartApp.checkNativeLaunch()"
    const/4 v0, 0x0
    invoke-virtual {v4, v5, v0}, Landroid/webkit/WebView;->evaluateJavascript(Ljava/lang/String;Landroid/webkit/ValueCallback;)V
    return-void

    :check_pomo
    const-string v0, "pomo_task"
    invoke-virtual {p1, v0}, Landroid/content/Intent;->getStringExtra(Ljava/lang/String;)Ljava/lang/String;
    move-result-object v0

    const-string v1, "pomo_open"
    invoke-virtual {p1, v1, v2}, Landroid/content/Intent;->getBooleanExtra(Ljava/lang/String;Z)Z
    move-result v1

    if-nez v0, :has_payload
    if-eqz v1, :cond_ret

    :has_payload
    new-instance v3, Lorg/json/JSONObject;
    invoke-direct {v3}, Lorg/json/JSONObject;-><init>()V

    const-string v4, "openPomodoro"
    const/4 v5, 0x1
    invoke-virtual {v3, v4, v5}, Lorg/json/JSONObject;->put(Ljava/lang/String;Z)Lorg/json/JSONObject;

    if-eqz v0, :skip_task
    const-string v4, "task"
    invoke-virtual {v3, v4, v0}, Lorg/json/JSONObject;->put(Ljava/lang/String;Ljava/lang/Object;)Lorg/json/JSONObject;

    const-string v4, "pomo_duration"
    const/16 v5, 0x19
    invoke-virtual {p1, v4, v5}, Landroid/content/Intent;->getIntExtra(Ljava/lang/String;I)I
    move-result v4
    const-string v5, "durationMin"
    invoke-virtual {v3, v5, v4}, Lorg/json/JSONObject;->put(Ljava/lang/String;I)Lorg/json/JSONObject;

    const-string v4, "pomo_autostart"
    invoke-virtual {p1, v4, v2}, Landroid/content/Intent;->getBooleanExtra(Ljava/lang/String;Z)Z
    move-result v4
    const-string v5, "autoStart"
    invoke-virtual {v3, v5, v4}, Lorg/json/JSONObject;->put(Ljava/lang/String;Z)Lorg/json/JSONObject;

    const-string v4, "pomo_reminder_id"
    invoke-virtual {p1, v4}, Landroid/content/Intent;->getStringExtra(Ljava/lang/String;)Ljava/lang/String;
    move-result-object v4
    if-eqz v4, :skip_task
    const-string v5, "reminderId"
    invoke-virtual {v3, v5, v4}, Lorg/json/JSONObject;->put(Ljava/lang/String;Ljava/lang/Object;)Lorg/json/JSONObject;
    :skip_task

    invoke-virtual {v3}, Lorg/json/JSONObject;->toString()Ljava/lang/String;
    move-result-object v3
    invoke-static {v3}, Lapp/coldstart/android/ColdStartBridge;->setPendingLaunch(Ljava/lang/String;)V

    if-eqz p2, :cond_ret
    iget-object v4, p0, Lapp/coldstart/android/MainActivity;->webView:Landroid/webkit/WebView;
    if-eqz v4, :cond_ret
    const-string v5, "window.ColdStartPomodoro && window.ColdStartPomodoro.checkNativeLaunch && window.ColdStartPomodoro.checkNativeLaunch()"
    const/4 v0, 0x0
    invoke-virtual {v4, v5, v0}, Landroid/webkit/WebView;->evaluateJavascript(Ljava/lang/String;Landroid/webkit/ValueCallback;)V
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :catch_all

    :cond_ret
    :catch_all
    return-void
.end method

.method protected onCreate(Landroid/os/Bundle;)V
    .locals 5

    invoke-super {p0, p1}, Landroid/app/Activity;->onCreate(Landroid/os/Bundle;)V
    sput-object p0, Lapp/coldstart/android/MainActivity;->activeInstance:Lapp/coldstart/android/MainActivity;

    invoke-static {p0}, Lapp/coldstart/android/ReminderScheduler;->ensureChannel(Landroid/content/Context;)V

    invoke-virtual {p0}, Landroid/app/Activity;->getIntent()Landroid/content/Intent;
    move-result-object v0
    const/4 v1, 0x0
    invoke-direct {p0, v0, v1}, Lapp/coldstart/android/MainActivity;->handleLaunchIntent(Landroid/content/Intent;Z)V

    new-instance v0, Landroid/webkit/WebView;
    invoke-direct {v0, p0}, Landroid/webkit/WebView;-><init>(Landroid/content/Context;)V
    iput-object v0, p0, Lapp/coldstart/android/MainActivity;->webView:Landroid/webkit/WebView;

    const/high16 v1, -0x1000000
    invoke-virtual {v0, v1}, Landroid/webkit/WebView;->setBackgroundColor(I)V

    const/4 v1, 0x1
    invoke-virtual {v0, v1}, Landroid/view/View;->setFitsSystemWindows(Z)V

    const/4 v2, 0x2
    invoke-virtual {v0, v2}, Landroid/view/View;->setOverScrollMode(I)V

    invoke-virtual {v0}, Landroid/webkit/WebView;->getSettings()Landroid/webkit/WebSettings;
    move-result-object v2

    invoke-virtual {v2, v1}, Landroid/webkit/WebSettings;->setJavaScriptEnabled(Z)V
    invoke-virtual {v2, v1}, Landroid/webkit/WebSettings;->setDomStorageEnabled(Z)V
    invoke-virtual {v2, v1}, Landroid/webkit/WebSettings;->setDatabaseEnabled(Z)V
    invoke-virtual {v2, v1}, Landroid/webkit/WebSettings;->setAllowFileAccess(Z)V

    const/4 v3, 0x0
    invoke-virtual {v2, v3}, Landroid/webkit/WebSettings;->setAllowFileAccessFromFileURLs(Z)V
    invoke-virtual {v2, v3}, Landroid/webkit/WebSettings;->setAllowUniversalAccessFromFileURLs(Z)V
    invoke-virtual {v2, v3}, Landroid/webkit/WebSettings;->setAllowContentAccess(Z)V
    invoke-virtual {v2, v3}, Landroid/webkit/WebSettings;->setGeolocationEnabled(Z)V
    invoke-virtual {v2, v3}, Landroid/webkit/WebSettings;->setMediaPlaybackRequiresUserGesture(Z)V

    new-instance v3, Lapp/coldstart/android/ColdStartWebViewClient;
    invoke-direct {v3}, Lapp/coldstart/android/ColdStartWebViewClient;-><init>()V
    invoke-virtual {v0, v3}, Landroid/webkit/WebView;->setWebViewClient(Landroid/webkit/WebViewClient;)V

    new-instance v3, Landroid/webkit/WebChromeClient;
    invoke-direct {v3}, Landroid/webkit/WebChromeClient;-><init>()V
    invoke-virtual {v0, v3}, Landroid/webkit/WebView;->setWebChromeClient(Landroid/webkit/WebChromeClient;)V

    new-instance v3, Lapp/coldstart/android/ColdStartBridge;
    invoke-direct {v3, p0}, Lapp/coldstart/android/ColdStartBridge;-><init>(Landroid/content/Context;)V
    const-string v4, "ColdStartBridge"
    invoke-virtual {v0, v3, v4}, Landroid/webkit/WebView;->addJavascriptInterface(Ljava/lang/Object;Ljava/lang/String;)V

    invoke-virtual {p0, v0}, Landroid/app/Activity;->setContentView(Landroid/view/View;)V

    const-string v3, "file:///android_asset/www/index.html"
    invoke-virtual {v0, v3}, Landroid/webkit/WebView;->loadUrl(Ljava/lang/String;)V

    return-void
.end method

.method protected onNewIntent(Landroid/content/Intent;)V
    .locals 1

    invoke-super {p0, p1}, Landroid/app/Activity;->onNewIntent(Landroid/content/Intent;)V
    invoke-virtual {p0, p1}, Landroid/app/Activity;->setIntent(Landroid/content/Intent;)V
    const/4 v0, 0x1
    invoke-direct {p0, p1, v0}, Lapp/coldstart/android/MainActivity;->handleLaunchIntent(Landroid/content/Intent;Z)V
    return-void
.end method

.method public onBackPressed()V
    .locals 1

    iget-object v0, p0, Lapp/coldstart/android/MainActivity;->webView:Landroid/webkit/WebView;
    if-eqz v0, :cond_super

    invoke-virtual {v0}, Landroid/webkit/WebView;->canGoBack()Z
    move-result v0
    if-eqz v0, :cond_super

    iget-object v0, p0, Lapp/coldstart/android/MainActivity;->webView:Landroid/webkit/WebView;
    invoke-virtual {v0}, Landroid/webkit/WebView;->goBack()V
    return-void

    :cond_super
    invoke-super {p0}, Landroid/app/Activity;->onBackPressed()V
    return-void
.end method

.method protected onResume()V
    .locals 3

    invoke-super {p0}, Landroid/app/Activity;->onResume()V
    sput-object p0, Lapp/coldstart/android/MainActivity;->activeInstance:Lapp/coldstart/android/MainActivity;

    :try_start
    iget-object v0, p0, Lapp/coldstart/android/MainActivity;->webView:Landroid/webkit/WebView;
    if-eqz v0, :cond_ret
    const-string v1, "window.ColdStartNotifications && window.ColdStartNotifications.syncFromNativeStorage && window.ColdStartNotifications.syncFromNativeStorage()"
    const/4 v2, 0x0
    invoke-virtual {v0, v1, v2}, Landroid/webkit/WebView;->evaluateJavascript(Ljava/lang/String;Landroid/webkit/ValueCallback;)V
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :catch_all

    :cond_ret
    :catch_all
    return-void
.end method

.method protected onDestroy()V
    .locals 2

    sget-object v0, Lapp/coldstart/android/MainActivity;->activeInstance:Lapp/coldstart/android/MainActivity;
    if-ne v0, p0, :clear_wv
    const/4 v0, 0x0
    sput-object v0, Lapp/coldstart/android/MainActivity;->activeInstance:Lapp/coldstart/android/MainActivity;

    :clear_wv
    iget-object v0, p0, Lapp/coldstart/android/MainActivity;->webView:Landroid/webkit/WebView;
    if-eqz v0, :cond_done
    invoke-virtual {v0}, Landroid/webkit/WebView;->destroy()V

    :cond_done
    invoke-super {p0}, Landroid/app/Activity;->onDestroy()V
    return-void
.end method
