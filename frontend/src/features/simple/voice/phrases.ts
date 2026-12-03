import type { SimpleLang } from '../simpleMode'

export type Lang = SimpleLang

export type PhraseKey =
  | 'hello'
  | 'home'
  | 'back'
  | 'more'
  | 'speak'
  | 'help'
  | 'helper-call'
  | 'ok'
  | 'cancel'
  | 'bed-empty'
  | 'bed-occupied'
  | 'bed-leaving'
  | 'bed-booked'
  | 'money-due'
  | 'collect-rent'
  | 'cash'
  | 'upi-qr'
  | 'person-arriving'
  | 'complaint'
  | 'c-wifi'
  | 'c-water'
  | 'c-electricity'
  | 'c-plumbing'
  | 'c-ac'
  | 'c-cleaning'
  | 'c-food'
  | 'c-security'
  | 'c-other'
  | 'expense'
  | 'e-water_tanker'
  | 'e-electricity_bescom'
  | 'e-groceries'
  | 'e-gas_lpg'
  | 'e-maintenance_repairs'
  | 'e-cleaning'
  | 'e-internet'
  | 'e-staff_salary'
  | 'e-security'
  | 'e-other'
  | 'bill-photo'
  | 'approve'
  | 'reject'
  | 'discount'
  | 'caretaker'
  | 'owner'
  | 'cash-handover'
  | 'building'
  | 'room'
  | 'calendar'
  | 'whatsapp'
  | 'call'
  | 'pick-building'
  | 'pick-room'
  | 'pick-bed'
  | 'say-amount'
  | 'scan-to-pay'
  | 'rooms'
  | 'history'
  | 'all-paid'
  | 'tenant'
  | 'owner-add-upi'
  | 'saved'
  | 'cancelled'
  | 'hold-to-save'
  | 'waiting-summary'
  | 'days-left'
  | 'no-voice'
  | 'no-items'
  | 'error-happened'
  | 'practice-mode'
  | 'take-photo'
  | 'exit-simple'
  | 'exit'
  | 'language'
  | 'yes'
  | 'no'
  | 'stop'
  | 'next'
  | 'save'
  | 'exit-short'
  | 'my-cash'
  | 'give-owner'
  | 'fixed'
  | 'new-complaint'
  | 'check-in'
  | 'owner-approves'
  | 'late-fee'
  | 'paid-amount'
  | 'collect'
  | 'rent'
  | 'deposit'
  | 'maintenance'
  | 'take-all'

type LangMap = Record<Lang, string>

