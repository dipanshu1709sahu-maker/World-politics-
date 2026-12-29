import React, { useState } from 'react';
import { BookOpen, Info, X } from 'lucide-react';

export type InfoTopicKey =
  | 'gdp'
  | 'treasury'
  | 'happiness'
  | 'softPower'
  | 'approval'
  | 'military'
  | 'factories'
  | 'supplyDemand'
  | 'tradeRequests'
  | 'taxTariff'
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
    howEn: 'Earned from taxes, export deals, arms sales, reparations, and colony tribute. Below -$150B causes default.',
    howHi: 'टैक्स, एक्सपोर्ट, हथियार बेचने और कॉलोनी टैक्स से पैसा आता है। -$150B से नीचे जाने पर देश दिवालिया हो जाता है।',
    tipEn: 'Accept buyer trade requests and export surplus weapons to keep treasury positive.',
    tipHi: 'खजाना भरने के लिए आए हुए Trade Requests स्वीकार करें और अतिरिक्त सामान बेचें।',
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
    howEn: 'Grows with R&D budget, foreign aid, trade/peace pacts, and releasing colonies. Falls if you start wars or capture colonies.',
    howHi: 'R&D, विदेशी मदद (Aid), शांति समझौते से बढ़ती है। युद्ध छेड़ने या कॉलोनी बनाने पर घटती है।',
    tipEn: 'High Soft Power makes UN votes and bilateral trade deals much easier to win.',
    tipHi: 'ज़्यादा सॉफ्ट पावर से UN में वोट और दूसरे देशों से डील आसानी से मिलती है।',
  },
  approval: {
    titleEn: 'Public Approval',
    titleHi: 'जनता का समर्थन (Approval)',
    whatEn: 'Percentage of voters who support your government heading into the next election.',
    whatHi: 'कितने प्रतिशत लोग अभी आपकी सरकार का समर्थन कर रहे हैं।',
    howEn: 'Strongly tracks Happiness, GDP growth, winning wars, and campaign initiatives.',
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
    titleEn: 'National Factories & Capacity',
    titleHi: 'फैक्ट्री और उत्पादन क्षमता',
    whatEn: 'Your domestic production units for each of the 8 global commodities.',
    whatHi: '8 मुख्य उत्पादों के लिए आपके देश में लगी फैक्ट्रियों की उत्पादन क्षमता।',
    howEn: 'Building (+4 units) costs treasury, creates jobs (Happiness +), and gives surplus goods you can sell via Trade Requests.',
    howHi: 'नई फैक्ट्री (+4) बनाने से रोज़गार बढ़ता है और अतिरिक्त सामान (Surplus) एक्सपोर्ट करने के लिए मिलता है।',
    tipEn: 'Build goods marked "Shortage" — they sell at much higher prices than "Oversupply" goods.',
    tipHi: 'जिन चीज़ों पर "Shortage" लिखा है उनकी फैक्ट्री लगाएं ताकि ज़्यादा कीमत मिले।',
  },
  supplyDemand: {
    titleEn: 'Supply, Demand & Falling Rates',
    titleHi: 'सप्लाई-डिमांड और कीमत का गिरना',
    whatEn: 'Live global balance comparing total world production (Supply) vs total consumption (Demand).',
    whatHi: 'पूरी दुनिया में किसी चीज़ की कुल पैदावार (Supply) बनाम खपत (Demand)।',
    howEn: 'When production exceeds demand (Oversupply), the price drops sharply. When Demand exceeds Supply (Shortage), prices spike.',
    howHi: 'अगर कोई चीज़ ज़रूरत से ज़्यादा बन गई (Oversupply), तो उसका रेट तेज़ी से गिर जाता है। कमी (Shortage) होने पर रेट बढ़ता है।',
    tipEn: 'If a product hits Oversupply, scale down (-4) its factory to reclaim cash and protect market price.',
    tipHi: 'ओवरसप्लाई वाली फैक्ट्री को घटाकर (-4) पैसा बचाएं और कीमत गिरने से रोकें।',
  },
  tradeRequests: {
    titleEn: 'Manual Trade Requests Desk',
    titleHi: 'मैनुअल व्यापार अनुरोध (Trade Requests)',
    whatEn: 'Trade does not dump automatically anymore. Nations send explicit buy/sell requests here.',
    whatHi: 'अब व्यापार अपने-आप नहीं होता। देश यहाँ खरीदने या बेचने का अनुरोध भेजते हैं।',
    howEn: 'Accept incoming requests only when you have surplus stock (to sell) or cash (to buy). You can also send your own Buy/Sell offers.',
    howHi: 'आपके पास अतिरिक्त सामान हो तभी बेचने का अनुरोध स्वीकार करें। आप खुद भी किसी देश को ऑफर भेज सकते हैं।',
    tipEn: 'Check Partner Surplus before sending a Buy request — countries only sell what they actually produce extra.',
    tipHi: 'खरीदने से पहले देखें कि सामने वाले देश के पास Surplus स्टॉक है या नहीं।',
  },
  taxTariff: {
    titleEn: 'Tax Rate & Import Tariff',
    titleHi: 'टैक्स दर और इम्पोर्ट टैरिफ',
    whatEn: 'Tax sets how much domestic income goes to treasury; Tariff charges fees on imported goods.',
    whatHi: 'टैक्स सरकारी कमाई तय करता है, और टैरिफ विदेशी सामान पर लगने वाला शुल्क है।',
    howEn: 'High taxes earn cash faster but slow GDP growth. High tariffs protect local factories but upset trade partners.',
    howHi: 'ज़्यादा टैक्स से खजाना भरता है पर GDP धीमी होती है। ज़्यादा टैरिफ से दूसरे देश नाराज़ हो सकते हैं।',
    tipEn: 'Sweet spot for growth: Tax around 16–20% and moderate tariffs (8–15%) with allies.',
    tipHi: 'तेज़ विकास के लिए टैक्स 16–20% और दोस्तों के साथ टैरिफ कम (8–15%) रखें।',
  },
  rdBudget: {
    titleEn: 'R&D & Innovation Budget',
    titleHi: 'R&D और रिसर्च बजट',
    whatEn: 'Share of GDP invested in science, tech exports, and defense laboratories.',
    whatHi: 'विज्ञान, टेक्नोलॉजी और नए हथियारों की रिसर्च में खर्च होने वाला GDP हिस्सा।',
    howEn: 'Every quarter, higher R&D gives faster GDP growth, more Soft Power, and more Defense Research Points (RP).',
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
    whatEn: 'Not every country starts with all modern weapons. Unlock advanced tiers using Research Points (RP) and treasury.',
    whatHi: 'हर देश के पास शुरुआत से सभी बड़े हथियार नहीं होते। यहाँ RP और पैसे से उन्हें अनलॉक करें।',
    howEn: 'You earn RP every quarter based on your R&D budget. Locked weapons cannot be built domestically until researched.',
    howHi: 'हर तिमाही R&D बजट से RP मिलते हैं। अनलॉक किए बिना आप देश में बड़ा हथियार नहीं बना सकते।',
    tipEn: 'While researching a weapon, you can still import it from an allied country that already unlocked it.',
    tipHi: 'रिसर्च पूरी होने तक आप उसे किसी दोस्त देश से खरीद (Import) सकते हैं।',
  },
  warAttrition: {
    titleEn: 'Active Wars & Real Attrition',
    titleHi: 'युद्ध और असली नुकसान (Attrition)',
    whatEn: 'Wars drain BOTH sides every quarter — troops, tanks, jets, navy, missiles, drones, GDP, and treasury.',
    whatHi: 'युद्ध होने पर हर तिमाही दोनों देशों की सेना, टैंक, जेट, नौसेना, मिसाइल और अर्थव्यवस्था कमजोर होती है।',
    howEn: 'War Score moves from -100 to +100. Stronger armies and tactical strikes inflict heavier losses on the enemy.',
    howHi: 'मज़बूत सेना और एयर स्ट्राइक/मिसाइल हमले से War Score +75 तक ले जाकर जीत हासिल करें।',
    tipEn: 'Hit +75 War Score to force victory and choose between Colony Capture, Reparations, or Friendly Regime.',
    tipHi: 'War Score +75 पहुँचते ही आप जीते हुए देश को अपनी कॉलोनी बना सकते हैं या हर्जाना वसूल सकते हैं।',
  },
  proxyWar: {
    titleEn: 'Covert Proxy Conflict Ops',
    titleHi: 'प्रॉक्सी युद्ध (दूसरे देशों को लड़ाना)',
    whatEn: 'Secretly fund and arm one rival nation against another without sending your own troops.',
    whatHi: 'अपनी सेना भेजे बिना गुप्त रूप से पैसे व हथियार देकर दो देशों में टकराव कराना।',
    howEn: 'Costs $18B and a bit of Soft Power, but weakens rivals and creates demand for arms exports.',
    howHi: 'इससे दुश्मन देश कमजोर होते हैं और आपके हथियार बेचने (Arms Export) के मौके खुलते हैं।',
    tipEn: 'Use Covert Arms Shipments in the Arms Market to quietly tip ongoing wars in your favor.',
    tipHi: 'चल रहे युद्ध में गुप्त हथियार सप्लाई करके अपनी पसंद के देश को जिताएं।',
  },
  armsMarket: {
    titleEn: 'Arms Imports & Exports',
    titleHi: 'हथियार खरीदना और बेचना',
    whatEn: 'Buy weapons you have not unlocked yet, or sell surplus stockpile to earn big treasury cash.',
    whatHi: 'बिना रिसर्च किए भी दूसरे देशों से हथियार खरीदें या अपने अतिरिक्त हथियार बेचकर पैसा कमाएं।',
    howEn: 'You can only import a weapon from a nation that has researched it and has Bond above -35 with you.',
    howHi: 'हथियार सिर्फ उसी देश से खरीदा जा सकता है जिसके पास उसकी तकनीक हो और रिश्ते ठीक हों।',
    tipEn: 'Selling weapons to warring nations brings quick profit (+25% markup) and diplomatic leverage.',
    tipHi: 'दूसरे देशों को हथियार बेचकर खजाना तेज़ी से भरें और कूटनीतिक बढ़त पाएं।',
  },
  colonies: {
    titleEn: 'Captured Colonies & Tribute',
    titleHi: 'कॉलोनी (जीता हुआ देश) और राजस्व',
    whatEn: 'Defeated nations captured after reaching +75 War Score become your colonies.',
    whatHi: 'युद्ध जीतने के बाद कब्ज़ा किए गए देश आपकी कॉलोनी बन जाते हैं।',
    howEn: 'Each colony pays quarterly GDP tribute, keeps tariffs ultra-low (2%), and adds +85 score — though it lowers Soft Power.',
    howHi: 'हर कॉलोनी हर तिमाही आपको टैक्स (Tribute) देती है और सस्ते व्यापार की छूट मिलती है।',
    tipEn: 'You can Release a Colony anytime to instantly gain +10 Soft Power and improve world relations.',
    tipHi: 'चाहें तो कॉलोनी को आज़ाद करके +10 सॉफ्ट पावर और दुनिया का भरोसा जीतें।',
  },
  bond: {
    titleEn: 'Bilateral Bond (-100 to +100)',
    titleHi: 'द्विपक्षीय संबंध (Bond)',
    whatEn: 'Measures trust and friendship between your nation and another country.',
    whatHi: 'आपके और दूसरे देश के बीच दोस्ती और भरोसे का स्कोर।',
    howEn: 'Improved by State Visits, live leader talks, trade deals, aid, and low tariffs. Damaged by sanctions, high tariffs, or war.',
    howHi: 'नेताओं की मुलाक़ात (State Visit), व्यापार, मदद और कम टैरिफ से बढ़ता है। प्रतिबंध/युद्ध से घटता है।',
    tipEn: 'Bond +50 unlocks Mutual Defense Pacts; friendly nations also accept more Trade Requests.',
    tipHi: 'Bond +50 होने पर डिफेंस पैक्ट (रक्षा समझौता) साइन किया जा सकता है।',
  },
  unVeto: {
    titleEn: 'United Nations & Veto Power',
    titleHi: 'संयुक्त राष्ट्र (UN) और वीटो पावर',
    whatEn: 'Global assembly where all 34 nations vote on ceasefires, tariff cuts, sanctions, or Security Council reform.',
    whatHi: 'वैश्विक मंच जहाँ सभी 34 देश शांति, टैरिफ कटौती, प्रतिबंध और सुधार पर वोट डालते हैं।',
    howEn: 'P5 permanent members hold veto power. Non-P5 nations can pass UNSC Reform resolutions to gain a permanent seat.',
    howHi: 'P5 देशों के पास वीटो पावर होती है। बाकी देश लॉबिंग करके परमानेंट सीट के लिए सुधार प्रस्ताव ला सकते हैं।',
    tipEn: 'Lobby votes ($10B) right before closing the vote if a resolution is close.',
    tipHi: 'वोट बंद करने से पहले Lobby Votes ($10B) दबाकर समर्थन जुटाएं।',
  },
  elections: {
    titleEn: 'Elections & Term Mandate',
    titleHi: 'आम चुनाव और कार्यकाल',
    whatEn: 'Every 16 quarters (4 years), citizens vote for your ruling party or the opposition.',
    whatHi: 'हर 16 तिमाहियों (4 साल) में जनता आपकी सरकार के काम पर वोट डालती है।',
    howEn: 'Your projected vote share follows Public Approval, Happiness, GDP growth, and war outcomes.',
    howHi: 'आपका वोट प्रतिशत जनता की खुशहाली, GDP ग्रोथ और युद्ध प्रदर्शन पर निर्भर करता है।',
    tipEn: 'You get 3 Campaign Initiatives every year — don’t let them go unused before an election.',
    tipHi: 'हर साल मिलने वाले 3 कैंपेन एक्शन ज़रूर इस्तेमाल करें।',
  },
  stockpile: {
    titleEn: 'Supply Stockpiling & Price Deals',
    titleHi: 'सप्लाई रोकना (Stockpile) और प्राइस डील',
    whatEn: 'Prices do not change from production alone. Major nations can hold back supply into strategic reserves or sign cartel price deals.',
    whatHi: 'कीमत सिर्फ उत्पादन से नहीं बदलती। बड़े देश सप्लाई रोककर स्टॉक कर सकते हैं या दो देश मिलकर रेट फिक्स कर सकते हैं।',
    howEn: 'Withholding surplus tightens effective market supply and pushes global prices UP. Releasing stockpiles earns instant cash and eases prices.',
    howHi: 'ज़्यादा % सप्लाई रोकने पर बाज़ार में कमी आती है और रेट बढ़ता है। स्टॉक बेचने पर नकद कमाई होती है।',
    tipEn: 'Combine stockpiling with a bilateral or Group Cartel Price Deal to steer market rates strongly.',
    tipHi: 'किसी ग्रुप या दूसरे देश के साथ Price Deal करके रेट अपनी मर्ज़ी से बढ़ाएं या घटाएं।',
  },
  groups: {
    titleEn: 'Custom Groups & Group Chat',
    titleHi: 'कस्टम ग्रुप और ग्रुप चैट',
    whatEn: 'Create your own alliance/cartel, give it any name, pick member countries, and chat with all leaders together.',
    whatHi: 'अपना खुद का ग्रुप बनाएं, मनचाहा नाम दें, देश जोड़ें और सभी नेताओं से एक साथ ग्रुप चैट करें।',
    howEn: 'Negotiate shared group tariffs (default starts at 18%), coordinated supply holds, cartel prices, trade pacts, or defense pacts.',
    howHi: 'ग्रुप चैट में सभी के साथ मिलकर टैरिफ (शुरुआती 18%), कीमत फिक्स करना, सप्लाई रोकना या डिफेंस पैक्ट तय करें।',
    tipEn: 'Type simple Hinglish or English messages like "oil supply 35% stock karo" or "tariff 10% karo".',
    tipHi: 'आसान Hinglish में लिखें: "oil supply 35% stock karo" या "tariff 10% karo"।',
  },
};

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
          className="fixed inset-0 z-[70] bg-[#050911]/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[#121B2B] border border-[#2D3F5C] rounded-lg p-5 shadow-2xl text-left space-y-3"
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
                  {isHi ? 'यह कैसे बदलता है?' : 'How does it change?'}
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
  onClose: () => void;
}

