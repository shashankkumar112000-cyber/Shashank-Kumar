import type { OfferBoxItem } from '../types/vaani';
import { formatOffsetDateParts } from '../services/newsletterClient';

import fashionBannerImg from '../assets/images/offer_fashion_banner_1795717676293.jpg';
import ecommerceBannerImg from '../assets/images/offer_ecommerce_banner_1795717676580.jpg';
import electronicsBannerImg from '../assets/images/offer_electronics_banner_1795717676849.jpg';
import foodBannerImg from '../assets/images/offer_food_banner_1795717677786.jpg';
import groceryBannerImg from '../assets/images/offer_grocery_banner_1795717677999.jpg';
import travelBannerImg from '../assets/images/offer_travel_banner_1795717678764.jpg';

function getExpiryDetails(daysFromToday: number): {
  expiryDateKey: string;
  expiryDateLabel: string;
} {
  const parts = formatOffsetDateParts(-daysFromToday, 23, 59);
  return {
    expiryDateKey: parts.dateKey,
    expiryDateLabel: parts.dateLabel,
  };
}

export function getDemoOffers(): OfferBoxItem[] {
  const todayA = formatOffsetDateParts(0, 9, 10);
  const todayB = formatOffsetDateParts(0, 11, 25);
  const todayC = formatOffsetDateParts(0, 13, 40);
  const todayD = formatOffsetDateParts(0, 15, 5);
  const yestA = formatOffsetDateParts(1, 10, 15);
  const yestB = formatOffsetDateParts(1, 14, 30);
  const yestC = formatOffsetDateParts(1, 18, 20);
  const yestD = formatOffsetDateParts(1, 19, 45);
  const d2a = formatOffsetDateParts(2, 11, 0);
  const d2b = formatOffsetDateParts(2, 16, 15);
  const d2c = formatOffsetDateParts(2, 17, 50);
  const d3a = formatOffsetDateParts(3, 10, 40);
  const d3b = formatOffsetDateParts(3, 15, 25);
  const d4a = formatOffsetDateParts(4, 12, 10);
  const d4b = formatOffsetDateParts(4, 16, 55);
  const d5a = formatOffsetDateParts(5, 9, 35);

  return [
    {
      id: 'demo-offer-myntra',
      brandName: 'Myntra',
      category: 'Fashion & Clothing',
      headline: 'Flat 40% OFF on selected collections',
      discountLabel: 'Flat 40% OFF',
      shortDescription:
        'Seasonal savings across cotton kurtas, everyday footwear and ethnic wardrobe picks from your subscribed Myntra alerts.',
      fullDescription:
        'Myntra sent a subscriber offer highlighting flat 40% savings on selected ethnic wear, casual shirts, and comfort footwear collections. Valid on eligible catalogue items during the current promotional window.',
      couponNote: 'Sample offer note: Discount applies directly on tagged catalogue items in demo view.',
      termsAndConditions:
        'Applicable only on selected styles shown on the partner collection page. Not combinable with bank gift vouchers.',
      imageUrl: fashionBannerImg,
      receivedDateKey: todayA.dateKey,
      receivedDateLabel: todayA.dateLabel,
      receivedTimeLabel: todayA.timeLabel,
      receivedAtIso: todayA.receivedAtIso,
      ...getExpiryDetails(1),
      originalMessageText:
        'Myntra Alert: Flat 40% OFF on selected ethnic & everyday collections for subscribers! Valid till tomorrow midnight. Visit Myntra app to browse.',
      sourceChannel: 'Demo Email',
      officialUrl: 'https://www.myntra.com/',
      isDemo: true,
    },
    {
      id: 'demo-offer-amazon',
      brandName: 'Amazon',
      category: 'E-commerce',
      headline: 'Special shopping deals on home & kitchen essentials',
      discountLabel: 'Up to 35% OFF',
      shortDescription:
        'Curated price drops on stainless cookware, cotton bedsheets and household supplies from Amazon subscribed deals.',
      fullDescription:
        'Amazon Deals Update: Save up to 35% on select home organisation, ceramic tableware, and daily household essentials featured in today’s subscriber digest.',
      couponNote: 'Sample offer note: Eligible deals appear directly on the product page.',
      termsAndConditions:
        'Savings vary by seller and stock availability. Free delivery rules depend on item and pin code.',
      imageUrl: ecommerceBannerImg,
      receivedDateKey: todayB.dateKey,
      receivedDateLabel: todayB.dateLabel,
      receivedTimeLabel: todayB.timeLabel,
      receivedAtIso: todayB.receivedAtIso,
      ...getExpiryDetails(5),
      originalMessageText:
        'Amazon.in: Special shopping deals today — Save up to 35% on home & kitchen essentials for a limited time. Check Today’s Deals.',
      sourceChannel: 'Demo Email',
      officialUrl: 'https://www.amazon.in/',
      isDemo: true,
    },
    {
      id: 'demo-offer-dominos',
      brandName: "Domino's",
      category: 'Food & Restaurants',
      headline: 'Buy 1 Get 1 Free on medium hand-tossed pizzas',
      discountLabel: 'Buy 1 Get 1 Free',
      shortDescription:
        'Evening family meal notification received via SMS for medium pizzas ordered through official channels.',
      fullDescription:
        "Domino's sent a promotional SMS offering Buy 1 Get 1 Free on selected medium pizzas during today's family meal window. Second pizza of equal or lesser value applies under store terms.",
      couponNote: 'Sample offer note: Illustrative BOGO alert — check store app for live city availability.',
      termsAndConditions:
        'Valid on select medium crust varieties. Delivery charges and taxes apply separately.',
      imageUrl: foodBannerImg,
      receivedDateKey: todayC.dateKey,
      receivedDateLabel: todayC.dateLabel,
      receivedTimeLabel: todayC.timeLabel,
      receivedAtIso: todayC.receivedAtIso,
      ...getExpiryDetails(0),
      originalMessageText:
        "Domino's Pizza: Buy 1 Get 1 Free on Medium Pizzas today only! Order online or dine-in at your nearest outlet before 11 PM.",
      sourceChannel: 'Demo SMS',
      officialUrl: 'https://www.dominos.co.in/',
      isDemo: true,
    },
    {
      id: 'demo-offer-bigbasket',
      brandName: 'BigBasket',
      category: 'Grocery & Daily Needs',
      headline: 'Extra savings on selected groceries & fresh produce',
      discountLabel: 'Extra ₹150 OFF',
      shortDescription:
        'Weekly basket savings on fresh vegetables, pulses, cooking oils and dairy staples delivered to your door.',
      fullDescription:
        'BigBasket sent a weekly grocery savings message featuring extra ₹150 savings on selected fresh vegetables, dals, and pantry staples above minimum basket value.',
      couponNote: 'Sample offer note: Applied on eligible fresh produce & staple baskets.',
      termsAndConditions:
        'Minimum order ₹1,200 applies for extra basket savings. Delivery slots subject to neighbourhood availability.',
      imageUrl: groceryBannerImg,
      receivedDateKey: todayD.dateKey,
      receivedDateLabel: todayD.dateLabel,
      receivedTimeLabel: todayD.timeLabel,
      receivedAtIso: todayD.receivedAtIso,
      ...getExpiryDetails(3),
      originalMessageText:
        'BigBasket: Extra ₹150 savings on selected fresh veggies, atta & pulses on orders above Rs. 1,200. Book your morning slot today.',
      sourceChannel: 'Demo SMS',
      officialUrl: 'https://www.bigbasket.com/',
      isDemo: true,
    },
    {
      id: 'demo-offer-ajio',
      brandName: 'Ajio',
      category: 'Fashion & Clothing',
      headline: 'Extra 20% OFF using a special coupon',
      discountLabel: 'Extra 20% OFF',
      shortDescription:
        'Subscriber promotion for additional savings on seasonal kurtis, trousers and festive menswear.',
      fullDescription:
        'Ajio emailed a subscriber-only promotional message offering an extra 20% markdown on already discounted seasonal apparel collections when qualifying items are added to bag.',
      couponNote: 'Sample coupon mention in message (illustrative only — no real code generated).',
      termsAndConditions:
        'Minimum cart value ₹1,499. Excludes select premium international brands.',
      receivedDateKey: yestA.dateKey,
      receivedDateLabel: yestA.dateLabel,
      receivedTimeLabel: yestA.timeLabel,
      receivedAtIso: yestA.receivedAtIso,
      ...getExpiryDetails(2),
      originalMessageText:
        'AJIO: Extra 20% OFF using your subscriber special coupon on orders above Rs. 1499. Ends in 2 days!',
      sourceChannel: 'Demo Email',
      officialUrl: 'https://www.ajio.com/',
      isDemo: true,
    },
    {
      id: 'demo-offer-flipkart',
      brandName: 'Flipkart',
      category: 'E-commerce',
      headline: 'Exclusive member discounts on everyday essentials',
      discountLabel: 'Up to 30% OFF',
      shortDescription:
        'Early-access member deals across home storage, kitchen appliances and personal care combos.',
      fullDescription:
        'Flipkart Plus / subscriber alert featuring member pricing on selected small kitchen appliances, thermosteel bottles, and household care bundles.',
      couponNote: 'Sample offer note: Member pricing displays automatically on eligible listings.',
      termsAndConditions:
        'Valid while promotional stock lasts on participating Flipkart Assured listings.',
      receivedDateKey: yestB.dateKey,
      receivedDateLabel: yestB.dateLabel,
      receivedTimeLabel: yestB.timeLabel,
      receivedAtIso: yestB.receivedAtIso,
      ...getExpiryDetails(1),
      originalMessageText:
        'Flipkart: Exclusive member discounts of up to 30% OFF on home & kitchen essentials live now till tomorrow.',
      sourceChannel: 'Demo Email',
      officialUrl: 'https://www.flipkart.com/',
      isDemo: true,
    },
    {
      id: 'demo-offer-local-restaurant',
      brandName: 'Annapurna Bhojanalaya',
      category: 'Food & Restaurants',
      headline: '25% OFF on weekend family dining',
      discountLabel: '25% OFF',
      shortDescription:
        'Local restaurant SMS invitation offering 25% discount on North Indian thalis and family dine-in tables.',
      fullDescription:
        'Your neighbourhood restaurant Annapurna Bhojanalaya sent an SMS deal offering 25% off total dine-in bills for families visiting between 12 PM and 10 PM.',
      couponNote: 'Show original SMS at billing counter (sample demonstration alert).',
      termsAndConditions:
        'Valid for dine-in family tables of 2 or more. Not applicable on packaged beverages.',
      receivedDateKey: yestC.dateKey,
      receivedDateLabel: yestC.dateLabel,
      receivedTimeLabel: yestC.timeLabel,
      receivedAtIso: yestC.receivedAtIso,
      ...getExpiryDetails(4),
      originalMessageText:
        'Annapurna Bhojanalaya: Enjoy 25% OFF on weekend family dining & special thalis. Show this SMS at our Civil Lines counter.',
      sourceChannel: 'Demo SMS',
      officialUrl: 'https://www.zomato.com/',
      isDemo: true,
    },
    {
      id: 'demo-offer-gupta-medical',
      brandName: 'Gupta Medical & Wellness Store',
      category: 'Local Stores',
      headline: '15% OFF on monthly wellness & vitamin refills',
      discountLabel: '15% OFF',
      shortDescription:
        'Neighbourhood pharmacy SMS notice on blood-pressure monitors, multivitamins and senior wellness supplies.',
      fullDescription:
        'Gupta Medical & Wellness Store shared a subscriber offer providing 15% savings on wellness supplements, thermometer refills, and senior care accessories.',
      couponNote: 'Mention registered phone number at the store counter (sample demo).',
      termsAndConditions:
        'Applicable on OTC wellness products and healthcare devices. Prescription items billed per MRP norms.',
      receivedDateKey: yestD.dateKey,
      receivedDateLabel: yestD.dateLabel,
      receivedTimeLabel: yestD.timeLabel,
      receivedAtIso: yestD.receivedAtIso,
      ...getExpiryDetails(2),
      originalMessageText:
        'Gupta Medical Store: Get 15% OFF on wellness refills & BP monitors for regular customers. Valid for next 2 days.',
      sourceChannel: 'Demo SMS',
      officialUrl: 'https://www.1mg.com/',
      isDemo: true,
    },
    {
      id: 'demo-offer-croma',
      brandName: 'Croma',
      category: 'Electronics',
      headline: 'Special discounts on electronics & home appliances',
      discountLabel: 'Up to 25% OFF',
      shortDescription:
        'Promotional email on audio headphones, smart TVs, electric kettles and mixer grinders with exchange options.',
      fullDescription:
        'Croma sent a subscriber email highlighting special discounts up to 25% on wireless headphones, compact smart speakers, and energy-efficient kitchen appliances.',
      couponNote: 'Sample offer note: Additional instant bank discounts subject to store terms.',
      termsAndConditions:
        'Valid at Croma stores and official online portal on select SKUs until end of campaign.',
      imageUrl: electronicsBannerImg,
      receivedDateKey: d2a.dateKey,
      receivedDateLabel: d2a.dateLabel,
      receivedTimeLabel: d2a.timeLabel,
      receivedAtIso: d2a.receivedAtIso,
      ...getExpiryDetails(6),
      originalMessageText:
        'Croma Electronics: Special discounts up to 25% OFF on headphones, smart speakers & home appliances this week.',
      sourceChannel: 'Demo Email',
      officialUrl: 'https://www.croma.com/',
      isDemo: true,
    },
    {
      id: 'demo-offer-local-fashion',
      brandName: 'Shagun Ethnic Wear (Local Store)',
      category: 'Fashion & Clothing',
      headline: 'Weekend Sale: Up to 50% OFF',
      discountLabel: 'Up to 50% OFF',
      shortDescription:
        'Local clothing showroom SMS on cotton sarees, festive dupattas and stitched kurtas.',
      fullDescription:
        'Shagun Ethnic Wear sent an SMS announcing its Weekend Clearance Sale with up to 50% discount on selected sarees, festive wear, and winter shawls.',
      termsAndConditions: 'Exchange allowed within 7 days on non-clearance items with original tag.',
      receivedDateKey: d2b.dateKey,
      receivedDateLabel: d2b.dateLabel,
      receivedTimeLabel: d2b.timeLabel,
      receivedAtIso: d2b.receivedAtIso,
      ...getExpiryDetails(4),
      originalMessageText:
        'Shagun Ethnic Wear: Weekend Sale! Up to 50% OFF on sarees, kurtas & shawls at Main Market showroom.',
      sourceChannel: 'Demo SMS',
      officialUrl: 'https://www.myntra.com/',
      isDemo: true,
    },
    {
      id: 'demo-offer-makemytrip',
      brandName: 'MakeMyTrip',
      category: 'Travel & Hotels',
      headline: 'Flat ₹1,200 savings on domestic hotel & pilgrimage stays',
      discountLabel: 'Flat ₹1,200 OFF',
      shortDescription:
        'Travel newsletter offer on verified family-friendly hotels in Jaipur, Varanasi, Rishikesh and Udaipur.',
      fullDescription:
        'MakeMyTrip sent an email offer featuring ₹1,200 savings on domestic hotel bookings of 2 nights or more across popular family and heritage destinations.',
      couponNote: 'Sample offer note: Valid on select participating hotel properties.',
      termsAndConditions: 'Minimum booking value ₹6,000 before taxes. Free cancellation depends on room plan.',
      imageUrl: travelBannerImg,
      receivedDateKey: d2c.dateKey,
      receivedDateLabel: d2c.dateLabel,
      receivedTimeLabel: d2c.timeLabel,
      receivedAtIso: d2c.receivedAtIso,
      ...getExpiryDetails(7),
      originalMessageText:
        'MakeMyTrip: Flat Rs. 1,200 OFF on family & heritage hotel stays across Jaipur, Varanasi & Udaipur.',
      sourceChannel: 'Demo Email',
      officialUrl: 'https://www.makemytrip.com/',
      isDemo: true,
    },
    {
      id: 'demo-offer-samsung',
      brandName: 'Samsung',
      category: 'Electronics',
      headline: 'Limited-period product offers on Galaxy smartphones & TVs',
      discountLabel: 'Save ₹3,000',
      shortDescription:
        'Brand promotional message highlighting exchange bonus and extended warranty offers on select Galaxy devices.',
      fullDescription:
        'Samsung Shop sent a limited-period promotional alert covering ₹3,000 exchange benefits on select smartphones and Crystal UHD television models.',
      termsAndConditions: 'Offer validity expired as of yesterday; kept in Expired Offers archive for reference.',
      receivedDateKey: d3a.dateKey,
      receivedDateLabel: d3a.dateLabel,
      receivedTimeLabel: d3a.timeLabel,
      receivedAtIso: d3a.receivedAtIso,
      ...getExpiryDetails(-1),
      originalMessageText:
        'Samsung: Limited-period offer! Save Rs. 3,000 on select Galaxy phones & Smart TVs. Valid till yesterday.',
      sourceChannel: 'Demo Email',
      officialUrl: 'https://www.samsung.com/in/',
      isDemo: true,
    },
    {
      id: 'demo-offer-kisan-bazaar',
      brandName: 'Kisan Bazaar & Dairy Co-op',
      category: 'Local Stores',
      headline: '₹100 cashback on weekly ₹1,000 farm-fresh basket',
      discountLabel: '₹100 Cashback',
      shortDescription:
        'Local cooperative store notification on fresh ghee, organic grains, milk and seasonal fruits.',
      fullDescription:
        'Kisan Bazaar & Dairy Co-op sent a member SMS offering ₹100 store credit on weekly purchases of ₹1,000 or more on dairy, cold-pressed oils, and grains.',
      termsAndConditions: 'Store credit redeemable on next visit within 30 days.',
      receivedDateKey: d3b.dateKey,
      receivedDateLabel: d3b.dateLabel,
      receivedTimeLabel: d3b.timeLabel,
      receivedAtIso: d3b.receivedAtIso,
      ...getExpiryDetails(4),
      originalMessageText:
        'Kisan Bazaar Co-op: Get Rs. 100 cashback credit on your Rs. 1,000 weekly dairy & grain basket this week.',
      sourceChannel: 'Demo SMS',
      officialUrl: 'https://www.bigbasket.com/',
      isDemo: true,
    },
    {
      id: 'demo-offer-dmart',
      brandName: 'DMart Ready',
      category: 'Grocery & Daily Needs',
      headline: 'Up to ₹250 savings on monthly pantry staples',
      discountLabel: 'Up to ₹250 OFF',
      shortDescription:
        'Bulk savings alert on 5 kg rice bags, cooking oil, laundry detergent and tea packs.',
      fullDescription:
        'DMart Ready promotional email highlighting monthly ration combo savings of up to ₹250 at neighbourhood pick-up points.',
      termsAndConditions: 'This promotional window has already ended; retained in Expired Offers.',
      receivedDateKey: d4a.dateKey,
      receivedDateLabel: d4a.dateLabel,
      receivedTimeLabel: d4a.timeLabel,
      receivedAtIso: d4a.receivedAtIso,
      ...getExpiryDetails(-2),
      originalMessageText:
        'DMart Ready: Save up to Rs. 250 on monthly rice, oil & detergent combos at your nearest pickup point.',
      sourceChannel: 'Demo Email',
      officialUrl: 'https://www.dmart.in/',
      isDemo: true,
    },
    {
      id: 'demo-offer-bookmyshow',
      brandName: 'BookMyShow',
      category: 'Other Offers',
      headline: '20% savings on afternoon theatre & family cinema shows',
      discountLabel: '20% OFF',
      shortDescription:
        'Entertainment email offer for weekday matinee movie tickets and local cultural theatre events.',
      fullDescription:
        'BookMyShow sent an entertainment update with 20% savings on weekday afternoon ticket bookings up to ₹150 per order.',
      termsAndConditions: 'Valid only for weekday shows before 4 PM during campaign period (now expired).',
      receivedDateKey: d4b.dateKey,
      receivedDateLabel: d4b.dateLabel,
      receivedTimeLabel: d4b.timeLabel,
      receivedAtIso: d4b.receivedAtIso,
      ...getExpiryDetails(-1),
      originalMessageText:
        'BookMyShow: Enjoy 20% OFF (up to Rs. 150) on afternoon family cinema & cultural theatre tickets.',
      sourceChannel: 'Demo Email',
      officialUrl: 'https://in.bookmyshow.com/',
      isDemo: true,
    },
    {
      id: 'demo-offer-irctc',
      brandName: 'IRCTC Tourism',
      category: 'Travel & Hotels',
      headline: 'Special senior-friendly rail & Darshan tour rates',
      discountLabel: '10% Member Savings',
      shortDescription:
        'Official tour package alert covering AC train travel, meals and hotel stay with tour escort.',
      fullDescription:
        'IRCTC Tourism promotional update sharing 10% early-booking savings on senior-friendly cultural rail tour packages with comfortable hotel transfers.',
      termsAndConditions: 'Subject to berth availability under published IRCTC Tourism schedule.',
      receivedDateKey: d5a.dateKey,
      receivedDateLabel: d5a.dateLabel,
      receivedTimeLabel: d5a.timeLabel,
      receivedAtIso: d5a.receivedAtIso,
      ...getExpiryDetails(10),
      originalMessageText:
        'IRCTC Tourism: Early-booking 10% savings on senior-friendly Bharat Gaurav rail tour packages. Limited seats.',
      sourceChannel: 'Demo Email',
      officialUrl: 'https://www.irctctourism.com/',
      isDemo: true,
    },
  ];
}
