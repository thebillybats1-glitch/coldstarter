.class public Lapp/coldstart/android/ReminderReceiver;
.super Landroid/content/BroadcastReceiver;

.method public constructor <init>()V
    .locals 0

    invoke-direct {p0}, Landroid/content/BroadcastReceiver;-><init>()V
    return-void
.end method

.method public onReceive(Landroid/content/Context;Landroid/content/Intent;)V
    .locals 5

    if-eqz p1, :cond_ret
    if-eqz p2, :cond_ret

    const-string v0, "kind"
    invoke-virtual {p2, v0}, Landroid/content/Intent;->getStringExtra(Ljava/lang/String;)Ljava/lang/String;
    move-result-object v0

    const-string v1, "complete"
    invoke-virtual {v1, v0}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v1
    if-eqz v1, :cond_reminder

    const-string v1, "task"
    invoke-virtual {p2, v1}, Landroid/content/Intent;->getStringExtra(Ljava/lang/String;)Ljava/lang/String;
    move-result-object v1
    const-string v2, "break_min"
    const/4 v3, 0x5
    invoke-virtual {p2, v2, v3}, Landroid/content/Intent;->getIntExtra(Ljava/lang/String;I)I
    move-result v2
    invoke-static {p1, v1, v2}, Lapp/coldstart/android/ReminderScheduler;->showCompletionNotification(Landroid/content/Context;Ljava/lang/String;I)V
    return-void

    :cond_reminder
    const-string v1, "todo_action_done"
    invoke-virtual {v1, v0}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v1
    if-eqz v1, :cond_check_snooze

    const-string v1, "todo_id"
    invoke-virtual {p2, v1}, Landroid/content/Intent;->getStringExtra(Ljava/lang/String;)Ljava/lang/String;
    move-result-object v1

    const-string v2, "notif_id"
    const v3, 0x30d40
    invoke-virtual {p2, v2, v3}, Landroid/content/Intent;->getIntExtra(Ljava/lang/String;I)I
    move-result v2

    invoke-static {p1, v1, v2}, Lapp/coldstart/android/ReminderScheduler;->handleTodoMarkDone(Landroid/content/Context;Ljava/lang/String;I)V
    return-void

    :cond_check_snooze
    const-string v1, "todo_action_snooze"
    invoke-virtual {v1, v0}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v1
    if-eqz v1, :cond_check_todo

    const-string v1, "todo_id"
    invoke-virtual {p2, v1}, Landroid/content/Intent;->getStringExtra(Ljava/lang/String;)Ljava/lang/String;
    move-result-object v1

    const-string v2, "task"
    invoke-virtual {p2, v2}, Landroid/content/Intent;->getStringExtra(Ljava/lang/String;)Ljava/lang/String;
    move-result-object v2

    const-string v3, "notif_id"
    const v4, 0x30d40
    invoke-virtual {p2, v3, v4}, Landroid/content/Intent;->getIntExtra(Ljava/lang/String;I)I
    move-result v3

    invoke-static {p1, v1, v2, v3}, Lapp/coldstart/android/ReminderScheduler;->handleTodoSnooze(Landroid/content/Context;Ljava/lang/String;Ljava/lang/String;I)V
    return-void

    :cond_check_todo
    const-string v1, "todo_reminder"
    invoke-virtual {v1, v0}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v1
    if-eqz v1, :cond_pomo_reminder

    const-string v1, "task"
    invoke-virtual {p2, v1}, Landroid/content/Intent;->getStringExtra(Ljava/lang/String;)Ljava/lang/String;
    move-result-object v1

    const-string v2, "todo_id"
    invoke-virtual {p2, v2}, Landroid/content/Intent;->getStringExtra(Ljava/lang/String;)Ljava/lang/String;
    move-result-object v2

    const-string v3, "notif_id"
    const v4, 0x30d40
    invoke-virtual {p2, v3, v4}, Landroid/content/Intent;->getIntExtra(Ljava/lang/String;I)I
    move-result v3

    invoke-static {p1, v1, v2, v3}, Lapp/coldstart/android/ReminderScheduler;->showTodoReminderNotification(Landroid/content/Context;Ljava/lang/String;Ljava/lang/String;I)V
    return-void

    :cond_pomo_reminder
    const-string v1, "task"
    invoke-virtual {p2, v1}, Landroid/content/Intent;->getStringExtra(Ljava/lang/String;)Ljava/lang/String;
    move-result-object v1

    const-string v2, "duration"
    const/16 v3, 0x19
    invoke-virtual {p2, v2, v3}, Landroid/content/Intent;->getIntExtra(Ljava/lang/String;I)I
    move-result v2

    const-string v3, "reminder_id"
    invoke-virtual {p2, v3}, Landroid/content/Intent;->getStringExtra(Ljava/lang/String;)Ljava/lang/String;
    move-result-object v3

    const-string v4, "notif_id"
    const/16 v0, 0x4e20
    invoke-virtual {p2, v4, v0}, Landroid/content/Intent;->getIntExtra(Ljava/lang/String;I)I
    move-result v4

    invoke-static {p1, v1, v2, v3, v4}, Lapp/coldstart/android/ReminderScheduler;->showTaskNotification(Landroid/content/Context;Ljava/lang/String;ILjava/lang/String;I)V

    # Reschedule next recurring occurrence from persisted reminders
    const-string v0, "coldstart_store"
    const/4 v1, 0x0
    invoke-virtual {p1, v0, v1}, Landroid/content/Context;->getSharedPreferences(Ljava/lang/String;I)Landroid/content/SharedPreferences;
    move-result-object v0
    const-string v1, "reminders"
    const-string v2, ""
    invoke-interface {v0, v1, v2}, Landroid/content/SharedPreferences;->getString(Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;
    move-result-object v0
    invoke-static {p1, v0}, Lapp/coldstart/android/ReminderScheduler;->scheduleAll(Landroid/content/Context;Ljava/lang/String;)V

    :cond_ret
    return-void
.end method
