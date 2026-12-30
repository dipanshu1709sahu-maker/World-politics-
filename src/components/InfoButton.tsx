import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, HelpCircle, Info, Search, X } from 'lucide-react';

export type InfoTopicKey =
  | 'gdp'
  | 'treasury'
  | 'happiness'
  | 'softPower'
  | 'approval'
  | 'military'
  | 'factories'
  | 'warehouse'
  | 'supplyDemand'
  | 'tradeRequests'
  | 'taxTariff'
  | 'tariff'
  | 'rdBudget'
  | 'welfare'
  | 'defenseRd'
  | 'warAttrition'
  | 'proxyWar'
  | 'armsMarket'
  | 'colonies'
  | 'bond'
  | 'unVeto'
  | 'elections'
  | 'stockpile'
  | 'groups';

interface TopicContent {
  titleEn: string;
  titleHi: string;
  whatEn: string;
  whatHi: string;
  howEn: string;
  howHi: string;
  tipEn: string;
  tipHi: string;
}

export const INFO_TOPICS: Record<InfoTopicKey, TopicContent> = {
  gdp: {
    titleEn: 'GDP & Economic Growth',
    titleHi: 'GDP और आर्थिक विकास (Growth)',
    whatEn: 'Total size of your nation’s economy in billions of dollars ($B) and its annual growth rate.',
    whatHi: 'आपके देश की कुल अर्थव्यवस्था ($B में) और हर साल इसके बढ़ने की रफ़्तार।',
    howEn: 'Rises with exports, low taxes, high R&D, and colony tribute. Falls during wars or high inflation.',
    howHi: 'एक्सपोर्ट, कम टैक्स, ज़्यादा R&D और कॉलोनी के राजस्व से बढ़ती है। युद्ध और महंगाई से गिरती है।',
    tipEn: 'Tap the GDP Growth number anytime to see exact live factors and tips to grow faster.',
    tipHi: 'ऊपर GDP Growth पर टैप करके जानें कि इसे और तेज़ी से कैसे बढ़ाएं।',
  },
  treasury: {
    titleEn: 'National Treasury',
    titleHi: 'राष्ट्रीय खजाना (Treasury)',
    whatEn: 'Cash reserve available right now to build factories, buy weapons, fund R&D, or launch campaigns.',
    whatHi: 'अभी खर्च करने के लिए उपलब्ध सरकारी नकद राशि ($B)।',
    howEn: 'Earned from taxes, export deals, customs tariffs, arms sales, reparations, and colony tribute.',
    howHi: 'टैक्स, एक्सपोर्ट, टैरिफ शुल्क, हथियार बेचने और कॉलोनी टैक्स से पैसा आता है।',
    tipEn: 'Accept buyer trade requests and export surplus warehouse goods to keep treasury positive.',
    tipHi: 'खजाना भरने के लिए Warehouse से सामान बेचें और Trade Requests स्वीकार करें।',
  },
  happiness: {
    titleEn: 'Happiness Index',
    titleHi: 'खुशहाली इंडेक्स (Happiness)',
    whatEn: 'Measures how satisfied and prosperous your citizens feel (0 to 100).',
    whatHi: 'आपके देश के नागरिक कितने खुश और संतुष्ट हैं (0 से 100)।',
    howEn: 'Boosted by welfare spending, factories/jobs, peace treaties, and low inflation. Drops during wars.',
    howHi: 'वेलफेयर बजट, नई फैक्ट्री (रोज़गार), शांति और कम महंगाई से बढ़ता है। युद्ध होने पर घटता है।',
    tipEn: 'Keep Happiness above 72 to stay eligible for campaign victory and win elections easily.',
    tipHi: 'चुनाव और गेम जीतने के लिए Happiness को 72+ रखने की कोशिश करें।',
  },
  softPower: {
    titleEn: 'Soft Power & Global Prestige',
    titleHi: 'सॉफ्ट पावर (विश्व में प्रतिष्ठा)',
    whatEn: 'Your diplomatic respect, technology reputation, and global influence (0 to 100).',
    whatHi: 'दुनिया के अन्य देशों में आपके देश का सम्मान, तकनीक और प्रभाव (0 से 100)।',
    howEn: 'Grows with R&D budget, foreign aid, trade/peace pacts, and releasing colonies. Falls if you start wars.',
    howHi: 'R&D, विदेशी मदद (Aid), शांति समझौते से बढ़ती है। युद्ध छेड़ने या कॉलोनी बनाने पर घटती है।',
    tipEn: 'High Soft Power makes UN votes and tough diplomatic summits much easier to win.',
    tipHi: 'ज़्यादा सॉफ्ट पावर से UN में वोट और मुश्किल डील आसानी से मिलती है।',
  },
  approval: {
    titleEn: 'Public Approval',
    titleHi: 'जनता का समर्थन (Approval)',
    whatEn: 'Percentage of voters who support your government heading into the next election.',
    whatHi: 'कितने प्रतिशत लोग अभी आपकी सरकार का समर्थन कर रहे हैं।',
    howEn: 'Tracks Happiness, GDP growth, winning wars, and campaign initiatives.',
    howHi: 'खुशहाली, GDP ग्रोथ, युद्ध जीतने और चुनावी अभियानों से बढ़ता है।',
    tipEn: 'Before election turn reaches 0Q, run Outreach or Welfare initiatives if approval dips below 50%.',
    tipHi: 'चुनाव आने से पहले (0Q) अगर Approval 50% से कम हो तो कैंपेन या वेलफेयर चलाएं।',
  },
  military: {
    titleEn: 'Military Power Rating',
    titleHi: 'सैन्य शक्ति (Military Power)',
    whatEn: 'Combined strength score from troops, tanks, fighter jets, navy, missiles, drones, nukes, and readiness.',
    whatHi: 'आपकी सेना, टैंक, जेट, नौसेना, मिसाइल, ड्रोन और परमाणु हथियारों की कुल ताकत।',
    howEn: 'Drops automatically when units are lost in active wars. Rises when you build or import weapons.',
    howHi: 'युद्ध के दौरान हर तिमाही सेना व हथियार नष्ट होने पर यह घटती है। नए हथियार बनाने/खरीदने पर बढ़ती है।',
    tipEn: 'Research advanced weapons in Defense R&D Lab before declaring war on strong nations.',
    tipHi: 'बड़े देश से युद्ध से पहले Defense R&D Lab में आधुनिक हथियार अनलॉक करें।',
  },
  factories: {
    titleEn: 'Factories & Quarterly Production',
    titleHi: 'फैक्ट्री और हर तिमाही उत्पादन',
    whatEn: 'Each commodity shows Factory Output/Q minus Domestic Use/Q (which rises as your population grows).',
    whatHi: 'हर सामान के लिए फैक्ट्री का उत्पादन/Q और देश की अपनी खपत/Q (जो जनसंख्या बढ़ने के साथ बढ़ती है)।',
    howEn: 'Leftover net surplus flows into your Warehouse (sellable) and Strategic Reserve Vault (locked by Hold %).',
    howHi: 'बचा हुआ सरप्लस दो जगह जाता है: Warehouse (बेचने लायक) और Reserve Vault (Hold % से लॉक किया हुआ)।',
    tipEn: 'Watch Domestic Use rise every quarter with population growth — expand factories before you hit shortage!',
    tipHi: 'जनसंख्या बढ़ने से खपत बढ़ती है — कमी आने से पहले नई फैक्ट्री (+4) लगा लें।',
  },
  warehouse: {
    titleEn: 'Warehouse vs Strategic Reserve (Hold)',
    titleHi: 'गोदाम (Warehouse) बनाम रिज़र्व लॉक (Hold)',
    whatEn: 'Warehouse holds your REAL physical units ready to sell. Reserve Vault stores locked units off-market to push prices up.',
    whatHi: 'Warehouse में असली तैयार सामान रहता है जिसे आप बेच सकते हैं। Reserve Vault में Hold % वाला सामान लॉक रहता है ताकि बाज़ार में कीमत बढ़े।',
    howEn: 'Every sale deducts real units from your Warehouse — you can NEVER sell 20 units fifty times! Advance a quarter to refill from factories.',
    howHi: 'हर बिक्री पर Warehouse से उतने ही यूनिट घटते हैं (अब अनलिमिटेड बिक्री नहीं होती)। नई सप्लाई अगली तिमाही में फैक्ट्री से आती है।',
    tipEn: 'Need more sellable stock right now? Click "Unlock" on any Reserve Vault to move locked units back to your Warehouse.',
    tipHi: 'अगर Warehouse खाली हो तो Reserve Vault पर "Unlock" दबाकर लॉक किया सामान गोदाम में लाएं।',
  },
  supplyDemand: {
    titleEn: 'Supply, Demand & Rising Population',
    titleHi: 'सप्लाई, डिमांड और बढ़ती जनसंख्या',
    whatEn: 'Global effective supply (production minus locked reserves) vs total world demand.',
    whatHi: 'दुनिया की कुल सप्लाई (लॉक रिज़र्व घटाकर) बनाम दुनिया की कुल मांग।',
    howEn: 'Population grows every quarter, steadily increasing demand for food, oil, medicine, and goods.',
    howHi: 'हर तिमाही जनसंख्या बढ़ती है, जिससे अनाज, तेल, दवाइयों और कपड़ों की मांग अपने आप बढ़ती जाती है।',
    tipEn: 'Combine Reserve Hold with a bilateral/group Price Deal to steer commodity prices higher.',
    tipHi: 'कीमत बढ़ाने के लिए Reserve Hold % और Price Deal दोनों का इस्तेमाल करें।',
  },
  tradeRequests: {
    titleEn: 'Manual Trade Requests & Warehouse Check',
    titleHi: 'मैनुअल व्यापार अनुरोध (Trade Requests)',
    whatEn: 'Trade is 100% manual. Every request shows Goods Value + Tariff % = Customs Duty $B + Total.',
    whatHi: 'व्यापार पूरी तरह मैनुअल है। हर अनुरोध पर सामान की कीमत, टैरिफ %, कस्टम्स शुल्क और कुल राशि साफ दिखती है।',
    howEn: 'Accepting a sell request deducts physical units from your Warehouse. Buying adds units into your Warehouse.',
    howHi: 'बेचने पर Warehouse से असली यूनिट घटते हैं। खरीदने पर आपके Warehouse में नए यूनिट जुड़ते हैं।',
    tipEn: 'Check your Warehouse count before hitting Accept — if it is below Quantity, unlock Reserve or wait for next quarter.',
    tipHi: 'Accept करने से पहले अपना Warehouse स्टॉक चेक कर लें।',
  },
  taxTariff: {
    titleEn: 'Domestic Tax & Fiscal Sliders',
    titleHi: 'टैक्स दर और बजट नीति',
    whatEn: 'Tax controls income collected from citizens/firms; Default Tariff sets the starting customs duty (18%).',
    whatHi: 'टैक्स घरेलू कमाई तय करता है, और डिफ़ॉल्ट टैरिफ विदेशी सामान पर लगने वाला कस्टम्स शुल्क (शुरुआती 18%) है।',
    howEn: 'High taxes earn cash faster but slow GDP growth. High tariffs protect local factories but upset trade partners.',
    howHi: 'ज़्यादा टैक्स से खजाना भरता है पर GDP धीमी होती है। ज़्यादा टैरिफ से दूसरे देश नाराज़ हो सकते हैं।',
    tipEn: 'Negotiate bilateral tariffs lower in Summits or Groups to boost trade volume with allies.',
    tipHi: 'दोस्तों के साथ बातचीत करके टैरिफ 18% से कम करें ताकि व्यापार तेज़ी से बढ़े।',
  },
  tariff: {
    titleEn: 'What is a Tariff & How 18% Works',
    titleHi: 'टैरिफ (Tariff) क्या है और कैसे काम करता है?',
    whatEn: 'A tariff is a customs import tax charged when goods cross a border. By default, every country starts at 18%.',
    whatHi: 'टैरिफ दूसरे देश से सामान आने पर लगने वाला कस्टम्स टैक्स है। गेम में शुरुआत में सभी देशों का टैरिफ 18% होता है।',
    howEn: 'Example: On a $100B import at 18% tariff → Goods Value = $100B + Customs Duty = $18B → Total Paid = $118B! Lowering tariff to 10% cuts the duty to $10B (saving $8B).',
    howHi: 'उदाहरण: $100B का सामान 18% टैरिफ पर → सामान = $100B + टैरिफ शुल्क = $18B → कुल = $118B! टैरिफ 10% करने पर शुल्क घटकर $10B रह जाता है ($8B की बचत)।',
    tipEn: 'Importers collect tariff revenue for treasury, while exporters prefer lower tariffs so their goods stay cheap.',
    tipHi: 'सामान मंगाने वाले देश को टैरिफ का पैसा मिलता है, जबकि बेचने वाला देश कम टैरिफ चाहता है।',
  },
  rdBudget: {
    titleEn: 'R&D & Innovation Budget',
    titleHi: 'R&D और रिसर्च बजट',
    whatEn: 'Share of GDP invested in science, tech exports, and defense laboratories.',
    whatHi: 'विज्ञान, टेक्नोलॉजी और नए हथियारों की रिसर्च में खर्च होने वाला GDP हिस्सा।',
    howEn: 'Higher R&D gives faster GDP growth, more Soft Power, and more Defense Research Points (RP) every quarter.',
    howHi: 'ज़्यादा R&D से हर तिमाही GDP ग्रोथ, सॉफ्ट पावर और डिफेंस रिसर्च पॉइंट्स (RP) तेज़ी से मिलते हैं।',
    tipEn: 'Raise R&D above 3% to unlock fighter jets, missiles, destroyers, and nuclear tech faster.',
    tipHi: 'बड़े हथियार जल्दी अनलॉक करने के लिए R&D को 3% से ऊपर रखें।',
  },
  welfare: {
    titleEn: 'Welfare & Public Happiness',
    titleHi: 'वेलफेयर (जनकल्याण) बजट',
    whatEn: 'Government spending on healthcare, food security, schools, and subsidies.',
    whatHi: 'स्वास्थ्य, शिक्षा, अनाज और सब्सिडी पर सरकार का खर्च।',
    howEn: 'Raises citizen Happiness and Government Approval every quarter, though it costs treasury.',
    howHi: 'यह हर तिमाही जनता की खुशहाली और चुनाव में समर्थन बढ़ाता है।',
    tipEn: 'Increase Welfare gradually before elections if your Happiness falls below 65.',
    tipHi: 'अगर खुशहाली 65 से कम है या चुनाव पास हैं, तो वेलफेयर थोड़ा बढ़ा दें।',
  },
  defenseRd: {
    titleEn: 'Weapons R&D Tech Tree',
    titleHi: 'हथियार रिसर्च लैब (Tech Tree)',
    whatEn: 'Not every country starts with all modern weapons. Unlock advanced tiers using Research Points (RP) and cash.',
    whatHi: 'हर देश के पास शुरुआत से सभी बड़े हथियार नहीं होते। यहाँ RP और पैसे से उन्हें अनलॉक करें।',
    howEn: 'Earn RP every quarter based on R&D budget. Locked weapons cannot be built domestically until researched.',
    howHi: 'हर तिमाही R&D बजट से RP मिलते हैं। अनलॉक किए बिना आप देश में बड़ा हथियार नहीं बना सकते।',
    tipEn: 'While researching, you can still negotiate arms imports from an allied country.',
    tipHi: 'रिसर्च पूरी होने तक आप उसे किसी दोस्त देश से खरीद (Import) सकते हैं।',
  },
  warAttrition: {
    titleEn: 'Active Wars & Real Attrition',
    titleHi: 'युद्ध और असली नुकसान (Attrition)',
    whatEn: 'Wars drain BOTH sides every quarter — troops, tanks, jets, navy, missiles, drones, GDP, and treasury.',
    whatHi: 'युद्ध होने पर हर तिमाही दोनों देशों की सेना, टैंक, जेट, नौसेना, मिसाइल और अर्थव्यवस्था कमजोर होती है।',
    howEn: 'War Score moves from -100 to +100. Stronger armies and tactical strikes inflict heavier losses.',
    howHi: 'मज़बूत सेना और हमलों से War Score +75 तक ले जाकर जीत हासिल करें।',
    tipEn: 'Hit +75 War Score to win and choose between Colony Capture, Reparations, or Friendly Regime.',
    tipHi: 'War Score +75 पहुँचते ही जीते हुए देश को कॉलोनी बना सकते हैं या हर्जाना वसूल सकते हैं।',
  },
  proxyWar: {
    titleEn: 'Covert Proxy Conflict Ops',
    titleHi: 'प्रॉक्सी युद्ध (दूसरे देशों को लड़ाना)',
    whatEn: 'Secretly fund and arm one rival nation against another without sending your own troops.',
    whatHi: 'अपनी सेना भेजे बिना गुप्त रूप से पैसे व हथियार देकर दो देशों में टकराव कराना।',
    howEn: 'Costs $18B and Soft Power, weakens rivals, and opens arms export demand.',
    howHi: 'इससे दुश्मन देश कमजोर होते हैं और आपके हथियार बेचने के मौके खुलते हैं।',
    tipEn: 'Use Covert Arms Shipments in the Arms Market to quietly tip ongoing wars.',
    tipHi: 'चल रहे युद्ध में गुप्त हथियार सप्लाई करके अपनी पसंद के देश को जिताएं।',
  },
  armsMarket: {
    titleEn: 'Arms Imports & Exports',
    titleHi: 'हथियार खरीदना और बेचना',
    whatEn: 'Buy weapons you have not unlocked yet, or sell surplus stockpile to earn big treasury cash.',
    whatHi: 'बिना रिसर्च किए भी दूसरे देशों से हथियार खरीदें या अपने अतिरिक्त हथियार बेचकर पैसा कमाएं।',
    howEn: 'Requires the seller to have unlocked the tech and maintain Bond above -35.',
    howHi: 'हथियार सिर्फ उसी देश से खरीदा जा सकता है जिसके पास तकनीक हो और रिश्ते ठीक हों।',
    tipEn: 'Selling weapons to warring nations earns quick profit (+25% markup).',
    tipHi: 'हथियार बेचकर खजाना तेज़ी से भरें।',
  },
  colonies: {
    titleEn: 'Captured Colonies & Tribute',
    titleHi: 'कॉलोनी (जीता हुआ देश) और राजस्व',
    whatEn: 'Defeated nations captured after reaching +75 War Score become your colonies.',
    whatHi: 'युद्ध जीतने के बाद कब्ज़ा किए गए देश आपकी कॉलोनी बन जाते हैं।',
    howEn: 'Each colony pays quarterly GDP tribute and keeps tariffs ultra-low (2%), though it lowers Soft Power.',
    howHi: 'हर कॉलोनी हर तिमाही आपको टैक्स (Tribute) देती है और सस्ते व्यापार की छूट मिलती है।',
    tipEn: 'Release a Colony anytime to gain +10 Soft Power and improve global relations.',
    tipHi: 'चाहें तो कॉलोनी को आज़ाद करके +10 सॉफ्ट पावर जीतें।',
  },
  bond: {
    titleEn: 'Bilateral Bond (-100 to +100)',
    titleHi: 'द्विपक्षीय संबंध (Bond)',
    whatEn: 'Measures trust and friendship between your nation and another country.',
    whatHi: 'आपके और दूसरे देश के बीच दोस्ती और भरोसे का स्कोर।',
    howEn: 'Leaders will REJECT defense pacts or sharp tariff cuts if Bond is too low or you offer nothing in return.',
    howHi: 'अगर Bond कम हो या बदले में कोई फायदा न हो तो नेता सीधे डील से मना कर देते हैं।',
    tipEn: 'Offer mutual investment, aid, or gradual tariff cuts to win tougher leaders over.',
    tipHi: 'सख़्त नेताओं को मनाने के लिए बदले में ट्रेड, निवेश या समर्थन का ऑफर दें।',
  },
  unVeto: {
    titleEn: 'United Nations & Veto Power',
    titleHi: 'संयुक्त राष्ट्र (UN) और वीटो पावर',
    whatEn: 'Global assembly where all 34 nations vote on ceasefires, tariff cuts, sanctions, or Security Council reform.',
    whatHi: 'वैश्विक मंच जहाँ सभी 34 देश शांति, टैरिफ कटौती, प्रतिबंध और सुधार पर वोट डालते हैं।',
    howEn: 'P5 permanent members hold veto power. Non-P5 nations can pass UNSC Reform resolutions.',
    howHi: 'P5 देशों के पास वीटो पावर होती है। बाकी देश सुधार प्रस्ताव ला सकते हैं।',
    tipEn: 'Lobby votes ($10B) right before closing the vote if a resolution is close.',
    tipHi: 'वोट बंद करने से पहले Lobby Votes ($10B) दबाकर समर्थन जुटाएं।',
  },
  elections: {
    titleEn: 'Elections & Term Mandate',
    titleHi: 'आम चुनाव और कार्यकाल',
    whatEn: 'Every 16 quarters (4 years), citizens vote for your ruling party or the opposition.',
    whatHi: 'हर 16 तिमाहियों (4 साल) में जनता आपकी सरकार के काम पर वोट डालती है।',
    howEn: 'Projected vote share follows Approval, Happiness, GDP growth, and war outcomes.',
    howHi: 'आपका वोट प्रतिशत खुशहाली, GDP ग्रोथ और युद्ध प्रदर्शन पर निर्भर करता है।',
    tipEn: 'Use all 3 annual Campaign Initiatives before your election timer hits 0Q.',
    tipHi: 'चुनाव से पहले हर साल मिलने वाले 3 कैंपेन एक्शन ज़रूर इस्तेमाल करें।',
  },
  stockpile: {
    titleEn: 'Strategic Reserve Lock (Hold %)',
    titleHi: 'रिज़र्व लॉक (Hold %) और प्राइस डील',
    whatEn: 'Controls what percentage of NEW quarterly surplus goes into your locked Strategic Reserve Vault instead of your sellable Warehouse.',
    whatHi: 'तय करता है कि अगली तिमाही के नए सरप्लस का कितना % Warehouse के बजाय लॉक किए हुए Reserve Vault में जाएगा।',
    howEn: '0% Hold = all surplus is sellable right away. 50% Hold = half is locked off-market so global prices rise!',
    howHi: '0% Hold = सारा सामान बेचने के लिए Warehouse में जाएगा। 50% Hold = आधा सामान लॉक होगा जिससे बाज़ार में कीमत बढ़ेगी!',
    tipEn: 'Hold 50-75% when you want prices to spike, then click "Unlock" or "Sell Reserve" to cash out at high rates!',
    tipHi: 'कीमत बढ़ाने के लिए 50-75% लॉक रखें और महंगा होने पर "Sell Reserve" से मुनाफ़ा कमाएं।',
  },
  groups: {
    titleEn: 'Custom Groups & Realistic Group Chat',
    titleHi: 'कस्टम ग्रुप और ग्रुप चैट',
    whatEn: 'Create alliances/cartels with any name and member countries. Leaders debate based on their own national interests!',
    whatHi: 'अपना ग्रुप बनाएं और नाम दें। यहाँ हर नेता अपने देश के फायदे के हिसाब से बहस और फैसला करता है!',
    howEn: 'Oil exporters want higher prices; importers push back against withholding. Propose compromises to ratify group deals.',
    howHi: 'तेल बेचने वाले देश महंगा रेट चाहते हैं, जबकि खरीदने वाले विरोध करते हैं। बीच का रास्ता निकालकर डील साइन करें।',
    tipEn: 'Default group tariff starts at 18%. Try proposing "tariff 12% karo" or "oil supply 35% stock karo".',
    tipHi: 'शुरुआती ग्रुप टैरिफ 18% है — लिखें "tariff 12% karo" या "oil supply 35% stock karo"।',
  },
};

