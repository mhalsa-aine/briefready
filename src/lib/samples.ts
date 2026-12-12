export interface SampleRequest {
  id: string;
  label: string;
  channel: string;
  text: string;
}

export const SAMPLE_REQUESTS: SampleRequest[] = [
  {
    id: "bakery",
    label: "Bakery Website (WhatsApp)",
    channel: "WhatsApp",
    text: "Hi, we need a modern website for our bakery quickly. Should have our menu and an order form. We will send photos later.",
  },
  {
    id: "minimal",
    label: "Ultra-Vague 4-Word Prompt",
    channel: "DM",
    text: "Build a modern website quickly",
  },
  {
    id: "portfolio",
    label: "Portfolio + Blog (Email)",
    channel: "Email",
    text: "Hey! Looking for a clean portfolio site with a blog and a contact page. I already have my domain on GoDaddy and will write the bio myself. Need it live by 25th December if possible, budget is around 15k INR. Let me know what you need from me!",
  },
  {
    id: "ecommerce",
    label: "Store Redesign (Slack/Chat)",
    channel: "Chat",
    text: "We want to redesign our online clothing store so it feels simple and premium like Zara. Must support UPI payments, size filters, and WhatsApp order updates. Need it ASAP before the festive sale. Our team has product photos ready in Google Drive.",
  },
];