export const GameGuideModal: React.FC<GameGuideModalProps> = ({ open, language, onClose }) => {
  if (!open) return null;
  const isHi = language === 'hi';

  const sections = isHi
    ? [
        { title: '1. अर्थव्यवस्था और ट्रेड (Economy)', body: 'फैक्ट्री लगाएं लेकिन Oversupply से बचें क्योंकि ज़्यादा उत्पादन से रेट गिरता है। अब ट्रेड अपने-आप नहीं होता — Trade Requests स्वीकार करें या खुद ऑफर भेजें। GDP Growth पर टैप करके उसे बढ़ाने के तरीके देखें।' },
        { title: '2. हथियार रिसर्च (Defense R&D Lab)', body: 'हर देश के पास शुरुआत में सभी हथियार नहीं होते। हर तिमाही R&D बजट से रिसर्च पॉइंट (RP) कमाएं और ड्रोन, फाइटर जेट, मिसाइल, नौसेना और परमाणु तकनीक अनलॉक करें।' },
        { title: '3. असली युद्ध और कॉलोनी (War & Colonies)', body: 'युद्ध में दोनों देशों की सेना, टैंक, जेट और GDP कमजोर होती है। War Score +75 तक जीतें — फिर दुश्मन देश को अपनी कॉलोनी बनाएं, हर्जाना लें, या दोस्ताना सरकार बिठाएं।' },
        { title: '4. नेताओं से बातचीत (Summits)', body: 'किसी भी देश पर क्लिक करके State Visit करें और उनके PM/राष्ट्रपति से English या Hinglish में बात करें। आप ट्रेड, टैरिफ, हथियार या शांति समझौता लाइव साइन कर सकते हैं।' },
        { title: '5. संयुक्त राष्ट्र और चुनाव (UN & Vote)', body: 'UN में सीज़फायर, टैरिफ कटौती या परमानेंट सीट के लिए वोट करें। हर 4 साल (16Q) में आम चुनाव जीतें — Happiness और Approval ऊंचा रखें!' },
      ]
    : [
        { title: '1. Economy & Manual Trade', body: 'Build factories, but avoid Oversupply (excess production crashes prices). Trade is manual — accept incoming Trade Requests or send offers when you have surplus stock. Tap GDP Growth anytime for live tips.' },
        { title: '2. Defense R&D Tech Tree', body: 'Not every nation starts with all modern weapons. Earn Research Points (RP) quarterly from your R&D budget to unlock drones, fighter jets, missiles, destroyers, and nuclear deterrence.' },
        { title: '3. War Attrition & Colonies', body: 'Active wars drain troops, tanks, jets, navy, and GDP for BOTH sides. Push War Score to +75 to win and choose: Capture as Colony, Demand Reparations, or Install a Friendly Regime.' },
        { title: '4. State Visits & Leader Chat', body: 'Visit any nation to negotiate live in English or Hinglish for trade pacts, tariff cuts, arms deals, joint factories, or non-aggression treaties. Works online and offline in the APK.' },
        { title: '5. UN Assembly & Elections', body: 'Vote and lobby on UN resolutions (or pursue a permanent UNSC seat). Win general elections every 16 quarters by keeping Happiness, GDP Growth, and Approval strong.' },
      ];

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#050911]/85 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[85vh] bg-[#121B2B] border border-[#2D3F5C] rounded-lg flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#23324A] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#D99B26]" />
            <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
              {isHi ? 'गेम गाइड — कैसे खेलें' : 'How to Play — Global Mandate'}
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

        <div className="flex-1 overflow-y-auto p-5 space-y-3 text-xs leading-relaxed">
          <p className="text-[#CBD5E1]">
            {isHi
              ? 'हर नंबर और सेक्शन के पास छोटा (i) बटन है — उस पर टैप करके तुरंत आसान जानकारी पढ़ें।'
              : 'Look for the small (i) button next to stats and sections to read instant explanations anytime.'}
          </p>
          {sections.map((s) => (
            <div key={s.title} className="p-3.5 bg-[#0E1625] border border-[#23324A] rounded-md">
              <div className="text-sm font-semibold text-[#FBBF24] mb-1">{s.title}</div>
              <div className="text-[#E8EDF4]">{s.body}</div>
            </div>
          ))}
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
