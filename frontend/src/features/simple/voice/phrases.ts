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
  | 'approvals'
  | 'tenants'
  | 'monthly'
  | 'short-stay'
  | 'leave-date'
  | 'moving-in-on'
  | 'say-no'
  | 'ask-discount'
  | 'waiting-owner'
  | 'edit-room'
  | 'floor'
  | 'ac'
  | 'no-ac'
  | 'add-bed'
  | 'bed-on'
  | 'bed-off'
  | 'bed-name'
  | 'locality'
  | 'address'
  | 'daily-rate'
  | 'backup-upi'
  | 'bank-details'
  | 'house-rules'
  | 'close-building'
  | 'open-building'
  | 'poster'
  | 'name'
  | 'left-on'
  | 'account'
  | 'my-name'
  | 'business-name'
  | 'message-language'
  | 'gstin'
  | 'receipt-footer'
  | 'change-password'
  | 'old-password'
  | 'new-password'
  | 'sign-out-all'
  | 'app-lock'
  | 'enter-code'
  | 'recovery-codes'
  | 'alerts'
  | 'turn-on'
  | 'turn-off'
  | 'blocked'
  | 'rules'
  | 'rent-due-day'
  | 'notice-day'
  | 'per-day'
  | 'once'
  | 'late-fee-most'
  | 'details'
  | 'police-check'
  | 'not-done'
  | 'submitted'
  | 'verified'
  | 'food'
  | 'veg'
  | 'egg'
  | 'non-veg'
  | 'vehicle'
  | 'id-photos'
  | 'joined-on'
  | 'left-people'
  | 'spends'
  | 'add-spend'
  | 'close-day'
  | 'send-owner'
  | 'activity'
  | 'today'
  | 'yesterday'
  | 'add-tenant'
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
  | 'give-notice'
  | 'not-leaving'
  | 'moved-out'
  | 'last-day'
  | 'deposit-return'
  | 'give-back'
  | 'still-owes'
  | 'exit-deduction'
  | 'dues'
  | 'scan-to-join'
  | 'this-month'
  | 'money-in'
  | 'money-out'
  | 'left-over'
  | 'upi-check'
  | 'money-came'
  | 'not-came'
  | 'bank-statement'
  | 'to-check'
  | 'no-late-fee'
  | 'matched'
  | 'amount-wrong'
  | 'not-logged'
  | 'expense-check'
  | 'setup'
  | 'add'
  | 'scan'
  | 'add-building'
  | 'add-room'
  | 'building-name'
  | 'phone-number'
  | 'staff'
  | 'add-caretaker'
  | 'password'
  | 'beds-in-room'
  | 'room-number'
  | 'who-lets-in'
  | 'only-me'
  | 'caretaker-too'
  | 'scan-upi'
  | 'not-set'
  | 'is-this-right'
  | 'stop-person'
  | 'start-person'
  | 'existing-account'
  | 'send-login'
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
  approvals: { kn: 'ಅನುಮತಿಗಳು', hi: 'मंज़ूरी', ta: 'அனுமதிகள்', te: 'అనుమతులు', en: 'Approvals' },
  'rules': { kn: 'ನಿಯಮಗಳು', hi: 'नियम', ta: 'விதிகள்', te: 'నియమాలు', en: 'Rules' },
  'rent-due-day': { kn: 'ಬಾಡಿಗೆ ಕೊಡುವ ದಿನ', hi: 'किराया देने का दिन', ta: 'வாடகை கட்டும் நாள்', te: 'అద్దె కట్టే రోజు', en: 'Rent due by' },
  'notice-day': { kn: 'ನೋಟಿಸ್ ಕೊನೆಯ ದಿನ', hi: 'नोटिस की आखिरी तारीख', ta: 'நோட்டீஸ் கடைசி நாள்', te: 'నోటీసు చివరి రోజు', en: 'Notice by' },
  'per-day': { kn: 'ಪ್ರತಿ ದಿನ', hi: 'हर दिन', ta: 'ஒவ்வொரு நாளும்', te: 'ప్రతి రోజు', en: 'Each day' },
  'once': { kn: 'ಒಂದೇ ಸಲ', hi: 'एक बार', ta: 'ஒரு முறை', te: 'ఒక్కసారి', en: 'One time' },
  'late-fee-most': { kn: 'ಗರಿಷ್ಠ ತಡ ಶುಲ್ಕ', hi: 'ज़्यादा से ज़्यादा लेट फीस', ta: 'அதிகபட்ச தாமதக் கட்டணம்', te: 'గరిష్ఠ ఆలస్య రుసుము', en: 'Most late fee' },
  'details': { kn: 'ವಿವರ', hi: 'जानकारी', ta: 'விவரம்', te: 'వివరాలు', en: 'Details' },
  'police-check': { kn: 'ಪೊಲೀಸ್ ಪರಿಶೀಲನೆ', hi: 'पुलिस जांच', ta: 'போலீஸ் சரிபார்ப்பு', te: 'పోలీసు తనిఖీ', en: 'Police check' },
  'not-done': { kn: 'ಆಗಿಲ್ಲ', hi: 'नहीं हुआ', ta: 'செய்யவில்லை', te: 'కాలేదు', en: 'Not done' },
  'submitted': { kn: 'ಕೊಟ್ಟಿದೆ', hi: 'जमा किया', ta: 'கொடுத்தாச்சு', te: 'ఇచ్చాము', en: 'Given' },
  'verified': { kn: 'ಮುಗಿದಿದೆ', hi: 'हो गया', ta: 'முடிந்தது', te: 'అయింది', en: 'Done' },
  'food': { kn: 'ಊಟ', hi: 'खाना', ta: 'சாப்பாடு', te: 'భోజనం', en: 'Food' },
  'veg': { kn: 'ಸಸ್ಯಾಹಾರ', hi: 'शाकाहारी', ta: 'சைவம்', te: 'శాకాహారం', en: 'Veg' },
  'egg': { kn: 'ಮೊಟ್ಟೆ', hi: 'अंडा', ta: 'முட்டை', te: 'గుడ్డు', en: 'Egg' },
  'non-veg': { kn: 'ಮಾಂಸಾಹಾರ', hi: 'मांसाहारी', ta: 'அசைவம்', te: 'మాంసాహారం', en: 'Non-veg' },
  'vehicle': { kn: 'ವಾಹನ ಸಂಖ್ಯೆ', hi: 'गाड़ी नंबर', ta: 'வண்டி எண்', te: 'వాహనం నంబర్', en: 'Vehicle number' },
  'id-photos': { kn: 'ಗುರುತಿನ ಫೋಟೋ', hi: 'पहचान फोटो', ta: 'அடையாளப் புகைப்படம்', te: 'గుర్తింపు ఫోటో', en: 'ID photos' },
  'joined-on': { kn: 'ಬಂದ ದಿನ', hi: 'आने की तारीख', ta: 'சேர்ந்த நாள்', te: 'చేరిన రోజు', en: 'Joined on' },
  'left-people': { kn: 'ಬಿಟ್ಟು ಹೋದವರು', hi: 'जो चले गए', ta: 'காலி செய்தவர்கள்', te: 'వెళ్లిపోయినవారు', en: 'Moved out' },
  'spends': { kn: 'ಖರ್ಚುಗಳು', hi: 'खर्चे', ta: 'செலவுகள்', te: 'ఖర్చులు', en: 'Spends' },
  'add-spend': { kn: 'ಹೊಸ ಖರ್ಚು', hi: 'नया खर्च', ta: 'புதிய செலவு', te: 'కొత్త ఖర్చు', en: 'New spend' },
  'close-day': { kn: 'ಇಂದಿನ ಲೆಕ್ಕ', hi: 'आज का हिसाब', ta: 'இன்றைய கணக்கு', te: 'ఈ రోజు లెక్క', en: "Today's account" },
  'send-owner': { kn: 'ಮಾಲೀಕರಿಗೆ ಕಳುಹಿಸಿ', hi: 'मालिक को भेजें', ta: 'உரிமையாளருக்கு அனுப்பு', te: 'యజమానికి పంపండి', en: 'Send to owner' },
  'activity': { kn: 'ಏನೇನು ಆಯಿತು', hi: 'क्या हुआ', ta: 'என்ன நடந்தது', te: 'ఏం జరిగింది', en: 'Activity' },
  'today': { kn: 'ಇಂದು', hi: 'आज', ta: 'இன்று', te: 'ఈ రోజు', en: 'Today' },
  'yesterday': { kn: 'ನಿನ್ನೆ', hi: 'कल', ta: 'நேற்று', te: 'నిన్న', en: 'Yesterday' },
  'monthly': { kn: 'ತಿಂಗಳಿಗೆ', hi: 'महीने के लिए', ta: 'மாதத்திற்கு', te: 'నెలకు', en: 'Monthly' },
  'short-stay': { kn: 'ಕೆಲವು ದಿನ', hi: 'कुछ दिन', ta: 'சில நாட்கள்', te: 'కొన్ని రోజులు', en: 'Short stay' },
  'leave-date': { kn: 'ಹೋಗುವ ದಿನ', hi: 'जाने की तारीख', ta: 'போகும் நாள்', te: 'వెళ్ళే రోజు', en: 'Leaving on' },
  'moving-in-on': { kn: 'ಬರುವ ದಿನ', hi: 'आने की तारीख', ta: 'வரும் நாள்', te: 'వచ్చే రోజు', en: 'Moving in on' },
  'say-no': { kn: 'ಬೇಡ', hi: 'मना करें', ta: 'வேண்டாம்', te: 'వద్దు', en: 'Say no' },
  'ask-discount': { kn: 'ಮಾಲೀಕರನ್ನು ಕೇಳಿ', hi: 'मालिक से पूछें', ta: 'உரிமையாளரிடம் கேள்', te: 'యజమానిని అడగండి', en: 'Ask the owner' },
  'waiting-owner': { kn: 'ಮಾಲೀಕರ ಉತ್ತರಕ್ಕೆ ಕಾಯುತ್ತಿದೆ', hi: 'मालिक के जवाब का इंतज़ार', ta: 'உரிமையாளர் பதிலுக்கு காத்திருக்கிறது', te: 'యజమాని జవాబు కోసం వేచి ఉంది', en: 'Waiting for the owner' },
  'edit-room': { kn: 'ಕೋಣೆ ಬದಲಿಸಿ', hi: 'कमरा बदलें', ta: 'அறையை மாற்று', te: 'గది మార్చండి', en: 'Change room' },
  'floor': { kn: 'ಮಹಡಿ', hi: 'मंज़िल', ta: 'மாடி', te: 'అంతస్తు', en: 'Floor' },
  'ac': { kn: 'ಎಸಿ', hi: 'एसी', ta: 'ஏசி', te: 'ఏసీ', en: 'AC' },
  'no-ac': { kn: 'ಎಸಿ ಇಲ್ಲ', hi: 'एसी नहीं', ta: 'ஏசி இல்லை', te: 'ఏసీ లేదు', en: 'No AC' },
  'add-bed': { kn: 'ಬೆಡ್ ಸೇರಿಸಿ', hi: 'बेड जोड़ें', ta: 'படுக்கை சேர்', te: 'బెడ్ చేర్చండి', en: 'Add bed' },
  'bed-on': { kn: 'ಬಳಕೆಯಲ್ಲಿದೆ', hi: 'चालू', ta: 'பயன்பாட்டில்', te: 'వాడుకలో ఉంది', en: 'In use' },
  'bed-off': { kn: 'ಬಳಕೆಯಲ್ಲಿಲ್ಲ', hi: 'बंद', ta: 'பயன்பாட்டில் இல்லை', te: 'వాడుకలో లేదు', en: 'Not in use' },
  'bed-name': { kn: 'ಬೆಡ್ ಹೆಸರು', hi: 'बेड का नाम', ta: 'படுக்கை பெயர்', te: 'బెడ్ పేరు', en: 'Bed name' },
  'locality': { kn: 'ಪ್ರದೇಶ', hi: 'इलाका', ta: 'பகுதி', te: 'ప్రాంతం', en: 'Area' },
  'address': { kn: 'ವಿಳಾಸ', hi: 'पता', ta: 'முகவரி', te: 'చిరునామా', en: 'Address' },
  'daily-rate': { kn: 'ದಿನದ ಬಾಡಿಗೆ', hi: 'एक दिन का किराया', ta: 'ஒரு நாள் வாடகை', te: 'రోజు అద్దె', en: 'Rent per day' },
  'backup-upi': { kn: 'ಬೇರೆ UPI ಐಡಿ', hi: 'दूसरी UPI आईडी', ta: 'மாற்று UPI ஐடி', te: 'వేరే UPI ఐడి', en: 'Backup UPI ID' },
  'bank-details': { kn: 'ಬ್ಯಾಂಕ್ ವಿವರ', hi: 'बैंक जानकारी', ta: 'வங்கி விவரம்', te: 'బ్యాంక్ వివరాలు', en: 'Bank details' },
  'house-rules': { kn: 'ಮನೆಯ ನಿಯಮ', hi: 'घर के नियम', ta: 'வீட்டு விதிகள்', te: 'ఇంటి నియమాలు', en: 'House rules' },
  'close-building': { kn: 'ಕಟ್ಟಡ ಮುಚ್ಚಿ', hi: 'बिल्डिंग बंद करें', ta: 'கட்டிடத்தை மூடு', te: 'భవనం మూసివేయండి', en: 'Close building' },
  'open-building': { kn: 'ಕಟ್ಟಡ ತೆರೆಯಿರಿ', hi: 'बिल्डिंग खोलें', ta: 'கட்டிடத்தை திற', te: 'భవనం తెరవండి', en: 'Open building' },
  'poster': { kn: 'ಪೋಸ್ಟರ್ ಮುದ್ರಿಸಿ', hi: 'पोस्टर छापें', ta: 'போஸ்டர் அச்சிடு', te: 'పోస్టర్ ముద్రించండి', en: 'Print poster' },
  'name': { kn: 'ಹೆಸರು', hi: 'नाम', ta: 'பெயர்', te: 'పేరు', en: 'Name' },
  'left-on': { kn: 'ಬಿಟ್ಟ ದಿನ', hi: 'छोड़ने की तारीख', ta: 'காலி செய்த நாள்', te: 'ఖాళీ చేసిన రోజు', en: 'Left on' },
  'account': { kn: 'ನನ್ನ ಖಾತೆ', hi: 'मेरा खाता', ta: 'என் கணக்கு', te: 'నా ఖాతా', en: 'My account' },
  'my-name': { kn: 'ನನ್ನ ಹೆಸರು', hi: 'मेरा नाम', ta: 'என் பெயர்', te: 'నా పేరు', en: 'My name' },
  'business-name': { kn: 'ವ್ಯವಹಾರದ ಹೆಸರು', hi: 'कारोबार का नाम', ta: 'தொழில் பெயர்', te: 'వ్యాపారం పేరు', en: 'Business name' },
  'message-language': { kn: 'ಸಂದೇಶದ ಭಾಷೆ', hi: 'मैसेज की भाषा', ta: 'செய்தி மொழி', te: 'సందేశ భాష', en: 'Message language' },
  'gstin': { kn: 'ಜಿಎಸ್‌ಟಿ ಸಂಖ್ಯೆ', hi: 'जीएसटी नंबर', ta: 'ஜிஎஸ்டி எண்', te: 'జీఎస్టీ నంబర్', en: 'GST number' },
  'receipt-footer': { kn: 'ರಸೀದಿ ಕೆಳಗಿನ ಸಾಲು', hi: 'रसीद के नीचे की लाइन', ta: 'ரசீது கீழ் வரி', te: 'రసీదు కింది లైన్', en: 'Receipt footer' },
  'change-password': { kn: 'ಪಾಸ್‌ವರ್ಡ್ ಬದಲಿಸಿ', hi: 'पासवर्ड बदलें', ta: 'கடவுச்சொல் மாற்று', te: 'పాస్‌వర్డ్ మార్చండి', en: 'Change password' },
  'old-password': { kn: 'ಹಳೆಯ ಪಾಸ್‌ವರ್ಡ್', hi: 'पुराना पासवर्ड', ta: 'பழைய கடவுச்சொல்', te: 'పాత పాస్‌వర్డ్', en: 'Old password' },
  'new-password': { kn: 'ಹೊಸ ಪಾಸ್‌ವರ್ಡ್', hi: 'नया पासवर्ड', ta: 'புதிய கடவுச்சொல்', te: 'కొత్త పాస్‌వర్డ్', en: 'New password' },
  'sign-out-all': { kn: 'ಎಲ್ಲ ಫೋನ್‌ನಿಂದ ಹೊರಗೆ', hi: 'सभी फ़ोन से बाहर', ta: 'எங்கும் வெளியேறு', te: 'అన్ని ఫోన్ల నుండి బయటకు', en: 'Sign out everywhere' },
  'app-lock': { kn: 'ಆಪ್ ಲಾಕ್', hi: 'ऐप लॉक', ta: 'ஆப் பூட்டு', te: 'యాప్ లాక్', en: 'Authenticator lock' },
  'enter-code': { kn: '6 ಅಂಕಿ ಕೋಡ್', hi: '6 अंकों का कोड', ta: '6 இலக்க குறியீடு', te: '6 అంకెల కోడ్', en: '6-digit code' },
  'recovery-codes': { kn: 'ಉಳಿಸುವ ಕೋಡ್‌ಗಳು', hi: 'बचाव कोड', ta: 'மீட்பு குறியீடுகள்', te: 'రికవరీ కోడ్‌లు', en: 'Recovery codes' },
  'alerts': { kn: 'ಫೋನ್ ಸೂಚನೆಗಳು', hi: 'फ़ोन अलर्ट', ta: 'போன் அறிவிப்புகள்', te: 'ఫోన్ అలర్ట్‌లు', en: 'Phone alerts' },
  'turn-on': { kn: 'ಆನ್', hi: 'चालू', ta: 'இயக்கு', te: 'ఆన్', en: 'On' },
  'turn-off': { kn: 'ಆಫ್', hi: 'बंद', ta: 'நிறுத்து', te: 'ఆఫ్', en: 'Off' },
  'blocked': { kn: 'ಫೋನ್ ಸೆಟ್ಟಿಂಗ್‌ನಲ್ಲಿ ತಡೆ ಇದೆ', hi: 'फ़ोन सेटिंग में रोका है', ta: 'போன் அமைப்பில் தடுக்கப்பட்டது', te: 'ఫోన్ సెట్టింగ్‌లో ఆపారు', en: 'Blocked in phone settings' },
  tenants: { kn: 'ಬಾಡಿಗೆದಾರರು', hi: 'किरायेदार', ta: 'வாடகைதாரர்கள்', te: 'అద్దెదారులు', en: 'Tenants' },
  'add-tenant': { kn: 'ಹೊಸ ಬಾಡಿಗೆದಾರ', hi: 'नया किरायेदार', ta: 'புதிய வாடகைதாரர்', te: 'కొత్త అద్దెదారు', en: 'New tenant' },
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
  'give-notice': { kn: 'ಖಾಲಿ ಮಾಡುತ್ತಾರೆ', hi: 'छोड़ रहे हैं', ta: 'காலி செய்கிறார்', te: 'ఖాళీ చేస్తారు', en: 'Leaving' },
  'not-leaving': { kn: 'ಖಾಲಿ ಮಾಡುವುದಿಲ್ಲ', hi: 'नहीं छोड़ रहे', ta: 'காலி செய்யவில்லை', te: 'ఖాళీ చేయరు', en: 'Not leaving' },
  'moved-out': { kn: 'ಇಂದು ಖಾಲಿ ಮಾಡಿದರು', hi: 'आज खाली किया', ta: 'இன்று காலி செய்தார்', te: 'ఈరోజు ఖాళీ చేశారు', en: 'Moved out today' },
  'last-day': { kn: 'ಕೊನೆಯ ದಿನ', hi: 'आखिरी दिन', ta: 'கடைசி நாள்', te: 'చివరి రోజు', en: 'Last day' },
  'deposit-return': { kn: 'ಡೆಪಾಸಿಟ್ ವಾಪಸ್', hi: 'डिपॉज़िट वापसी', ta: 'டெபாசிட் திருப்பி', te: 'డిపాజిట్ వాపసు', en: 'Return deposit' },
  'give-back': { kn: 'ವಾಪಸ್ ಕೊಡಿ', hi: 'वापस दें', ta: 'திருப்பி கொடுங்கள்', te: 'తిరిగి ఇవ్వండి', en: 'Give back' },
  'still-owes': { kn: 'ಇನ್ನೂ ಬಾಕಿ', hi: 'अभी बाकी है', ta: 'இன்னும் பாக்கி', te: 'ఇంకా బాకీ', en: 'Still owes' },
  'exit-deduction': { kn: 'ಖಾಲಿ ಕಡಿತ', hi: 'निकासी कटौती', ta: 'வெளியேறும் கழிவு', te: 'ఖాళీ కోత', en: 'Exit deduction' },
  dues: { kn: 'ಬಾಕಿ', hi: 'बकाया', ta: 'பாக்கி', te: 'బాకీ', en: 'Dues' },
  'scan-to-join': {
    kn: 'ಹೊಸಬರು ಈ QR ಸ್ಕ್ಯಾನ್ ಮಾಡಲಿ',
    hi: 'नए किरायेदार यह QR स्कैन करें',
    ta: 'புதியவர் இந்த QR-ஐ ஸ்கேன் செய்யட்டும்',
    te: 'కొత్తవారు ఈ QR స్కాన్ చేయాలి',
    en: 'New tenant scans this QR',
  },
  'this-month': { kn: 'ಈ ತಿಂಗಳು', hi: 'इस महीने', ta: 'இந்த மாதம்', te: 'ఈ నెల', en: 'This month' },
  'money-in': { kn: 'ಬಂದ ಹಣ', hi: 'आया पैसा', ta: 'வந்த பணம்', te: 'వచ్చిన డబ్బు', en: 'Money in' },
  'money-out': { kn: 'ಖರ್ಚು', hi: 'खर्च', ta: 'செலவு', te: 'ఖర్చు', en: 'Spent' },
  'left-over': { kn: 'ಉಳಿದದ್ದು', hi: 'बचा', ta: 'மீதம்', te: 'మిగిలింది', en: 'Left' },
  'upi-check': { kn: 'UPI ಚೆಕ್', hi: 'UPI जाँच', ta: 'UPI சரிபார்', te: 'UPI తనిఖీ', en: 'Check UPI' },
  'money-came': { kn: 'ಹಣ ಬಂತು', hi: 'पैसा आया', ta: 'பணம் வந்தது', te: 'డబ్బు వచ్చింది', en: 'Money came' },
  'not-came': { kn: 'ಹಣ ಬಂದಿಲ್ಲ', hi: 'पैसा नहीं आया', ta: 'பணம் வரவில்லை', te: 'డబ్బు రాలేదు', en: 'Not received' },
  'bank-statement': { kn: 'ಬ್ಯಾಂಕ್ ಸ್ಟೇಟ್‌ಮೆಂಟ್', hi: 'बैंक स्टेटमेंट', ta: 'வங்கி அறிக்கை', te: 'బ్యాంక్ స్టేట్‌మెంట్', en: 'Bank statement' },
  'to-check': { kn: 'ನೋಡಬೇಕು', hi: 'जाँचना है', ta: 'சரிபார்க்க', te: 'చూడాలి', en: 'To check' },
  'no-late-fee': { kn: 'ತಡ ಶುಲ್ಕ ಬೇಡ', hi: 'लेट फीस हटाएँ', ta: 'தாமதக் கட்டணம் வேண்டாம்', te: 'ఆలస్య రుసుము వద్దు', en: 'No late fee' },
  matched: { kn: 'ಸರಿ ಇದೆ', hi: 'मिल गया', ta: 'சரியாக உள்ளது', te: 'సరిపోయింది', en: 'Matched' },
  'amount-wrong': { kn: 'ಮೊತ್ತ ಬೇರೆ', hi: 'रकम अलग', ta: 'தொகை வேறு', te: 'మొత్తం వేరు', en: 'Amount differs' },
  'not-logged': { kn: 'ದಾಖಲಾಗಿಲ್ಲ', hi: 'दर्ज नहीं', ta: 'பதிவில் இல்லை', te: 'నమోదు కాలేదు', en: 'Not logged' },
  add: { kn: 'ಸೇರಿಸಿ', hi: 'जोड़ें', ta: 'சேர்', te: 'చేర్చండి', en: 'Add' },
  scan: { kn: 'ಸ್ಕ್ಯಾನ್', hi: 'स्कैन', ta: 'ஸ்கேன்', te: 'స్కాన్', en: 'Scan' },
  setup: { kn: 'ಸೆಟಪ್', hi: 'सेटअप', ta: 'அமைப்பு', te: 'సెటప్', en: 'Setup' },
  'add-building': { kn: 'ಹೊಸ ಕಟ್ಟಡ', hi: 'नई बिल्डिंग', ta: 'புதிய கட்டடம்', te: 'కొత్త భవనం', en: 'Add building' },
  'add-room': { kn: 'ಹೊಸ ರೂಮ್', hi: 'नया कमरा', ta: 'புதிய அறை', te: 'కొత్త గది', en: 'Add room' },
  'building-name': { kn: 'ಕಟ್ಟಡದ ಹೆಸರು', hi: 'बिल्डिंग का नाम', ta: 'கட்டடத்தின் பெயர்', te: 'భవనం పేరు', en: 'Building name' },
  'phone-number': { kn: 'ಫೋನ್ ನಂಬರ್', hi: 'फ़ोन नंबर', ta: 'போன் எண்', te: 'ఫోన్ నంబర్', en: 'Phone number' },
  staff: { kn: 'ಕೆಲಸದವರು', hi: 'स्टाफ़', ta: 'பணியாளர்கள்', te: 'సిబ్బంది', en: 'Staff' },
  'add-caretaker': { kn: 'ಹೊಸ ಕೇರ್‌ಟೇಕರ್', hi: 'नया केयरटेकर', ta: 'புதிய பராமரிப்பாளர்', te: 'కొత్త కేర్‌టేకర్', en: 'Add caretaker' },
  password: { kn: 'ಪಾಸ್‌ವರ್ಡ್', hi: 'पासवर्ड', ta: 'கடவுச்சொல்', te: 'పాస్‌వర్డ్', en: 'Password' },
  'beds-in-room': { kn: 'ರೂಮಿನಲ್ಲಿ ಬೆಡ್', hi: 'कमरे में बेड', ta: 'அறையில் படுக்கை', te: 'గదిలో బెడ్లు', en: 'Beds in room' },
  'room-number': { kn: 'ರೂಮ್ ನಂಬರ್', hi: 'कमरा नंबर', ta: 'அறை எண்', te: 'గది నంబర్', en: 'Room number' },
  'who-lets-in': { kn: 'ಹೊಸಬರನ್ನು ಯಾರು ಒಳಗೆ ಬಿಡುತ್ತಾರೆ', hi: 'नए किरायेदार को कौन रखे', ta: 'புதியவரை யார் சேர்ப்பது', te: 'కొత్తవారిని ఎవరు చేర్చాలి', en: 'Who lets new tenants in' },
  'only-me': { kn: 'ನಾನು ಮಾತ್ರ', hi: 'सिर्फ़ मैं', ta: 'நான் மட்டும்', te: 'నేను మాత్రమే', en: 'Only me' },
  'caretaker-too': { kn: 'ಕೇರ್‌ಟೇಕರ್ ಕೂಡ', hi: 'केयरटेकर भी', ta: 'பராமரிப்பாளரும்', te: 'కేర్‌టేకర్ కూడా', en: 'Caretaker too' },
  'scan-upi': { kn: 'UPI QR ಸ್ಕ್ಯಾನ್ ಮಾಡಿ', hi: 'UPI QR स्कैन करें', ta: 'UPI QR ஸ்கேன் செய்', te: 'UPI QR స్కాన్ చేయండి', en: 'Scan UPI QR' },
  'not-set': { kn: 'ಇನ್ನೂ ಇಲ್ಲ', hi: 'अभी नहीं', ta: 'இன்னும் இல்லை', te: 'ఇంకా లేదు', en: 'Not set' },
  'is-this-right': { kn: 'ಇದು ಸರಿನಾ?', hi: 'क्या यह सही है?', ta: 'இது சரியா?', te: 'ఇది సరైనదా?', en: 'Is this right?' },
  'stop-person': { kn: 'ಕೆಲಸ ನಿಲ್ಲಿಸಿ', hi: 'काम बंद करें', ta: 'வேலையை நிறுத்து', te: 'పని ఆపండి', en: 'Stop access' },
  'start-person': { kn: 'ಮತ್ತೆ ಶುರು ಮಾಡಿ', hi: 'फिर से चालू करें', ta: 'மீண்டும் தொடங்கு', te: 'మళ్ళీ ప్రారంభించండి', en: 'Give access again' },
  'existing-account': {
    kn: 'ಇವರಿಗೆ ಈಗಾಗಲೇ ಖಾತೆ ಇದೆ; ಅವರ ಪಾಸ್‌ವರ್ಡ್ ಬಳಸುತ್ತಾರೆ',
    hi: 'इनका पहले से खाता है; वे अपना पासवर्ड इस्तेमाल करेंगे',
    ta: 'இவருக்கு ஏற்கனவே கணக்கு உள்ளது; அவர் கடவுச்சொல்லையே பயன்படுத்துவார்',
    te: 'వీరికి ఇప్పటికే ఖాతా ఉంది; వారి పాస్‌వర్డ్‌నే వాడతారు',
    en: 'Already has an account; they use their own password',
  },
  'send-login': { kn: 'ಲಾಗಿನ್ ಕಳಿಸಿ', hi: 'लॉगिन भेजें', ta: 'உள்நுழைவு அனுப்பு', te: 'లాగిన్ పంపండి', en: 'Send login' },
  'expense-check': { kn: 'ಖರ್ಚು ನೋಡಿ', hi: 'खर्च देखें', ta: 'செலவு சரிபார்', te: 'ఖర్చు చూడండి', en: 'Check spending' },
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
