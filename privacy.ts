import type { Bi } from './types';
import { SITE } from './site';

// DRAFT for owner review; not legal advice. Sri Lankan PDPA review still required (Blueprint V3 §19).
export const PRIVACY_TITLE: Bi = { en: 'Privacy Policy', si: 'රහස්‍යතා ප්‍රතිපත්තිය' };
export const PRIVACY_DRAFT: Bi = {
  en: 'Draft for owner review. This is not legal advice and has not yet been checked against Sri Lankan data-protection law.',
  si: 'හිමිකරුගේ සමාලෝචනය සඳහා කෙටුම්පතකි. මෙය නීති උපදෙසක් නොවන අතර ශ්‍රී ලංකා දත්ත ආරක්ෂණ නීතිය සමඟ තවම පරීක්ෂා කර නැත.',
};
export const PRIVACY_SECTIONS: { h: Bi; p: Bi }[] = [
  { h: { en: 'What this website collects', si: 'මෙම වෙබ් අඩවිය රැස් කරන දේ' },
    p: { en: 'This website has no customer accounts, orders or payments. The bouquet you build is kept only in your browser while you use the site. It is not sent to us and not stored by us.',
         si: 'මෙම වෙබ් අඩවියේ පාරිභෝගික ගිණුම්, ඇණවුම් හෝ ගෙවීම් නැත. ඔබ සාදන මල් කළඹ තේරීම ඔබ අඩවිය භාවිත කරන අතරතුර ඔබේ බ්‍රවුසරයේ පමණක් තබා ගනී. එය අපට යැවෙන්නේවත් අප විසින් ගබඩා කරන්නේවත් නැත.' } },
  { h: { en: 'WhatsApp inquiries', si: 'WhatsApp විමසීම්' },
    p: { en: 'When you tap the WhatsApp button, WhatsApp opens with a prepared message. You decide whether to send it. Messages you send are handled by WhatsApp under its own terms and privacy policy.',
         si: 'ඔබ WhatsApp බොත්තම ඔබන විට සකස් කළ පණිවිඩයක් සමඟ WhatsApp විවෘත වේ. එය යවනවාද නැද්ද යන්න ඔබ තීරණය කරයි. ඔබ යවන පණිවිඩ WhatsApp හි නියමයන් සහ රහස්‍යතා ප්‍රතිපත්තිය යටතේ හැසිරවේ.' } },
  { h: { en: 'Language choice and cookies', si: 'භාෂා තේරීම සහ කුකීස්' },
    p: { en: 'Your language choice may be remembered in your own browser (local storage) on your device. We do not use advertising or analytics cookies at this time. If this changes, this page will be updated.',
         si: 'ඔබේ භාෂා තේරීම ඔබේ උපාංගයේ බ්‍රවුසරයේ (local storage) මතක තබා ගත හැක. අපි දැනට දැන්වීම් හෝ විශ්ලේෂණ කුකීස් භාවිත නොකරමු. මෙය වෙනස් වුවහොත් මෙම පිටුව යාවත්කාලීන කෙරේ.' } },
  { h: { en: 'Hosting logs', si: 'සේවාදායක ලොග්' },
    p: { en: 'Our hosting provider may keep standard technical logs (for example IP address) for security and operation. Provider details will be added once hosting is chosen.',
         si: 'ආරක්ෂාව සහ ක්‍රියාකාරිත්වය සඳහා අපගේ hosting සපයන්නා සම්මත තාක්ෂණික ලොග් (උදා: IP ලිපිනය) තබා ගත හැක. hosting තෝරාගත් පසු සපයන්නාගේ විස්තර එක් කෙරේ.' } },
  { h: { en: 'Contact us about privacy', si: 'රහස්‍යතාව ගැන අප අමතන්න' },
    p: { en: `For privacy questions or requests, email ${SITE.email} or message us on WhatsApp ${SITE.whatsappDisplay}.`,
         si: `රහස්‍යතා ප්‍රශ්න හෝ ඉල්ලීම් සඳහා ${SITE.email} වෙත ඊමේල් කරන්න, නැතහොත් WhatsApp ${SITE.whatsappDisplay} වෙත පණිවිඩයක් එවන්න.` } },
];
