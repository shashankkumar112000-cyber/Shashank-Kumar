import type { NewsletterItem } from '../types/vaani';
import { formatOffsetDateParts } from '../services/newsletterClient';

import voiceAiImg from '../assets/images/nl_voice_ai_india_1795717146314.jpg';
import indianStartupsImg from '../assets/images/nl_indian_startups_1795717147201.jpg';
import spaceWeatherImg from '../assets/images/nl_space_weather_sat_1795717146390.jpg';
import cleanEnergyImg from '../assets/images/nl_clean_energy_grid_1795717147848.jpg';
import solarAgritechImg from '../assets/images/nl_solar_agritech_1795717148771.jpg';
import offlineTechImg from '../assets/images/nl_offline_mobile_tech_1795717148566.jpg';

export function getDemoNewsletters(): NewsletterItem[] {
  const today1 = formatOffsetDateParts(0, 7, 30);
  const today2 = formatOffsetDateParts(0, 9, 15);
  const today3 = formatOffsetDateParts(0, 11, 5);
  const yest1 = formatOffsetDateParts(1, 8, 20);
  const yest2 = formatOffsetDateParts(1, 17, 45);
  const days2a = formatOffsetDateParts(2, 7, 50);
  const days2b = formatOffsetDateParts(2, 16, 10);
  const days3 = formatOffsetDateParts(3, 9, 0);
  const days4 = formatOffsetDateParts(4, 10, 30);
  const days5 = formatOffsetDateParts(5, 8, 15);

  return [
    {
      id: 'demo-nl-1',
      subject: "Voice AI in Regional Languages Is Reaching Rural India's Smartphones",
      senderName: 'The India AI Dispatch',
      senderEmail: 'dispatch@indiaai-weekly.in',
      category: 'Technology & AI',
      ...today1,
      snippet:
        'How conversational speech models in Hindi, Marathi, Tamil and Bhojpuri are helping first-time smartphone users read bank alerts and government notices without typing.',
      thumbnailUrl: voiceAiImg,
      htmlBody: `
        <p>Good morning, readers. Over the past twelve months, the biggest shift in Indian consumer technology has not happened inside English-first desktop apps—it has happened inside voice buttons on budget Android phones.</p>
        <img src="${voiceAiImg}" alt="Indian elder listening to regional voice technology on a smartphone" />
        <h2>Why Voice-First Design Matters Now</h2>
        <p>Millions of families receive critical utility bills, pension updates, and hospital reminders exclusively as dense English SMS or email notifications. New multilingual speech pipelines now let users ask natural mixed-language questions and hear answers back at a comfortable pace.</p>
        <ul>
          <li><strong>Code-switching accuracy:</strong> Modern speech recognisers handle natural Hinglish and regional mixes far better than rigid keyword menus.</li>
          <li><strong>Audio clarity for elders:</strong> Adjustable playback speed and plain-language summaries reduce reliance on younger relatives for everyday messages.</li>
          <li><strong>Privacy safeguards:</strong> Sensitive codes like bank OTPs and delivery PINs stay masked by default unless explicitly viewed.</li>
        </ul>
        <blockquote>“When a grandmother in Gaya or Nashik can simply tap a microphone and ask whether her pension arrived, technology finally stops feeling foreign.”</blockquote>
        <p>In Friday's issue, we look at how state health portals are testing voice-guided appointment confirmations across district hospitals.</p>
      `,
      textBody:
        'Over the past twelve months, the biggest shift in Indian consumer technology has happened inside voice buttons on budget Android phones, helping users understand bank alerts and bills in regional languages.',
      sourceType: 'demo',
      isDemo: true,
    },
    {
      id: 'demo-nl-2',
      subject: 'Bengaluru & Pune SaaS Founders Double Down on Vernacular Tools',
      senderName: 'Morning Signal India',
      senderEmail: 'editors@morningsignal.in',
      category: 'Indian Business & Startups',
      ...today2,
      snippet:
        'Early-stage software teams are shifting focus from US enterprise seats to GST-ready billing, voice inventory logs and WhatsApp-friendly storefronts for small Indian merchants.',
      thumbnailUrl: indianStartupsImg,
      htmlBody: `
        <p>Welcome to Thursday's <strong>Morning Signal India</strong>. Across Bengaluru, Pune, and Jaipur, a new wave of B2B startups is discovering durable revenue by building software tailored for family-run shops and regional distributors.</p>
        <img src="${indianStartupsImg}" alt="Startup founders collaborating around laptops in a sunlit Bengaluru office" />
        <h2>Three Trends From This Quarter's Seed Deals</h2>
        <ul>
          <li><strong>Zero-training onboarding:</strong> Shopkeepers prefer tools where they can speak an invoice entry in Hindi or Gujarati rather than fill multi-tab spreadsheets.</li>
          <li><strong>UPI reconciliation built in:</strong> Small businesses save up to 4 hours a week when digital payment alerts automatically match supplier bills.</li>
          <li><strong>Low-bandwidth reliability:</strong> Apps engineered to sync cleanly over patchy 4G networks see twice the daily retention in Tier-2 towns.</li>
        </ul>
        <p>Analysts expect vernacular merchant software to remain one of the steadier segments in Indian startup funding through 2027.</p>
      `,
      textBody:
        'Across Bengaluru, Pune, and Jaipur, B2B startups are building voice-friendly billing and UPI reconciliation tools tailored for Tier-2 and Tier-3 merchants.',
      sourceType: 'demo',
      isDemo: true,
    },
    {
      id: 'demo-nl-3',
      subject: 'RBI Digital Payment Guidelines & Fixed Deposit Rates Explained Simply',
      senderName: 'RupeeWise Brief',
      senderEmail: 'brief@rupeewise.co.in',
      category: 'Finance & Economy',
      ...today3,
      snippet:
        'What senior citizens should check this quarter: revised FD interest slabs at public-sector banks, UPI safety rules, and why you never need to share a screen-sharing code.',
      htmlBody: `
        <p>Namaste! Welcome to this week's <strong>RupeeWise Brief</strong>—clear money notes without complicated banking jargon.</p>
        <h2>1. Senior Citizen Fixed Deposit Window</h2>
        <p>Several public and private banks continue to offer an extra 0.50% annual interest for depositors aged 60 and above on tenures between 18 months and 3 years. Before breaking an older deposit, always check whether the premature penalty outweighs the new rate.</p>
        <h2>2. Three Golden Rules for Safe UPI & SMS Alerts</h2>
        <ul>
          <li><strong>Receiving money never needs a PIN:</strong> You only enter your UPI PIN when sending money out of your account.</li>
          <li><strong>Verify SMS sender headers:</strong> Genuine bank alerts arrive with official sender IDs and never ask you to install remote-control apps.</li>
          <li><strong>Check monthly totals:</strong> Reviewing small recurring food, recharge, and kirana spends once a month keeps household budgets predictable.</li>
        </ul>
        <p>Reply to tell us which banking term you would like us to break down next Sunday.</p>
      `,
      textBody:
        'What senior citizens should check this quarter: revised FD interest slabs, UPI safety reminders (never enter a PIN to receive money), and simple monthly budget habits.',
      sourceType: 'demo',
      isDemo: true,
    },
    {
      id: 'demo-nl-4',
      subject: "ISRO's Next-Gen Weather Satellites Will Improve Village-Level Monsoon Alerts",
      senderName: 'Vigyan Horizon',
      senderEmail: 'journal@vigyanhorizon.org',
      category: 'Science & Research',
      ...yest1,
      snippet:
        'Higher-resolution cloud imaging and faster coastal telemetry aim to give farmers and district disaster teams sharper 48-hour rainfall forecasts.',
      thumbnailUrl: spaceWeatherImg,
      htmlBody: `
        <p>In yesterday's briefing from Bengaluru and Ahmedabad space research centres, scientists shared new details on how upcoming meteorological payloads will sharpen local weather forecasting across India.</p>
        <img src="${spaceWeatherImg}" alt="Earth observation weather satellite orbiting above India's coastline" />
        <h2>What Changes for Everyday Citizens?</h2>
        <p>Older weather satellites scanned large regional grids every few hours. The upgraded infrared and microwave sounders capture finer moisture shifts over the Arabian Sea and Bay of Bengal, helping meteorologists issue block-level advisories earlier.</p>
        <ul>
          <li><strong>Farming schedules:</strong> Accurate short-range rain warnings help farmers time sowing and protect harvested grain from sudden showers.</li>
          <li><strong>Coastal safety:</strong> Fishermen and port authorities receive clearer cyclone track updates up to 72 hours ahead.</li>
        </ul>
        <p>The India Meteorological Department plans to pair these satellite feeds with regional SMS and voice alerts ahead of next monsoon.</p>
      `,
      textBody:
        'Upgraded weather satellite sensors over the Arabian Sea and Bay of Bengal will deliver sharper block-level rainfall and cyclone advisories for farmers and coastal communities.',
      sourceType: 'demo',
      isDemo: true,
    },
    {
      id: 'demo-nl-5',
      subject: 'National Scholarship Deadlines & Free Skill Certifications Closing Next Month',
      senderName: 'Shiksha & Careers Weekly',
      senderEmail: 'hello@shikshacareers.in',
      category: 'Education & Career Opportunities',
      ...yest2,
      snippet:
        'Key renewal dates for post-matric scholarships, free SWAYAM technical courses, and state student credit card verification steps to finish early.',
      htmlBody: `
        <p>Dear students and parents, here is your weekly roundup of verified education notices and career opportunities so you never miss an important deadline.</p>
        <h2>Important Dates to Note</h2>
        <ul>
          <li><strong>National Scholarship Portal (NSP):</strong> Keep Aadhaar seeding and institute verification ready at least 10 days before the closing window to avoid portal traffic.</li>
          <li><strong>SWAYAM & NPTEL Free Courses:</strong> Enrolment for beginner Python, accounting, and spoken communication modules remains open at zero tuition cost.</li>
          <li><strong>State Student Credit Cards:</strong> Watch your registered SMS carefully for document verification appointment slots from your district DRCC office.</li>
        </ul>
        <blockquote>Tip: Always keep a copy of your fee receipt and bonafide certificate saved cleanly on your phone before starting an online renewal.</blockquote>
      `,
      textBody:
        'Weekly roundup of National Scholarship Portal renewal tips, free SWAYAM courses, and district verification reminders for students.',
      sourceType: 'demo',
      isDemo: true,
    },
    {
      id: 'demo-nl-6',
      subject: 'Global Clean-Grid Investment Surpasses Coal for Third Straight Quarter',
      senderName: 'Worldline Morning',
      senderEmail: 'morning@worldlinedesk.com',
      category: 'Global News',
      ...days2a,
      snippet:
        'New international energy tracker figures highlight rapid grid battery expansion across Asia, Europe and Latin America as solar equipment costs hit historic lows.',
      thumbnailUrl: cleanEnergyImg,
      htmlBody: `
        <p>Good morning from the <strong>Worldline Morning</strong> desk. Fresh quarterly figures from global grid planners show utility-scale solar paired with battery storage outpacing new thermal generation commitments across three continents.</p>
        <img src="${cleanEnergyImg}" alt="Solar panels and wind turbines across green hills at golden hour" />
        <h2>Why Grid Batteries Are the Real Story</h2>
        <p>Generating solar electricity at noon is now inexpensive in most sunny countries; storing it cleanly for evening peak demand between 6 PM and 10 PM has become the central engineering focus.</p>
        <ul>
          <li>Falling lithium-iron-phosphate battery pack prices are helping power utilities replace costly diesel backup generators.</li>
          <li>India, Spain, and Brazil recorded their highest single-month renewable dispatch shares this autumn.</li>
        </ul>
      `,
      textBody:
        'Global renewable and battery storage investments outpaced coal commitments for a third consecutive quarter as evening grid storage costs fall.',
      sourceType: 'demo',
      isDemo: true,
    },
    {
      id: 'demo-nl-7',
      subject: "Why UPI Lite Is Becoming Every Small Kirana Shop's Favourite Payment Option",
      senderName: 'Finshots Daily',
      senderEmail: 'daily@finshots-reader.in',
      category: 'Finance & Economy',
      ...days2b,
      snippet:
        'Smaller ₹20 and ₹50 chai or vegetable payments no longer clutter bank passbooks or fail during busy evening rush hours—here is how the on-device wallet works.',
      htmlBody: `
        <p>In today's <strong>Finshots Daily</strong>, we look at a quiet change happening at tea stalls, metro counters, and neighbourhood vegetable carts across India.</p>
        <h2>The Problem With Tiny Bank Transactions</h2>
        <p>Previously, even buying a ₹15 packet of milk sent a full debit request to your bank's core server. During 6 PM rush hour, busy servers meant spinning payment screens—and passbooks filled up with dozens of tiny ₹10 and ₹20 lines.</p>
        <h2>How UPI Lite Solves It</h2>
        <ul>
          <li>You load a small amount (for example ₹500 or ₹1,000) into an on-device UPI Lite wallet once.</li>
          <li>Small daily purchases under ₹500 pay out in under a second without needing your UPI PIN each time.</li>
          <li>Your main bank statement stays clean, showing only the single top-up entry.</li>
        </ul>
      `,
      textBody:
        'How UPI Lite keeps small daily kirana and chai payments instant even during busy evening hours while keeping bank passbooks clutter-free.',
      sourceType: 'demo',
      isDemo: true,
    },
    {
      id: 'demo-nl-8',
      subject: 'Solar Cold-Storage Units Built by Tier-2 Engineers Are Cutting Farm Waste',
      senderName: 'Bharat Makers Journal',
      senderEmail: 'makers@bharatjournal.in',
      category: 'Innovation & Entrepreneurship',
      ...days3,
      snippet:
        'Modular off-grid cooling rooms installed near village mandis are helping tomato and leafy-green growers hold produce for 6 extra days without diesel generators.',
      thumbnailUrl: solarAgritechImg,
      htmlBody: `
        <p>Every summer and autumn, small vegetable growers face steep price drops when perishable crops must be sold the very same afternoon. A cohort of mechanical engineers from Nashik and Indore has spent three years tackling this exact bottleneck.</p>
        <img src="${solarAgritechImg}" alt="Solar-powered cold storage unit at an Indian rural farm cooperative" />
        <h2>Built for Village Power Realities</h2>
        <p>Instead of relying on uninterrupted three-phase grid supply, their 5-tonne modular chambers use rooftop solar panels paired with thermal ice banks that keep internal temperatures steady overnight.</p>
        <ul>
          <li>Farmers cooperatives rent crate space on a simple per-day basis rather than buying expensive machinery.</li>
          <li>Post-harvest spoilage on tomatoes, okra, and coriander dropped by more than 40% during pilot trials.</li>
        </ul>
      `,
      textBody:
        'Modular solar cold rooms with thermal ice banks are helping village cooperatives preserve vegetables for up to six extra days without diesel power.',
      sourceType: 'demo',
      isDemo: true,
    },
    {
      id: 'demo-nl-9',
      subject: 'How Apprenticeship Programs in Electronics Manufacturing Are Hiring Across States',
      senderName: 'Campus & Craft',
      senderEmail: 'team@campusandcraft.in',
      category: 'Education & Career Opportunities',
      ...days4,
      snippet:
        'ITI graduates and diploma holders in Tamil Nadu, Uttar Pradesh and Gujarat are seeing structured paid shop-floor apprenticeships in PCB assembly and EV testing.',
      htmlBody: `
        <p>Welcome to <strong>Campus & Craft</strong>. This week we examine practical pathways into India's expanding electronics and EV component plants for ITI and polytechnic students.</p>
        <h2>What Employers Are Looking For</h2>
        <ul>
          <li><strong>Precision testing & soldering fundamentals:</strong> Hands-on familiarity with multimeters, quality inspection checklists, and safety protocols counts far more than rote theory.</li>
          <li><strong>NAPS registration:</strong> Ensure your profile on the National Apprenticeship Promotion Scheme portal has verified bank and Aadhaar details so monthly stipends arrive smoothly.</li>
          <li><strong>Workplace communication:</strong> Reading basic equipment manuals and safety alerts remains a prized skill on modern assembly lines.</li>
        </ul>
      `,
      textBody:
        'Practical guide for ITI and diploma students applying to electronics assembly and EV testing apprenticeships through the NAPS portal.',
      sourceType: 'demo',
      isDemo: true,
    },
    {
      id: 'demo-nl-10',
      subject: 'Low-Power Offline Translators: How Tiny Models Run Without Mobile Data',
      senderName: 'Future Craft Weekly',
      senderEmail: 'weekly@futurecraft.io',
      category: 'Technology & AI',
      ...days5,
      snippet:
        'Compressed language models under 300 MB now translate common medical, banking and travel phrases directly on mid-range phones even in low-network areas.',
      thumbnailUrl: offlineTechImg,
      htmlBody: `
        <p>Hello builders and curious readers. While cloud AI models get most headlines, some of the most practical engineering work this year focuses on shrinking language models to fit inside everyday phones.</p>
        <img src="${offlineTechImg}" alt="Smartphone beside spectacles and tea cup on a clean stone desk" />
        <h2>Why On-Device Translation Matters</h2>
        <p>Inside rural clinics, train stations, and crowded markets, mobile data frequently slows down. Quantized 4-bit language models let a phone translate essential instructions locally in milliseconds—with zero data charges and full privacy.</p>
        <ul>
          <li>Smaller memory footprint means phones with 4 GB RAM stay cool and responsive.</li>
          <li>Personal messages never need to leave the device for basic dictionary or phrase lookups.</li>
        </ul>
      `,
      textBody:
        'How quantized on-device language models translate essential banking and healthcare phrases on everyday smartphones even without strong mobile data.',
      sourceType: 'demo',
      isDemo: true,
    },
  ];
}
