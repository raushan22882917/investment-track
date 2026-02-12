import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";

interface AlertNotification {
  id: string;
  user_id: string;
  alert_type: string;
  title: string;
  message: string;
  delivery_method: "email" | "sms" | "both";
  priority: "low" | "medium" | "high";
  data?: any;
}

export function useAlertNotifications() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendAlertNotification = useCallback(async (
    userId: string,
    alertType: string,
    title: string,
    message: string,
    data?: any,
    priority: "low" | "medium" | "high" = "medium"
  ): Promise<{ success: boolean; emailSent?: boolean; smsSent?: boolean; error?: string }> => {
    setLoading(true);
    setError(null);

    try {
      // Get user's alert preferences
      const { data: preferences, error: prefError } = await supabase
        .from("alert_preferences")
        .select("*")
        .eq("user_id", userId)
        .eq("alert_type", alertType)
        .eq("enabled", true)
        .single();

      if (prefError || !preferences) {
        return { success: false, error: "Alert preferences not found or disabled" };
      }

      // Get user profile for contact info
      const { data: profile, error: profileError } = await supabase
        .from("user_profiles")
        .select("phone_number, email")
        .eq("user_id", userId)
        .single();

      if (profileError && profileError.code !== "PGRST116") {
        return { success: false, error: "Failed to fetch user profile" };
      }

      // Get user email from auth
      const { data: { user } } = await supabase.auth.getUser();
      const userEmail = user?.email;

      let emailSent = false;
      let smsSent = false;
      const deliveryMethod = preferences.delivery_method;

      // Send email if enabled
      if ((deliveryMethod === "email" || deliveryMethod === "both") && userEmail) {
        try {
          const { error: emailError } = await supabase.functions.invoke('send-email', {
            body: {
              to: userEmail,
              subject: `[${priority.toUpperCase()}] ${title}`,
              message: formatEmailMessage(title, message, data),
            }
          });

          if (!emailError) {
            emailSent = true;
          }
        } catch (emailErr) {
          console.error("Email sending failed:", emailErr);
        }
      }

      // Send SMS if enabled and phone number exists
      if ((deliveryMethod === "sms" || deliveryMethod === "both") && profile?.phone_number) {
        try {
          const { error: smsError } = await supabase.functions.invoke('send-sms', {
            body: {
              to: profile.phone_number,
              message: formatSMSMessage(title, message, priority),
            }
          });

          if (!smsError) {
            smsSent = true;
          }
        } catch (smsErr) {
          console.error("SMS sending failed:", smsErr);
        }
      }

      // Log the alert in alert_history
      await supabase.from("alert_history").insert({
        user_id: userId,
        alert_type: alertType,
        severity: priority,
        title,
        message,
        data: data || {},
        email_sent: emailSent,
        sms_sent: smsSent,
        read: false,
        dismissed: false,
      });

      return {
        success: emailSent || smsSent,
        emailSent,
        smsSent,
      };

    } catch (err: any) {
      console.error("Alert notification error:", err);
      setError(err.message || "Failed to send alert notification");
      return { success: false, error: err.message };
    } finally {
      setLoading(false);
    }
  }, []);

  const sendPriceAlert = useCallback(async (
    userId: string,
    assetName: string,
    currentPrice: number,
    targetPrice: number,
    isAboveTarget: boolean
  ) => {
    const direction = isAboveTarget ? "above" : "below";
    const title = `Price Alert: ${assetName}`;
    const message = `${assetName} is now ${direction} your target price of $${targetPrice.toFixed(2)}. Current price: $${currentPrice.toFixed(2)}.`;

    return sendAlertNotification(
      userId,
      "price_alerts",
      title,
      message,
      {
        asset_name: assetName,
        current_price: currentPrice,
        target_price: targetPrice,
        direction,
      },
      "high"
    );
  }, [sendAlertNotification]);

  const sendRiskAlert = useCallback(async (
    userId: string,
    riskType: string,
    riskMessage: string,
    riskData?: any
  ) => {
    const title = `Risk Alert: ${riskType}`;
    const message = riskMessage;

    return sendAlertNotification(
      userId,
      "risk_alerts",
      title,
      message,
      riskData,
      "high"
    );
  }, [sendAlertNotification]);

  const sendReminderAlert = useCallback(async (
    userId: string,
    reminderType: string,
    reminderTitle: string,
    reminderMessage: string,
    dueDate: string,
    reminderData?: any
  ) => {
    return sendAlertNotification(
      userId,
      "reminders",
      reminderTitle,
      reminderMessage,
      {
        reminder_type: reminderType,
        due_date: dueDate,
        ...reminderData,
      },
      "medium"
    );
  }, [sendAlertNotification]);

  const sendPortfolioDigest = useCallback(async (
    userId: string,
    digestData: any
  ) => {
    const title = "📊 Your Portfolio Digest";
    const message = formatDigestMessage(digestData);

    return sendAlertNotification(
      userId,
      "portfolio_digest",
      title,
      message,
      digestData,
      "low"
    );
  }, [sendAlertNotification]);

  return {
    sendAlertNotification,
    sendPriceAlert,
    sendRiskAlert,
    sendReminderAlert,
    sendPortfolioDigest,
    loading,
    error,
  };
}

