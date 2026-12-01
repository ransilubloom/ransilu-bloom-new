import type { Bi } from './types';
import { SITE } from './site';

// DRAFT for owner review (owner task O5: legal review). Not legal advice. It describes only what this website really does in R1
// (catalogue + bouquet idea sent as a WhatsApp inquiry; no orders, payments, delivery or accounts) and invents no business policy
// (no refund, delivery, substitution or pricing promise). The Sinhala text is an AI draft, owner to review.
export const TERMS_TITLE: Bi = { en: 'Terms & Disclaimer', si: 'නියමයන් සහ වගකීම් ප්‍රකාශය' };
export const TERMS_DRAFT: Bi = {
  en: 'Draft for owner review. This is not legal advice and has not been checked by a lawyer.',
  si: 'හිමිකරුගේ සමාලෝචනය සඳහා කෙටුම්පතකි. මෙය නීති උපදෙසක් නොවන අතර නීතිඥයෙකු විසින් පරීක්ෂා කර නැත.',
};
export const TERMS_SECTIONS: { h: Bi; p: Bi }[] = [
  { h: { en: 'What this website is', si: 'මෙම වෙබ් අඩවිය කුමක්ද' },
    p: { en: 'This website is a flower catalogue with a simple tool for sketching a bouquet idea. You cannot order or pay on this website.',
         si: 'මෙම වෙබ් අඩවිය මල් නාමාවලියක් වන අතර මල් කළඹක් පිළිබඳ අදහසක් සකස් කිරීමට සරල මෙවලමක් ද ඇත. මෙම වෙබ් අඩවියෙන් ඇණවුම් කිරීමට හෝ ගෙවීමට නොහැක.' } },
  { h: { en: 'Inquiries are not orders', si: 'විමසීම් ඇණවුම් නොවේ' },
    p: { en: 'The WhatsApp message prepared by this website is an inquiry only. Nothing is ordered, reserved or paid by sending it. Anything further is arranged directly with us, outside this website.',
         si: 'මෙම වෙබ් අඩවිය සකස් කරන WhatsApp පණිවිඩය විමසීමක් පමණි. එය යැවීමෙන් කිසිවක් ඇණවුම් කිරීමක්, වෙන් කිරීමක් හෝ ගෙවීමක් සිදු නොවේ. ඉන් ඔබ්බට ඕනෑම දෙයක් මෙම වෙබ් අඩවියෙන් පිටත, අප සමඟ කෙලින්ම සකස් කෙරේ.' } },
  { h: { en: 'Prices and availability', si: 'මිල සහ ලබාගත හැකි බව' },
    p: { en: 'Prices and availability shown here are for guidance and may change. Where no price is shown, please ask us. An estimate in the bouquet tool is not a quotation; availability and the final price must be confirmed with us.',
         si: 'මෙහි පෙන්වන මිල සහ ලබාගත හැකි බව මාර්ගෝපදේශයක් පමණක් වන අතර වෙනස් විය හැක. මිලක් නොපෙන්වන තැන්වල කරුණාකර අපෙන් විමසන්න. මල් කළඹ මෙවලමේ ඇස්තමේන්තුව මිල ගණන් කිරීමක් නොවේ; ලබාගත හැකි බව සහ අවසාන මිල අප සමඟ තහවුරු කරගත යුතුය.' } },
  { h: { en: 'Photos and descriptions', si: 'ඡායාරූප සහ විස්තර' },
    p: { en: 'Flowers are natural products. Colour, size and shape can differ from the photos and descriptions.',
         si: 'මල් ස්වාභාවික නිෂ්පාදන වේ. වර්ණය, ප්‍රමාණය සහ හැඩය ඡායාරූප සහ විස්තරවලට වඩා වෙනස් විය හැක.' } },
  { h: { en: 'Other websites and apps', si: 'වෙනත් වෙබ් අඩවි සහ යෙදුම්' },
    p: { en: 'Links to WhatsApp, social networks and maps lead to services run by others. We do not control them; their own terms and privacy policies apply.',
         si: 'WhatsApp, සමාජ මාධ්‍ය සහ සිතියම් වෙත සබැඳි අන් අය විසින් පවත්වාගෙන යන සේවාවන් වෙත ගෙන යයි. ඒවා අපගේ පාලනයට යටත් නොවේ; ඒවායේ නියමයන් සහ රහස්‍යතා ප්‍රතිපත්ති අදාළ වේ.' } },
  { h: { en: 'Changes to this page', si: 'මෙම පිටුවේ වෙනස්කම්' },
    p: { en: 'We may update this page. The date of the last catalogue update is shown at the bottom of every page.',
         si: 'අපට මෙම පිටුව යාවත්කාලීන කළ හැක. නාමාවලිය අවසන් වරට යාවත්කාලීන කළ දිනය සෑම පිටුවකම පහළ පෙන්වයි.' } },
  { h: { en: 'Contact', si: 'සම්බන්ධ වන්න' },
    p: { en: `Questions about these terms: ${SITE.email ? `email ${SITE.email} or ` : ''}message us on WhatsApp ${SITE.whatsappDisplay}.`,
         si: `මෙම නියමයන් ගැන ප්‍රශ්න: ${SITE.email ? `${SITE.email} වෙත ඊමේල් කරන්න, නැතහොත් ` : ''}WhatsApp ${SITE.whatsappDisplay} වෙත පණිවිඩයක් එවන්න.` } },
];