export const PHRASES: Record<PhraseKey, LangMap> = {
  hello: { kn: 'ನಮಸ್ಕಾರ', hi: 'नमस्ते', ta: 'வணக்கம்', te: 'నమస్కారం', en: 'Hello' },
  home: { kn: 'ಹೋಮ್', hi: 'होम', ta: 'முகப்பு', te: 'హోమ్', en: 'Home' },
  back: { kn: 'ಹಿಂದೆ', hi: 'पीछे', ta: 'பின்', te: 'వెనుకకు', en: 'Back' },
  more: { kn: 'ಮುಂದೆ', hi: 'आगे', ta: 'மேலும்', te: 'మరిన్ని', en: 'More' },
  speak: { kn: 'ಮತ್ತೆ ಕೇಳಿ', hi: 'फिर सुनें', ta: 'மீண்டும் கேள்', te: 'మళ్ళీ వినండి', en: 'Say this again' },
  help: { kn: 'ಸಹಾಯ', hi: 'मदद', ta: 'உதவி', te: 'సహాయం', en: 'Help' },
  'helper-call': { kn: 'ಸಹಾಯಕ್ಕೆ ಕರೆ', hi: 'मदद के लिए कॉल', ta: 'உதவிக்கு அழை', te: 'సహాయానికి కాల్', en: 'Call my helper' },
  ok: { kn: 'ಸರಿ, ಉಳಿಸಿ', hi: 'हाँ, सेव करें', ta: 'ஆம், சேமி', te: 'సరే, సేవ్ చేయండి', en: 'Yes, save' },
  cancel: { kn: 'ಬೇಡ, ನಿಲ್ಲಿಸಿ', hi: 'नहीं, रोकें', ta: 'வேண்டாம்', te: 'వద్దు, ఆపండి', en: 'No, stop' },
  'bed-empty': { kn: 'ಖಾಲಿ ಬೆಡ್', hi: 'खाली बेड', ta: 'காலி படுக்கை', te: 'ఖాళీ బెడ్లు', en: 'Empty beds' },
  'bed-occupied': { kn: 'ತುಂಬಿದ ಬೆಡ್', hi: 'भरा बेड', ta: 'நிரம்பிய படுக்கை', te: 'నిండిన బెడ్లు', en: 'Occupied beds' },
  'bed-leaving': { kn: 'ಹೋಗುವವರು', hi: 'जाने वाले', ta: 'செல்லும் நபர்கள்', te: 'వెళ్ళేవారు', en: 'Leaving' },
  'bed-booked': { kn: 'ಬುಕ್ ಆದ ಬೆಡ್', hi: 'बुक बेड', ta: 'முன்பதிவு', te: 'బుక్ అయిన బెడ్లు', en: 'Booked beds' },
  'money-due': { kn: 'ಬಾಕಿ ಬಾಡಿಗೆ', hi: 'बाकी किराया', ta: 'பாக்கி வாடகை', te: 'బాకీ అద్దె', en: 'Rent due' },
  'collect-rent': { kn: 'ಬಾಡಿಗೆ ತಗೊಳ್ಳಿ', hi: 'किराया लें', ta: 'வாடகை வசூல்', te: 'అద్దె వసూలు', en: 'Collect rent' },
  cash: { kn: 'ನಗದು / ಕ್ಯಾಶ್', hi: 'कैश', ta: 'பணம் / கேஷ்', te: 'నగదు / క్యాష్', en: 'Cash' },
  'upi-qr': { kn: 'ಫೋನ್ / QR', hi: 'फोन / QR', ta: 'போன் / QR', te: 'ఫోన్ / QR', en: 'UPI / QR' },
  'person-arriving': { kn: 'ಹೊಸಬರು', hi: 'नए लोग', ta: 'புதிய நபர்', te: 'కొత్తవారు', en: 'New check-ins' },
  complaint: { kn: 'ಸಮಸ್ಯೆ', hi: 'शिकायत', ta: 'புகார்', te: 'సమస్య', en: 'Problems' },
  'c-wifi': { kn: 'ವೈಫೈ', hi: 'वाईफाई', ta: 'வைஃபை', te: 'వైఫై', en: 'WiFi' },
  'c-water': { kn: 'ನೀರು', hi: 'पानी', ta: 'தண்ணீர்', te: 'నీళ్ళు', en: 'Water' },
  'c-electricity': { kn: 'ಕರೆಂಟ್', hi: 'बिजली', ta: 'மின்சாரம்', te: 'కరెంట్', en: 'Power' },
  'c-plumbing': { kn: 'ನಲ್ಲಿ / ಪೈಪ್', hi: 'नल / पाइप', ta: 'குழாய்', te: 'పైపు / నల్లా', en: 'Plumbing' },
  'c-ac': { kn: 'ಎಸಿ', hi: 'एसी', ta: 'ஏசி', te: 'ఏసీ', en: 'AC' },
  'c-cleaning': { kn: 'ಸ್ವಚ್ಛತೆ', hi: 'सफाई', ta: 'சுத்தம்', te: 'శుభ్రత', en: 'Cleaning' },
  'c-food': { kn: 'ಊಟ', hi: 'खाना', ta: 'உணவு', te: 'భోజనం', en: 'Food' },
  'c-security': { kn: 'ಭದ್ರತೆ', hi: 'सुरक्षा', ta: 'பாதுகாப்பு', te: 'భద్రత', en: 'Security' },
  'c-other': { kn: 'ಇತರೆ', hi: 'अन्य', ta: 'மற்றவை', te: 'ఇతర', en: 'Other' },
  expense: { kn: 'ಖರ್ಚು', hi: 'खर्च', ta: 'செலவு', te: 'ఖర్చు', en: 'Expenses' },
  'e-water_tanker': { kn: 'ನೀರಿನ ಟ್ಯಾಂಕರ್', hi: 'पानी टैंकर', ta: 'தண்ணீர் டேங்கர்', te: 'నీళ్ళ ట్యాంకర్', en: 'Water tanker' },
  'e-electricity_bescom': { kn: 'ಕರೆಂಟ್ ಬಿಲ್', hi: 'बिजली बिल', ta: 'மின் கட்டணம்', te: 'కరెంట్ బిల్లు', en: 'Power bill' },
  'e-groceries': { kn: 'ದಿನಸಿ', hi: 'राशन', ta: 'மளிகை', te: 'సరుకులు', en: 'Groceries' },
  'e-gas_lpg': { kn: 'ಗ್ಯಾಸ್', hi: 'गैस', ta: 'கேஸ்', te: 'గ్యాస్', en: 'Gas' },
  'e-maintenance_repairs': { kn: 'ರಿಪೇರಿ', hi: 'मरम्मत', ta: 'பழுது', te: 'రిపేర్లు', en: 'Repairs' },
  'e-cleaning': { kn: 'ಸಫಾಯಿ ಸಾಮಾನು', hi: 'सफाई सामान', ta: 'சுத்தம் பொருள்', te: 'క్లీనింగ్', en: 'Cleaning' },
  'e-internet': { kn: 'ಇಂಟರ್ನೆಟ್', hi: 'इंटरनेट', ta: 'இணையம்', te: 'ఇంటర్నెట్', en: 'Internet' },
  'e-staff_salary': { kn: 'ಸಂಬಳ', hi: 'तनख्वाह', ta: 'சம்பளம்', te: 'జీతం', en: 'Salary' },
  'e-security': { kn: 'ಸೆಕ್ಯೂರಿಟಿ', hi: 'सिक्योरिटी', ta: 'காவல்', te: 'సెక్యూరిటీ', en: 'Security' },
  'e-other': { kn: 'ಇತರೆ ಖರ್ಚು', hi: 'अन्य खर्च', ta: 'மற்ற செலவு', te: 'ఇతర ఖర్చు', en: 'Other' },
  'bill-photo': { kn: 'ಬಿಲ್ ಫೋಟೋ', hi: 'बिल फोटो', ta: 'பில் போட்டோ', te: 'బిల్ ఫోటో', en: 'Bill photo' },
  approve: { kn: 'ಒಪ್ಪಿಗೆ', hi: 'मंज़ूर', ta: 'அனுமதி', te: 'సరే', en: 'Approve' },
  reject: { kn: 'ತಿರಸ್ಕರಿಸಿ', hi: 'मना करें', ta: 'நிராகரி', te: 'వద్దు', en: 'Reject' },
  discount: { kn: 'ಅನುಮತಿಗಳು', hi: 'मंज़ूरी', ta: 'அனுமதிகள்', te: 'అనుమతులు', en: 'Approvals' },
  caretaker: { kn: 'ಕೇರ್‌ಟೇಕರ್', hi: 'केयरटेकर', ta: 'காப்பாளர்', te: 'కేర్‌టేకర్', en: 'Caretaker' },
  owner: { kn: 'ಮಾಲೀಕರು', hi: 'मालिक', ta: 'உரிமையாளர்', te: 'యజమాని', en: 'Owner' },
  'cash-handover': { kn: 'ಕ್ಯಾಶ್ ತಗೊಳ್ಳಿ', hi: 'कैश लें', ta: 'பணம் பெறு', te: 'క్యాష్ తీసుకోండి', en: 'Take cash' },
  building: { kn: 'ಕಟ್ಟಡ', hi: 'बिल्डिंग', ta: 'கட்டிடம்', te: 'బిల్డింగ్', en: 'Building' },
  room: { kn: 'ರೂಮ್', hi: 'कमरा', ta: 'அறை', te: 'గది', en: 'Room' },
  calendar: { kn: 'ದಿನಾಂಕ', hi: 'तारीख', ta: 'தேதி', te: 'తేదీ', en: 'Date' },
  whatsapp: { kn: 'ವಾಟ್ಸಾಪ್', hi: 'व्हाट्सएप', ta: 'வாட்ஸ்அப்', te: 'వాట్సాప్', en: 'WhatsApp' },
  call: { kn: 'ಕರೆ ಮಾಡಿ', hi: 'कॉल करें', ta: 'அழை', te: 'కాల్ చేయండి', en: 'Call' },
  'pick-building': { kn: 'ಯಾವ ಕಟ್ಟಡ?', hi: 'कौन सी बिल्डिंग?', ta: 'எந்த கட்டிடம்?', te: 'ఏ బిల్డింగ్?', en: 'Which building?' },
  'pick-room': { kn: 'ಯಾವ ರೂಮ್?', hi: 'कौन सा कमरा?', ta: 'எந்த அறை?', te: 'ఏ గది?', en: 'Which room?' },
  'pick-bed': { kn: 'ಯಾವ ಬೆಡ್?', hi: 'कौन सा बेड?', ta: 'எந்த படுக்கை?', te: 'ఏ బెడ్?', en: 'Which bed?' },
  'say-amount': { kn: '{amount}', hi: '{amount}', ta: '{amount}', te: '{amount}', en: '{amount}' },
  rooms: { kn: 'ರೂಮ್‌ಗಳು', hi: 'कमरे', ta: 'அறைகள்', te: 'గదులు', en: 'Rooms' },
  history: { kn: 'ಹಿಂದಿನ ಪಾವತಿ', hi: 'पिछला हिसाब', ta: 'பழைய கணக்கு', te: 'పాత లెక్క', en: 'History' },
  tenant: { kn: 'ಬಾಡಿಗೆದಾರ', hi: 'किरायेदार', ta: 'வாடகைதாரர்', te: 'అద్దెదారు', en: 'Tenant' },
  'all-paid': { kn: 'ಎಲ್ಲಾ ಕಟ್ಟಿದ್ದಾರೆ', hi: 'सब चुका दिया', ta: 'எல்லாம் கட்டியாச்சு', te: 'అంతా కట్టేశారు', en: 'All paid' },
  'scan-to-pay': {
    kn: 'ಈ QR ಸ್ಕ್ಯಾನ್ ಮಾಡಿ ಕಟ್ಟಲಿ',
    hi: 'यह QR स्कैन करके पैसे भेजें',
    ta: 'இந்த QR-ஐ ஸ்கேன் செய்து கட்டட்டும்',
    te: 'ఈ QR స్కాన్ చేసి కట్టనివ్వండి',
    en: 'Tenant scans this QR and pays',
  },
  'owner-add-upi': {
    kn: 'ಮಾಲೀಕರು ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ UPI QR ಹಾಕಬೇಕು',
    hi: 'मालिक सेटिंग्स में UPI QR जोड़ें',
    ta: 'உரிமையாளர் செட்டிங்ஸில் UPI QR சேர்க்க வேண்டும்',
    te: 'యజమాని సెట్టింగ్స్‌లో UPI QR పెట్టాలి',
    en: 'Owner: add the UPI QR in Settings',
  },
  saved: { kn: 'ಉಳಿಸಲಾಗಿದೆ', hi: 'सेव हो गया', ta: 'சேமிக்கப்பட்டது', te: 'సేవ్ అయింది', en: 'Saved' },
  cancelled: { kn: 'ರದ್ದಾಗಿದೆ', hi: 'रद्द हो गया', ta: 'ரத்து செய்யப்பட்டது', te: 'రద్దు అయింది', en: 'Cancelled' },
  'hold-to-save': {
    kn: 'ಹಸಿರು ಬಟನ್ ಒತ್ತಿ ಹಿಡಿಯಿರಿ',
    hi: 'हरा बटन दबाए रखें',
    ta: 'பச்சை பட்டனை அழுத்திப் பிடியுங்கள்',
    te: 'ఆకుపచ్చ బటన్ నొక్కి పట్టుకోండి',
    en: 'Press and hold to save',
  },
  'waiting-summary': { kn: '{count} ಕೆಲಸಗಳು ಬಾಕಿ ಇವೆ', hi: '{count} काम बाकी हैं', ta: '{count} வேலைகள் உள்ளன', te: '{count} పనులు ఉన్నాయి', en: '{count} items waiting' },
  'days-left': { kn: '{days} ದಿನ ಬಾಕಿ', hi: '{days} दिन बाकी', ta: '{days} நாள் உள்ளது', te: '{days} రోజులు ఉన్నాయి', en: '{days} days left' },
  'no-voice': { kn: '', hi: '', ta: '', te: '', en: 'This phone has no voice for this language' },
  'no-items': { kn: 'ಏನೂ ಇಲ್ಲ', hi: 'कुछ नहीं है', ta: 'ஒன்றுமில்லை', te: 'ఏమీ లేదు', en: 'Nothing here' },
  'error-happened': { kn: 'ಸೇವ್ ಆಗಲಿಲ್ಲ', hi: 'सेव नहीं हुआ', ta: 'சேமிக்க முடியவில்லை', te: 'సేవ్ కాలేదు', en: 'Could not save' },
  'practice-mode': { kn: 'ಪ್ರಾಕ್ಟೀಸ್ ಮೋಡ್', hi: 'प्रैक्टिस मोड', ta: 'பயிற்சி முறை', te: 'ప్రాక్టీస్ మోడ్', en: 'Practice mode' },
  // New lines: English until a native speaker records them (getPhraseText falls back to English).
  'exit-simple': { kn: '', hi: '', ta: '', te: '', en: 'Leave Simple Mode? Tap the green tick' },
  exit: { kn: '', hi: '', ta: '', te: '', en: 'Leave Simple Mode' },
  language: { kn: 'ಭಾಷೆ ಆರಿಸಿ', hi: 'भाषा चुनें', ta: 'மொழியைத் தேர்ந்தெடுங்கள்', te: 'భాష ఎంచుకోండి', en: 'Choose your language' },
  'take-photo': { kn: 'ಫೋಟೋ ತೆಗೆಯಿರಿ', hi: 'फोटो लें', ta: 'போட்டோ எடுங்கள்', te: 'ఫోటో తీయండి', en: 'Take a photo' },
  yes: { kn: 'ಹೌದು', hi: 'हाँ', ta: 'ஆம்', te: 'అవును', en: 'Yes' },
  no: { kn: 'ಬೇಡ', hi: 'नहीं', ta: 'வேண்டாம்', te: 'వద్దు', en: 'No' },
  stop: { kn: 'ನಿಲ್ಲಿಸಿ', hi: 'रोकें', ta: 'நிறுத்து', te: 'ఆపండి', en: 'Stop' },
  next: { kn: 'ಮುಂದೆ', hi: 'आगे', ta: 'அடுத்து', te: 'తరువాత', en: 'Next' },
  save: { kn: 'ಉಳಿಸಿ', hi: 'सेव करें', ta: 'சேமி', te: 'సేవ్ చేయండి', en: 'Save' },
  'exit-short': { kn: 'ಹೊರಗೆ', hi: 'बाहर', ta: 'வெளியேறு', te: 'బయటకు', en: 'Exit' },
  'my-cash': { kn: 'ನನ್ನ ಕ್ಯಾಶ್', hi: 'मेरा कैश', ta: 'என் பணம்', te: 'నా క్యాష్', en: 'My cash' },
  'give-owner': { kn: 'ಮಾಲೀಕರಿಗೆ ಕೊಡಿ', hi: 'मालिक को दें', ta: 'உரிமையாளரிடம் கொடுங்கள்', te: 'యజమానికి ఇవ్వండి', en: 'Give to the owner' },
  fixed: { kn: 'ಸರಿ ಆಯಿತು', hi: 'ठीक हो गया', ta: 'சரி ஆனது', te: 'సరి అయింది', en: 'Fixed' },
  'new-complaint': { kn: 'ಹೊಸ ದೂರು', hi: 'नई शिकायत', ta: 'புதிய புகார்', te: 'కొత్త ఫిర్యాదు', en: 'New complaint' },
  'check-in': { kn: 'ಸೇರಿಸಿ', hi: 'चेक-इन करें', ta: 'சேர்க்கவும்', te: 'చేర్చండి', en: 'Check in' },
  'owner-approves': {
    kn: 'ಮಾಲೀಕರು ಒಪ್ಪಿಗೆ ಕೊಡುತ್ತಾರೆ',
    hi: 'मालिक मंज़ूरी देंगे',
    ta: 'உரிமையாளர் அனுமதிப்பார்',
    te: 'యజమాని ఆమోదిస్తారు',
    en: 'The owner will approve',
  },
  'late-fee': { kn: 'ತಡ ಶುಲ್ಕ', hi: 'लेट फीस', ta: 'தாமதக் கட்டணம்', te: 'ఆలస్య రుసుము', en: 'Late fee' },
  'paid-amount': { kn: '{amount} ಬಂತು', hi: '{amount} मिल गया', ta: '{amount} வந்தது', te: '{amount} వచ్చింది', en: '{amount} paid' },
  collect: { kn: 'ಪಡೆಯಿರಿ', hi: 'पैसे लें', ta: 'பெறுங்கள்', te: 'తీసుకోండి', en: 'Collect' },
  rent: { kn: 'ಬಾಡಿಗೆ', hi: 'किराया', ta: 'வாடகை', te: 'అద్దె', en: 'Rent' },
  deposit: { kn: 'ಡೆಪಾಸಿಟ್', hi: 'डिपॉज़िट', ta: 'வைப்புத் தொகை', te: 'డిపాజిట్', en: 'Deposit' },
  maintenance: { kn: 'ಮೇಂಟೆನೆನ್ಸ್', hi: 'मेंटेनेंस', ta: 'பராமரிப்பு', te: 'మెయింటెనెన్స్', en: 'Maintenance' },
  'take-all': { kn: '{amount} ತಗೊಳ್ಳಿ', hi: '{amount} लें', ta: '{amount} பெறுங்கள்', te: '{amount} తీసుకోండి', en: 'Take {amount}' },
}

export function getPhraseText(key: PhraseKey, lang: Lang, vars?: Record<string, string | number>): string {
  const entry = PHRASES[key]
  const raw = entry[lang]?.trim() ? entry[lang] : entry.en
  if (!vars) return raw
  return raw.replace(/\{(\w+)\}/g, (_, name: string) => (name in vars ? String(vars[name]) : `{${name}}`))
}
