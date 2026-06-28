/**
 * Common interface every outbound notification channel implements.
 * This is the seam that makes WhatsApp Business API a config swap later,
 * not a rewrite of every place that sends a reminder.
 */
export interface NotificationProvider {
  send(to: string, message: string, subject?: string): Promise<void>;
}

export class EmailProvider implements NotificationProvider {
  async send(to: string, message: string, subject = "Mediwave Collections Notice") {
    // Wire up Nodemailer/SES here in Phase 6. Stubbed for now so the interface is in place.
    console.log(`[email-provider] would send to ${to}: "${subject}" — ${message}`);
  }
}

export class WhatsAppProvider implements NotificationProvider {
  async send(to: string, message: string) {
    // Plug in WhatsApp Business API (Meta Cloud API or a BSP like Gupshup/Twilio) here.
    // Until WHATSAPP_PROVIDER env var is set to a real provider, this just logs.
    console.log(`[whatsapp-provider] would send to ${to}: ${message}`);
  }
}

export const getNotificationProvider = (channel: "EMAIL" | "WHATSAPP"): NotificationProvider => {
  if (channel === "WHATSAPP") return new WhatsAppProvider();
  return new EmailProvider();
};
