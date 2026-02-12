import { useState, useEffect } from "react";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { supabase } from "@/lib/supabase";

export function usePushNotifications() {
  const [isPushEnabled, setIsPushEnabled] = useState(false);
  const [pushToken, setPushToken] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<Notifications.PermissionStatus | null>(null);

  // Configure notifications
  useEffect(() => {
    configurePushNotifications();
  }, []);

  const configurePushNotifications = async () => {
    try {
      // Set notification channel for Android
      if (Platform.OS === "android") {
        Notifications.setNotificationChannelAsync("default", {
          name: "default",
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: "#FF231F7C",
        });
      }

      // Request permissions
      const { status } = await Notifications.requestPermissionsAsync();
      setPermissions(status);
      setIsPushEnabled(status === "granted");

      // Get push token
      if (status === "granted") {
        const token = await Notifications.getExpoPushTokenAsync({
          projectId: process.env.EXPO_PUBLIC_PROJECT_ID,
        });
        
        setPushToken(token.data);
        
        // Save token to user profile
        await savePushToken(token.data);
      }

      // Set notification handler
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowAlert: true,
          shouldPlaySound: true,
          shouldSetBadge: true,
        }),
      });
    } catch (error) {
      console.error("Error configuring push notifications:", error);
    }
  };

  const savePushToken = async (token: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from("user_profiles")
        .upsert({
          user_id: user.id,
          push_token: token,
          push_enabled: true,
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", user.id);

      if (error) {
        console.error("Error saving push token:", error);
      }
    } catch (error) {
      console.error("Error saving push token:", error);
    }
  };

  const sendPushNotification = async (userId: string, title: string, body: string, data?: any) => {
    try {
      // Get user's push token
      const { data: profile } = await supabase
        .from("user_profiles")
        .select("push_token")
        .eq("user_id", userId)
        .eq("push_enabled", true)
        .single();

      if (!profile?.push_token) {
        console.log("No push token found for user");
        return false;
      }

      // Send push notification via Expo
      const response = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          to: profile.push_token,
          sound: "default",
          title: title,
          body: body,
          data: data || {},
          priority: "high",
        }),
      });

      const result = await response.json();
      return result.status === "ok";
    } catch (error) {
      console.error("Error sending push notification:", error);
      return false;
    }
  };

  const scheduleLocalNotification = async (
    title: string,
    body: string,
    trigger: Notifications.NotificationTriggerInput,
    data?: any
  ) => {
    try {
      const identifier = await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          data: data || {},
          sound: "default",
        },
        trigger,
      });
      return identifier;
    } catch (error) {
      console.error("Error scheduling local notification:", error);
      return null;
    }
  };

  const cancelNotification = async (identifier: string) => {
    try {
      await Notifications.cancelScheduledNotificationAsync(identifier);
      return true;
    } catch (error) {
      console.error("Error canceling notification:", error);
      return false;
    }
  };

  const getBadgeCount = async () => {
    try {
      return await Notifications.getBadgeCountAsync();
    } catch (error) {
      console.error("Error getting badge count:", error);
      return 0;
    }
  };

  const setBadgeCount = async (count: number) => {
    try {
      await Notifications.setBadgeCountAsync(count);
    } catch (error) {
      console.error("Error setting badge count:", error);
    }
  };

  return {
    isPushEnabled,
    pushToken,
    permissions,
    sendPushNotification,
    scheduleLocalNotification,
    cancelNotification,
    getBadgeCount,
    setBadgeCount,
    configurePushNotifications,
  };
}