interface QAItem {
  qEn: string;
  qHi: string;
  aEn: string;
  aHi: string;
  tag: string;
}

const QA_ITEMS: QAItem[] = [
  {
    tag: 'Warehouse',
    qEn: 'Why could I sell the same item only a few times now?',
    qHi: 'पहले 20 यूनिट बार-बार बिक जाता था — अब Warehouse क्यों खाली होता है?',
    aEn: 'Every country now has a real physical Warehouse! If you have 20 units in Warehouse and sell 8, only 12 remain. Your Warehouse refills automatically each Next Quarter from (Factory Production − Domestic Use), or when you import goods or unlock Reserve Vault.',
    aHi: 'अब हर देश का असली Warehouse (गोदाम) है। अगर गोदाम में 20 यूनिट हैं और आपने 8 बेच दिए, तो सिर्फ 12 बचेंगे। अगली तिमाही (Next Quarter) में फैक्ट्री के सरप्लस से गोदाम फिर भरता है, या आप Reserve Vault से Unlock कर सकते हैं।',
  },
  {
    tag: 'Hold %',
    qEn: 'What does the Reserve Lock (Hold %) system actually do?',
    qHi: 'Hold / Reserve Lock वाला सिस्टम क्या है और कैसे काम करता है?',
    aEn: 'Each quarter, your surplus = Produced − Domestic Use. With 0% Hold, 100% goes to your sellable Warehouse. With 50% Hold, half goes to Warehouse and half locks into the Strategic Reserve Vault off-market, reducing global supply so prices rise! You can Unlock Reserve back to Warehouse or Sell Reserve anytime.',
    aHi: 'हर तिमाही बचा हुआ सरप्लस (उत्पादन − खपत) बँटता है। 0% Hold में सब कुछ Warehouse में जाता है। 50% Hold में आधा गोदाम में और आधा Reserve Vault में लॉक हो जाता है जिससे बाज़ार में कमी आती है और कीमत बढ़ती है!',
  },
  {
    tag: 'Tariff',
    qEn: 'What is a Tariff and how much money goes into it?',
    qHi: 'टैरिफ (Tariff) क्या होता है और डील में कितना पैसा कटता है?',
    aEn: 'A tariff is a customs duty charged on imports (default 18% everywhere). Example: On a $100B deal at 18% tariff → Goods Value = $100B + Tariff Duty = $18B → Total = $118B! Lowering tariff to 10% cuts the duty to $10B, saving $8B. Every trade request now shows a live Tariff Receipt.',
    aHi: 'टैरिफ दूसरे देश से आने वाले सामान पर कस्टम्स टैक्स है (शुरुआती 18%)। उदाहरण: $100B की डील पर 18% टैरिफ = $18B टैक्स (कुल $118B)। अगर टैरिफ 10% हो तो सिर्फ $10B लगेगा ($8B की बचत)। हर ट्रेड ऑफर में अब इसका पूरा बिल दिखता है।',
  },
  {
    tag: 'Diplomacy',
    qEn: 'Why did a foreign leader REJECT my chat offer or demand more?',
    qHi: 'नेता मेरी चैट में डील से मना क्यों कर रहे हैं या ज़्यादा पैसे क्यों मांग रहे हैं?',
    aEn: 'Leaders act like real heads of state, not yes-man chatbots! They refuse one-sided deals (like 0% tariff cuts, premature defense pacts below +40 bond, or free aid). Persuade them by offering something in return — investment, gradual tariff cuts (e.g. 18% → 12%), or UN support.',
    aHi: 'अब नेता असली PM/राष्ट्रपति की तरह अपने देश का फायदा देखते हैं — हाँ में हाँ नहीं मिलाते! अगर डील उनके खिलाफ हो (जैसे 0% टैरिफ या कम Bond पर डिफेंस पैक्ट), तो वे मना कर देते हैं। उन्हें मनाने के लिए बदले में निवेश, ट्रेड या समर्थन का ऑफर दें।',
  },
  {
    tag: 'Population',
    qEn: 'How does population growth affect demand and my Warehouse?',
    qHi: 'जनसंख्या बढ़ने से सामान की मांग (Demand) पर क्या असर पड़ता है?',
    aEn: 'Every quarter your population grows realistically. More citizens consume more Grain, Oil & Gas, Pharma, and Textiles each turn — shrinking your surplus over time unless you build new factories (+4).',
    aHi: 'हर तिमाही आपके देश की जनसंख्या बढ़ती है। ज़्यादा लोगों के लिए अनाज, तेल, दवाइयों और कपड़ों की घरेलू खपत बढ़ती जाती है, इसलिए समय रहते नई फैक्ट्री (+4) लगाएं।',
  },
  {
    tag: 'Groups',
    qEn: 'How do I create a new Group and make leaders agree?',
    qHi: 'नया ग्रुप कैसे बनाएं और ग्रुप चैट में डील कैसे पास करें?',
    aEn: 'Open Groups → tap "New Group" → type a name (min 2 chars), pick Purpose, select at least 1 country (or tap + Major Powers / + Allies), then click "Create Group". Inside group chat, exporters and importers have conflicting interests — aim for compromises!',
    aHi: 'Groups टैब → "New Group" दबाएं → नाम लिखें → देश चुनें (या + Major Powers / + Allies) → "Create Group" दबाएं। ग्रुप चैट में एक्सपोर्टर और इम्पोर्टर देश बहस कर सकते हैं, इसलिए बीच का रास्ता निकालें।',
  },
  {
    tag: 'Factories',
    qEn: 'What is the difference between Produced/Q, Domestic Use, and Warehouse?',
    qHi: 'Produced/Q, Domestic Use और Warehouse में क्या अंतर है?',
    aEn: 'Produced/Q is what your factories make per quarter. Domestic Use/Q is what your own citizens consume per quarter. Net Flow/Q = Produced − Use. Positive Net Flow refills your Warehouse (or Reserve Vault if Hold % is on).',
    aHi: 'Produced/Q = फैक्ट्री कितना बनाती है। Domestic Use/Q = आपके नागरिक कितना इस्तेमाल करते हैं। बचा हुआ सामान (Net Flow) आपके Warehouse और Hold % के हिसाब से Reserve Vault में जुड़ता है।',
  },
  {
    tag: 'Price Deals',
    qEn: 'How do I raise or lower a commodity’s global price?',
    qHi: 'किसी चीज़ का ग्लोबल रेट अपनी मर्ज़ी से कैसे बढ़ाएं या घटाएं?',
    aEn: 'Two ways: (1) Raise Reserve Lock (Hold %) to 50–75% so supply gets withheld off-market, pushing prices up. (2) Sign a Bilateral Price Deal in Economy or a Group Price Deal in Groups to steer market price toward your target.',
    aHi: 'दो तरीके हैं: (1) Reserve Lock (Hold %) बढ़ाकर सप्लाई रोकें जिससे कमी होने पर रेट बढ़े। (2) Economy में Bilateral Price Deal या Group चैट में मिलकर Price Accord साइन करें।',
  },
  {
    tag: 'Sales Ledger',
    qEn: 'Where can I check every sale, buyer, tariff duty, and profit?',
    qHi: 'किस देश ने क्या बेचा, कितने का और कितना टैरिफ लगा — यह कहाँ दिखेगा?',
    aEn: 'Scroll down in the Economy tab to the Complete Sales Ledger. Filter by My Sales, My Purchases, Commodities, Arms, or any Country to inspect Qty, Rate, Tariff %, Duty ($B), and Total ($B).',
    aHi: 'Economy टैब में नीचे "Complete Country Sales Ledger" देखें। वहाँ हर सौदे की मात्रा, रेट, टैरिफ %, कस्टम्स शुल्क ($B) और कुल रकम दिखती है।',
  },
  {
    tag: 'GDP Growth',
    qEn: 'How do I grow my GDP faster?',
    qHi: 'GDP Growth तेज़ी से कैसे बढ़ाएं?',
    aEn: 'Tap the GDP Growth % number in the top bar anytime! Lower taxes (16–20%), raise R&D above 3%, negotiate lower tariffs (8–12%), build factories for high-margin exports, avoid destructive wars, and capture/trade effectively.',
    aHi: 'ऊपर GDP Growth पर टैप करके लाइव टिप्स देखें! टैक्स 16–20% रखें, R&D 3%+ करें, दोस्तों से टैरिफ कम करें, ज़्यादा कीमत वाली फैक्ट्रियां लगाएं और लंबे युद्ध से बचें।',
  },
  {
    tag: 'War & Colonies',
    qEn: 'What happens to armies & GDP during war, and how do Colonies work?',
    qHi: 'युद्ध में सेना व अर्थव्यवस्था का क्या होता है और कॉलोनी कैसे बनती है?',
    aEn: 'Every quarter of war destroys real troops, tanks, jets, navy, and GDP on BOTH sides. Push War Score to +75 to win and choose: Capture as Colony (pays quarterly tribute + 2% tariff), Demand Reparations, or Install a Friendly Regime.',
    aHi: 'युद्ध में हर तिमाही दोनों देशों के सैनिक, टैंक, जेट, जहाज और GDP घटते हैं। War Score +75 तक जीतकर दुश्मन देश को अपनी कॉलोनी बनाएं या हर्जाना वसूलें।',
  },
  {
    tag: 'Weapons R&D',
    qEn: 'Why are fighter jets, missiles, or nukes locked at start?',
    qHi: 'शुरुआत में कुछ बड़े हथियार (जेट, मिसाइल, परमाणु) लॉक क्यों हैं?',
    aEn: 'Every country starts with its realistic real-world tech level. Earn Research Points (RP) every quarter from your R&D budget and unlock advanced weapons in Defense → R&D Lab — or import them from an ally who already unlocked them.',
    aHi: 'हर देश शुरुआत में असली दुनिया की तकनीक से चलता है। Defense → R&D Lab में RP और पैसे से बड़े हथियार अनलॉक करें, या किसी दोस्त देश से खरीदें।',
  },
  {
    tag: 'UN Veto',
    qEn: 'How do UN voting and Veto power work?',
    qHi: 'UN में वोटिंग और वीटो पावर कैसे काम करती है?',
    aEn: 'All 34 countries vote on ceasefires, tariff cuts, sanctions, and UNSC Reform. P5 members can veto resolutions. Spend $10B to Lobby Votes before closing the assembly to swing close votes in your favor.',
    aHi: 'सभी 34 देश प्रस्तावों पर वोट करते हैं। P5 देश वीटो कर सकते हैं। करीबी वोट जीतने के लिए Lobby Votes ($10B) का इस्तेमाल करें।',
  },
  {
    tag: 'Elections',
    qEn: 'How do I win elections every 4 years (16 quarters)?',
    qHi: 'हर 4 साल (16 तिमाही) में चुनाव कैसे जीतें?',
    aEn: 'Keep Happiness, GDP Growth, and Approval above 50%, and use your 3 annual Campaign Initiatives in the Election tab before the countdown reaches 0Q.',
    aHi: 'खुशहाली, GDP ग्रोथ और Approval को 50% से ऊपर रखें और Election टैब में हर साल मिलने वाले 3 कैंपेन एक्शन ज़रूर चलाएं।',
  },
];

