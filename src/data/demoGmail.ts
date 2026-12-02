import type { GmailEmailItem } from '../types/vaani';
import { getLocalDatePartsFromMs } from '../services/gmailClassifier';

function makeTodayDateMs(minutesAgo: number): number {
  const now = new Date();
  const todayMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    1,
    0,
    0
  ).getTime();
  return Math.max(todayMidnight, now.getTime() - minutesAgo * 60 * 1000);
}

function makePastDaysMs(daysAgo: number, hour24: number, minute: number): number {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour24, minute, 0, 0);
  return d.getTime();
}

export function buildDemoGmailEmails(accountEmail = 'demo.user@gmail.com'): GmailEmailItem[] {
  const specs: Array<
    Omit<GmailEmailItem, 'receivedAtIso' | 'dateKey' | 'dateLabel' | 'timeLabel' | 'accountId' | 'accountEmail' | 'isDemo'>
  > = [
    {
      id: 'gm_demo_1',
      gmailMessageId: 'demo-1',
      threadId: 'thread-demo-1',
      senderName: 'HDFC Bank Alerts',
      senderEmail: 'alerts@hdfcbank.net',
      toRecipients: accountEmail,
      subject: 'Your HDFC Bank Credit Card Statement for this month is ready',
      snippet:
        'Total Amount Due: ₹6,450. Minimum Amount Due: ₹325. Payment due date is 18th of this month.',
      textBody:
        'Dear Customer,\n\nYour HDFC Bank Millennia Credit Card e-statement is now available.\n\nTotal Amount Due: ₹6,450\nMinimum Amount Due: ₹325\nDue Date: 18th of this month\n\nPlease pay before the due date to avoid late fee charges.',
      htmlBody:
        '<p>Dear Customer,</p><p>Your <strong>HDFC Bank Millennia Credit Card</strong> e-statement is now available.</p><ul><li>Total Amount Due: <strong>₹6,450</strong></li><li>Minimum Amount Due: ₹325</li><li>Payment Due Date: <strong>18th of this month</strong></li></ul><p>Please complete your payment on time via NetBanking or UPI.</p>',
      receivedAtMs: makeTodayDateMs(22),
      category: 'Finance & Banking',
      isUnread: true,
      hasAttachments: true,
      attachments: [
        {
          attachmentId: 'att-demo-1',
          filename: 'HDFC_Statement_Current.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 284120,
        },
      ],
      extractedInfo: 'Amount: ₹6,450 · Statement ready with PDF',
      labelIds: ['INBOX', 'UNREAD'],
    },
    {
      id: 'gm_demo_2',
      gmailMessageId: 'demo-2',
      threadId: 'thread-demo-2',
      senderName: 'Priya Sharma',
      senderEmail: 'priya.sharma@gmail.com',
      toRecipients: accountEmail,
      subject: 'Sunday family lunch & Papa ji medicine list',
      snippet:
        'Namaste Bhaiya, sharing the updated medicine list and timing for Sunday afternoon lunch at home.',
      textBody:
        'Namaste Bhaiya,\n\nSharing the updated medicine prescription photo and confirming Sunday 1:30 PM lunch at home. Please bring the sugar-free sweets Maa likes.\n\nSee you on Sunday!\nPriya',
      receivedAtMs: makeTodayDateMs(68),
      category: 'Personal',
      isUnread: true,
      hasAttachments: true,
      attachments: [
        {
          attachmentId: 'att-demo-2',
          filename: 'Papa_Medicine_Schedule.jpg',
          mimeType: 'image/jpeg',
          sizeBytes: 152400,
        },
      ],
      extractedInfo: 'Family lunch Sunday 1:30 PM · Prescription attached',
      labelIds: ['INBOX', 'UNREAD'],
    },
    {
      id: 'gm_demo_3',
      gmailMessageId: 'demo-3',
      threadId: 'thread-demo-3',
      senderName: 'IRCTC eTicketing',
      senderEmail: 'ticketadmin@irctc.co.in',
      toRecipients: accountEmail,
      subject: 'Electronic Reservation Slip - Train 12554 Vaishali Express (PNR: 4829104512)',
      snippet:
        'Booking Confirmed! Coach B3, Berth 21 (Lower). Departure 08:40 PM from New Delhi to Sitamarhi.',
      textBody:
        'IRCTC e-Ticketing Service\n\nPNR Number: 4829104512\nTrain: 12554 Vaishali Superfast Express\nStatus: Confirmed (CNF) · Coach B3, Berth 21 Lower\nBoarding: New Delhi (NDLS) at 08:40 PM.\nPlease carry original government ID while travelling.',
      htmlBody:
        '<p><strong>IRCTC e-Ticketing Service</strong></p><p>Your train ticket is <strong>Confirmed (CNF)</strong>.</p><p>PNR: <strong>4829104512</strong><br/>Train: 12554 Vaishali Express<br/>Coach B3, Berth 21 (Lower)</p><p>Departure at 08:40 PM. Please carry an original photo ID.</p>',
      receivedAtMs: makeTodayDateMs(135),
      category: 'Travel & Bookings',
      isUnread: false,
      hasAttachments: true,
      attachments: [
        {
          attachmentId: 'att-demo-3',
          filename: 'IRCTC_Ticket_PNR_4829104512.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 98340,
        },
      ],
      extractedInfo: 'PNR: 4829104512 · Coach B3 Berth 21 · Departure 08:40 PM',
      labelIds: ['INBOX'],
    },
    {
      id: 'gm_demo_4',
      gmailMessageId: 'demo-4',
      threadId: 'thread-demo-4',
      senderName: 'Rohan Verma (Project Lead)',
      senderEmail: 'rohan.verma@companywork.in',
      toRecipients: accountEmail,
      subject: 'Quarterly review meeting agenda & presentation deck',
      snippet:
        'Hi team, please review the attached Q3 client metrics slide deck before tomorrow 11 AM review.',
      textBody:
        'Hi team,\n\nPlease review the attached Q3 client metrics presentation before our review call tomorrow at 11:00 AM.\n\nKey items to discuss:\n1. Regional onboarding numbers\n2. Support turnaround improvements\n3. Next quarter roadmap\n\nBest regards,\nRohan',
      receivedAtMs: makePastDaysMs(1, 16, 40),
      category: 'Professional / Work',
      isUnread: true,
      hasAttachments: true,
      attachments: [
        {
          attachmentId: 'att-demo-4',
          filename: 'Q3_Client_Metrics_Deck.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 1240500,
        },
      ],
      extractedInfo: 'Meeting tomorrow 11:00 AM · Presentation attached',
      labelIds: ['INBOX', 'UNREAD'],
    },
    {
      id: 'gm_demo_5',
      gmailMessageId: 'demo-5',
      threadId: 'thread-demo-5',
      senderName: 'Flipkart Deals',
      senderEmail: 'offers@flipkart-promos.in',
      toRecipients: accountEmail,
      subject: 'Flat 35% OFF on Kitchen & Winter Home Appliances + Extra Bank Cashback',
      snippet:
        'Use coupon SAVE35 at checkout on mixer grinders, geysers and induction cooktops. Offer valid till Sunday.',
      textBody:
        'Weekend Kitchen & Home Appliances Sale!\n\nGet Flat 35% OFF plus 10% instant bank discount on top brands.\nCoupon Code: SAVE35\nValid until Sunday midnight.',
      receivedAtMs: makePastDaysMs(1, 10, 15),
      category: 'Offers & Promotions',
      isUnread: false,
      hasAttachments: false,
      attachments: [],
      extractedInfo: '35% OFF · Coupon: SAVE35',
      labelIds: ['INBOX', 'CATEGORY_PROMOTIONS'],
    },
    {
      id: 'gm_demo_6',
      gmailMessageId: 'demo-6',
      threadId: 'thread-demo-6',
      senderName: 'LinkedIn Notifications',
      senderEmail: 'notifications@linkedin.com',
      toRecipients: accountEmail,
      subject: 'Ankit Kumar and 3 others viewed your profile this week',
      snippet:
        'See who is looking at your profile and catch up with recent updates from your network.',
      textBody:
        'Hi,\n\nAnkit Kumar (Operations Manager) and 3 people from Bengaluru & Patna viewed your profile this week.\nCongratulate Rahul on his 4-year work anniversary.',
      receivedAtMs: makePastDaysMs(3, 14, 25),
      category: 'Social',
      isUnread: false,
      hasAttachments: false,
      attachments: [],
      labelIds: ['INBOX', 'CATEGORY_SOCIAL'],
    },
    {
      id: 'gm_demo_7',
      gmailMessageId: 'demo-7',
      threadId: 'thread-demo-7',
      senderName: 'SBI YONO Alerts',
      senderEmail: 'onlinesbi@sbi.co.in',
      toRecipients: accountEmail,
      subject: 'UPI AutoPay Mandate Alert: JioFiber ₹706 scheduled in 3 days',
      snippet:
        'Your recurring JioFiber broadband AutoPay of ₹706 is scheduled to debit from SBI A/c XX4821.',
      textBody:
        'Dear SBI Customer,\n\nYour recurring UPI AutoPay mandate for JioFiber Broadband (₹706) is scheduled for debit in 3 days from A/c XX4821. Please maintain sufficient balance.',
      receivedAtMs: makePastDaysMs(5, 9, 50),
      category: 'Finance & Banking',
      isUnread: false,
      hasAttachments: false,
      attachments: [],
      extractedInfo: 'AutoPay ₹706 · JioFiber in 3 days',
      labelIds: ['INBOX'],
    },
    {
      id: 'gm_demo_8',
      gmailMessageId: 'demo-8',
      threadId: 'thread-demo-8',
      senderName: 'IndiGo Airlines',
      senderEmail: 'reservations@goindigo.in',
      toRecipients: accountEmail,
      subject: 'Web Check-In Open: Flight 6E-2145 PAT to DEL',
      snippet:
        'Check in online now to select your preferred seat and download your boarding pass.',
      textBody:
        'Hello Traveller,\n\nWeb check-in is now open for IndiGo flight 6E-2145 from Patna (PAT) to New Delhi (DEL).\nBooking Ref: K8M4P2\nPlease arrive at the airport 2 hours before departure.',
      receivedAtMs: makePastDaysMs(12, 18, 10),
      category: 'Travel & Bookings',
      isUnread: false,
      hasAttachments: false,
      attachments: [],
      extractedInfo: 'Flight 6E-2145 · Ref K8M4P2',
      labelIds: ['INBOX'],
    },
    {
      id: 'gm_demo_9',
      gmailMessageId: 'demo-9',
      threadId: 'thread-demo-9',
      senderName: 'Community Resident Welfare Notice',
      senderEmail: 'secretary@greenparkrwa.org',
      toRecipients: accountEmail,
      subject: 'Water tank cleaning & lift maintenance notice for Block B',
      snippet:
        'Overhead water tank cleaning is scheduled between 10 AM and 1 PM next Tuesday.',
      textBody:
        'Dear Residents,\n\nPlease store drinking water in advance. Overhead tank cleaning for Block B will take place from 10:00 AM to 1:00 PM.\nLift servicing will follow at 2:30 PM.\n\nThank you,\nGreen Park RWA',
      receivedAtMs: makePastDaysMs(22, 11, 5),
      category: 'Other',
      isUnread: false,
      hasAttachments: false,
      attachments: [],
      labelIds: ['INBOX'],
    },
    {
      id: 'gm_demo_10',
      gmailMessageId: 'demo-10',
      threadId: 'thread-demo-10',
      senderName: 'Amazon India',
      senderEmail: 'store-news@amazon.in',
      toRecipients: accountEmail,
      subject: 'Great Indian Deals: Save ₹1,500 on mixer grinders & winter warmers',
      snippet:
        'Handpicked deals with up to 40% off and instant bank discounts on eligible orders.',
      textBody:
        'Top Deals for Your Home:\nSave up to ₹1,500 on kitchen essentials and winter room heaters with free delivery.',
      receivedAtMs: makePastDaysMs(44, 15, 30),
      category: 'Offers & Promotions',
      isUnread: false,
      hasAttachments: false,
      attachments: [],
      extractedInfo: 'Save ₹1,500 · Up to 40% off',
      labelIds: ['INBOX', 'CATEGORY_PROMOTIONS'],
    },
  ];

  return specs.map((spec) => {
    const parts = getLocalDatePartsFromMs(spec.receivedAtMs);
    return {
      ...spec,
      accountId: 'demo-gmail-1',
      accountEmail,
      receivedAtIso: new Date(spec.receivedAtMs).toISOString(),
      dateKey: parts.dateKey,
      dateLabel: parts.dateLabel,
      timeLabel: parts.timeLabel,
      isDemo: true,
    };
  });
}