// Helper functions
function formatEmailMessage(title: string, message: string, data?: any): string {
  let emailContent = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 20px; border-radius: 10px 10px 0 0;">
        <h1 style="margin: 0; font-size: 24px;">${title}</h1>
      </div>
      <div style="background: #f9fafb; padding: 20px; border-radius: 0 0 10px 10px; border: 1px solid #e5e7eb;">
        <p style="font-size: 16px; line-height: 1.5; color: #374151; margin: 0 0 20px 0;">${message}</p>
        ${data ? formatDataSection(data) : ''}
        <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
          <p style="font-size: 12px; color: #6b7280; margin: 0;">
            This alert was sent from your Investment Tracking App. 
            <br>You can manage your alert preferences in the app settings.
          </p>
        </div>
      </div>
    </div>
  `;
  return emailContent;
}

function formatSMSMessage(title: string, message: string, priority: "low" | "medium" | "high"): string {
  const priorityEmoji = priority === "high" ? "🚨" : priority === "medium" ? "⚠️" : "ℹ️";
  return `${priorityEmoji} ${title}\n\n${message}`;
}

function formatDigestMessage(digestData: any): string {
  const changeEmoji = digestData.dayChangePercent >= 0 ? "📈" : "📉";
  const changeSign = digestData.dayChangePercent >= 0 ? "+" : "";
  
  let message = `${changeEmoji} Portfolio Update\n\n`;
  message += `💰 Total Worth: $${digestData.totalWorth?.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || "N/A"}\n`;
  message += `${changeEmoji} Change: ${changeSign}$${digestData.dayChange?.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || "N/A"} (${changeSign}${digestData.dayChangePercent?.toFixed(2) || "N/A"}%)\n\n`;

  if (digestData.alerts && digestData.alerts.length > 0) {
    message += `⚠️ Alerts:\n`;
    digestData.alerts.forEach((alert: string) => {
      message += `• ${alert}\n`;
    });
    message += `\n`;
  }

  if (digestData.recommendations && digestData.recommendations.length > 0) {
    message += `💡 Recommendations:\n`;
    digestData.recommendations.forEach((rec: string) => {
      message += `• ${rec}\n`;
    });
  }

  return message;
}

function formatDataSection(data: any): string {
  if (!data || typeof data !== "object") return "";

  let html = "<div style='background: white; padding: 15px; border-radius: 8px; margin: 15px 0;'>";
  html += "<h3 style='margin: 0 0 10px 0; color: #111827; font-size: 16px;'>Details</h3>";
  
  Object.entries(data).forEach(([key, value]) => {
    if (key !== "reminder_type" && key !== "due_date") {
      const label = key.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase());
      const displayValue = typeof value === "number" && value > 1000 
        ? `$${value.toLocaleString()}` 
        : String(value);
      
      html += `
        <div style='display: flex; justify-content: space-between; padding: 5px 0; border-bottom: 1px solid #f3f4f6;'>
          <span style='color: #6b7280; font-size: 14px;'>${label}:</span>
          <span style='color: #111827; font-weight: 500; font-size: 14px;'>${displayValue}</span>
        </div>
      `;
    }
  });
  
  html += "</div>";
  return html;
}