interface InfoButtonProps {
  topic: InfoTopicKey;
  language: 'en' | 'hi';
  className?: string;
}

export const InfoButton: React.FC<InfoButtonProps> = ({ topic, language, className = '' }) => {
  const [open, setOpen] = useState(false);
  const info = INFO_TOPICS[topic];
  const isHi = language === 'hi';

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        title={isHi ? `${info.titleHi} की जानकारी` : `About ${info.titleEn}`}
        aria-label={`Info: ${info.titleEn}`}
        className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-[#91A0B8] hover:text-[#FBBF24] hover:bg-[#1E2C42] transition-colors cursor-pointer align-middle shrink-0 ${className}`}
      >
        <Info className="w-3.5 h-3.5" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[75] bg-[#050911]/82 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[#121B2B] border border-[#2D3F5C] rounded-lg p-5 shadow-2xl text-left space-y-3 animate-panel-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-medium text-[#D99B26]">
                  {isHi ? 'जानकारी · Info' : 'Game Guide · Info'}
                </div>
                <h3 className="font-display text-lg font-semibold text-[#F8FAFC] mt-0.5">
                  {isHi ? info.titleHi : info.titleEn}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 text-[#91A0B8] hover:text-[#F8FAFC] hover:bg-[#1E2C42] rounded cursor-pointer"
                aria-label="Close info"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs leading-relaxed">
              <div className="p-3 bg-[#0E1625] border border-[#1E2C42] rounded-md">
                <div className="text-[11px] font-semibold text-[#60A5FA] mb-0.5">
                  {isHi ? 'यह क्या है?' : 'What is it?'}
                </div>
                <div className="text-[#E8EDF4]">{isHi ? info.whatHi : info.whatEn}</div>
              </div>

              <div className="p-3 bg-[#0E1625] border border-[#1E2C42] rounded-md">
                <div className="text-[11px] font-semibold text-[#FBBF24] mb-0.5">
                  {isHi ? 'यह कैसे काम करता है?' : 'How does it work?'}
                </div>
                <div className="text-[#CBD5E1]">{isHi ? info.howHi : info.howEn}</div>
              </div>

              <div className="p-3 bg-[#102820]/60 border border-[#16A34A]/40 rounded-md">
                <div className="text-[11px] font-semibold text-[#34D399] mb-0.5">
                  {isHi ? 'जीत की सलाह (Tip)' : 'Pro Tip'}
                </div>
                <div className="text-[#D1FAE5]">{isHi ? info.tipHi : info.tipEn}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="w-full py-2.5 mt-1 bg-[#E07A2B] hover:bg-[#EB883B] text-[#0B1220] font-semibold text-xs rounded-md cursor-pointer"
            >
              {isHi ? 'समझ गया (Got it)' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

interface GameGuideModalProps {
  open: boolean;
  language: 'en' | 'hi';
  initialTab?: 'guide' | 'qa';
  onClose: () => void;
}

export const GameGuideModal: React.FC<GameGuideModalProps> = ({
  open,
  language,
  initialTab = 'qa',
  onClose,
}) => {
  const [tab, setTab] = useState<'guide' | 'qa'>(initialTab);
  const [query, setQuery] = useState('');
  const [expandedIdx, setExpandedIdx] = useState<number | null>(0);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setQuery('');
    }
  }, [open, initialTab]);

  const isHi = language === 'hi';

  const filteredQA = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return QA_ITEMS;
    return QA_ITEMS.filter(
      (item) =>
        item.qEn.toLowerCase().includes(q) ||
        item.qHi.toLowerCase().includes(q) ||
        item.aEn.toLowerCase().includes(q) ||
        item.aHi.toLowerCase().includes(q) ||
        item.tag.toLowerCase().includes(q)
    );
  }, [query]);

  if (!open) return null;

  const sections = isHi
    ? [
        { title: '1. असली गोदाम और Hold सिस्टम (Warehouse)', body: 'अब हर बिक्री आपके असली Warehouse से कटती है। Reserve Lock (Hold %) अगली तिमाही के नए सरप्लस का हिस्सा लॉक करता है ताकि बाज़ार में कमी हो और कीमत बढ़े। जरूरत पड़ने पर Unlock या Sell Reserve दबाएं।' },
        { title: '2. टैरिफ क्या है? (18% Default Tariff)', body: 'शुरुआती टैरिफ 18% है। $100B के इम्पोर्ट पर 18% से $18B कस्टम्स शुल्क लगता है (कुल $118B)। हर ट्रेड ऑफर और चैट डील में अब इसका लाइव बिल दिखता है।' },
        { title: '3. असली कूटनीति और ग्रुप चैट (Tough Leaders)', body: 'नेता हाँ में हाँ नहीं मिलाते — अपने देश के फायदे के हिसाब से डील से मना या काउंटर-ऑफर करते हैं। ग्रुप चैट में एक्सपोर्टर और इम्पोर्टर देश आपस में बहस करते हैं।' },
        { title: '4. जनसंख्या, मांग और फैक्ट्री (Population & Demand)', body: 'हर तिमाही जनसंख्या बढ़ने से अनाज, तेल, दवाइयों व कपड़ों की खपत बढ़ती है। समय रहते नई फैक्ट्री (+4) लगाएं ताकि कमी न आए।' },
        { title: '5. युद्ध, कॉलोनी और रिसर्च (War & R&D)', body: 'R&D से बड़े हथियार अनलॉक करें। युद्ध में दोनों पक्षों का नुकसान होता है — War Score +75 पर दुश्मन को कॉलोनी बनाएं या हर्जाना वसूलें।' },
      ]
    : [
        { title: '1. Real Warehouse & Hold System', body: 'Every sale deducts real units from your Warehouse (no more infinite selling!). Reserve Lock (Hold %) diverts a % of new quarterly surplus off-market to raise global prices. Unlock or Sell Reserve anytime.' },
        { title: '2. Tariffs Made Clear (18% Default)', body: 'Tariff is a customs import tax starting at 18%. Example: $100B @ 18% = $18B duty ($118B total). Every incoming trade request, manual offer, and summit deal shows a live Tariff Receipt.' },
        { title: '3. Tough Self-Interested Diplomacy & Groups', body: 'Leaders refuse bad or one-sided offers and demand reciprocal concessions. Inside custom Groups, exporters and importers genuinely disagree — broker compromises!' },
        { title: '4. Population Growth Drives Demand', body: 'Population grows every quarter, steadily raising domestic demand for Grain, Oil & Gas, Pharma, and Textiles. Build +4 factories ahead of shortages.' },
        { title: '5. Weapons R&D, Wars & Colonies', body: 'Unlock modern weapons in Defense R&D Lab. Active wars drain armies and GDP on both sides; hit +75 War Score to capture colonies or demand reparations.' },
      ];

  return (
    <div
      className="fixed inset-0 z-[75] bg-[#050911]/86 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] bg-[#121B2B] border border-[#2D3F5C] rounded-lg flex flex-col shadow-2xl overflow-hidden animate-panel-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#23324A] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            {tab === 'qa' ? (
              <HelpCircle className="w-4 h-4 text-[#60A5FA] shrink-0" />
            ) : (
              <BookOpen className="w-4 h-4 text-[#D99B26] shrink-0" />
            )}
            <h2 className="font-display text-lg font-semibold text-[#F8FAFC] truncate">
              {tab === 'qa'
                ? isHi ? 'गेम Q&A — सभी सवाल-जवाब' : 'Game Q&A — Ask Anything'
                : isHi ? 'गेम गाइड — कैसे खेलें' : 'Quick Guide — Global Mandate'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#91A0B8] hover:text-[#F8FAFC] hover:bg-[#1E2C42] rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2.5 bg-[#0B1220] border-b border-[#23324A] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-0.5 bg-[#121B2B] border border-[#23324A] rounded-md text-xs">
            <button
              type="button"
              onClick={() => setTab('qa')}
              className={`px-3 py-1.5 rounded font-medium cursor-pointer ${
                tab === 'qa' ? 'bg-[#E07A2B] text-[#0B1220]' : 'text-[#91A0B8] hover:text-white'
              }`}
            >
              {isHi ? 'Q&A सवाल-जवाब' : `Q&A (${QA_ITEMS.length})`}
            </button>
            <button
              type="button"
              onClick={() => setTab('guide')}
              className={`px-3 py-1.5 rounded font-medium cursor-pointer ${
                tab === 'guide' ? 'bg-[#E07A2B] text-[#0B1220]' : 'text-[#91A0B8] hover:text-white'
              }`}
            >
              {isHi ? 'त्वरित गाइड' : 'Quick Guide'}
            </button>
          </div>
          {tab === 'qa' && (
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-[#91A0B8] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isHi ? 'खोजें: tariff, hold, group...' : 'Search: tariff, warehouse, hold...'}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#121B2B] border border-[#23324A] rounded text-[#F8FAFC] placeholder-[#6B7C96] focus:outline-none focus:border-[#E07A2B]"
              />
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-2.5 text-xs leading-relaxed">
          {tab === 'guide' ? (
            <>
              <p className="text-[#CBD5E1] mb-1">
                {isHi
                  ? 'हर नंबर और सेक्शन के पास छोटा (i) बटन है — उस पर टैप करके तुरंत आसान जानकारी पढ़ें।'
                  : 'Tap the small (i) icon next to any stat or section to read instant bilingual explanations.'}
              </p>
              {sections.map((s) => (
                <div key={s.title} className="p-3.5 bg-[#0E1625] border border-[#23324A] rounded-md">
                  <div className="text-sm font-semibold text-[#FBBF24] mb-1">{s.title}</div>
                  <div className="text-[#E8EDF4]">{s.body}</div>
                </div>
              ))}
            </>
          ) : (
            <>
              {filteredQA.map((item, idx) => {
                const openItem = expandedIdx === idx || query.trim().length > 0;
                return (
                  <div key={item.qEn} className="bg-[#0E1625] border border-[#23324A] rounded-md overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setExpandedIdx(openItem && query.trim().length === 0 ? null : idx)}
                      className="w-full text-left px-3.5 py-3 flex items-start justify-between gap-3 hover:bg-[#152238] transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono-num text-[#D99B26] uppercase tracking-wider">
                          {item.tag}
                        </span>
                        <div className="text-[13px] font-semibold text-[#F8FAFC] mt-0.5">
                          {isHi ? item.qHi : item.qEn}
                        </div>
                      </div>
                      <span className="text-[#91A0B8] font-mono-num text-base leading-none shrink-0">
                        {openItem ? '−' : '+'}
                      </span>
                    </button>
                    {openItem && (
                      <div className="px-3.5 pb-3.5 pt-1 text-[#CBD5E1] border-t border-[#1C2A40] leading-relaxed">
                        {isHi ? item.aHi : item.aEn}
                      </div>
                    )}
                  </div>
                );
              })}
              {filteredQA.length === 0 && (
                <div className="py-8 text-center text-[#91A0B8]">
                  No Q&amp;A matched "{query}". Try searching "tariff", "hold", "warehouse", "group", or "war".
                </div>
              )}
            </>
          )}
        </div>

        <div className="px-5 py-3 border-t border-[#23324A]">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 bg-[#E07A2B] hover:bg-[#EB883B] text-[#0B1220] text-sm font-semibold rounded-md cursor-pointer"
          >
            {isHi ? 'खेलना जारी रखें' : 'Back to Game'}
          </button>
        </div>
      </div>
    </div>
  );
};
