import {
  BilateralRelation,
  CommodityId,
  Country,
  CountryGroup,
  DiplomacyMessage,
  GroupProposedDeal,
  ProposedDeal,
  WeaponType,
} from './types';
import { COMMODITY_MAP, WEAPON_CATALOG } from './worldData';
import { calculateTariffBreakdown, uid } from './simulation';

export type DiplomacyDecision = 'ACCEPTED' | 'COUNTER_OFFER' | 'REJECTED' | 'NEGOTIATING';

export interface OfflineSummitResult {
  reply: string;
  mood: 'WARM' | 'PRAGMATIC' | 'CAUTIOUS' | 'FIRM' | 'HOSTILE';
  decision: DiplomacyDecision;
  relationDelta: number;
  deal?: ProposedDeal;
}

function detectHinglish(text: string): boolean {
  if (/[\u0900-\u097F]/.test(text)) return true;
  return /\b(aap|hum|ham|desh|karo|karna|chahiye|chahie|dosti|shanti|hathiyar|vyapar|saman|paise|madad|samjhota|kar|do|hai|nhi|nahi|kyu|kaise|batao|banao|kharid|bech|sath|badle|dunga|denge|maan|raazi)\b/i.test(
    text
  );
}

function hasConcessionOffer(text: string): boolean {
  return /\b(invest|investment|aid|billion|offer|exchange|in return|mutual|support|un vote|discount|compromise|joint|guarantee|both sides|benefit|concession|badle|nivesh|madad|sahyog|fayda|dono|milkar|promise|deal)\b/i.test(
    text
  );
}

function getSurplus(country: Country, com: CommodityId): number {
  return Math.round((country.economy.factories[com] || 0) - (country.economy.demand[com] || 0));
}

export function runOfflineSummitReply(
  userMessage: string,
  player: Country,
  partner: Country,
  relation: BilateralRelation,
  language: 'en' | 'hi',
  history: DiplomacyMessage[] = []
): OfflineSummitResult {
  const lower = userMessage.toLowerCase();
  const useHi = language === 'hi' || detectHinglish(userMessage);
  const rel = relation.score;
  const concessionNow = hasConcessionOffer(userMessage);
  const priorPlayerTurns = history.filter((m) => m.sender === 'player').length;
  const alreadyPushedBack = history.some(
    (m) => m.sender === 'leader' && (m.decision === 'REJECTED' || m.decision === 'COUNTER_OFFER')
  );
  const persuaded = concessionNow || (alreadyPushedBack && priorPlayerTurns >= 2);
  const defaultMood: OfflineSummitResult['mood'] =
    rel >= 45 ? 'WARM' : rel >= 10 ? 'PRAGMATIC' : rel >= -25 ? 'CAUTIOUS' : rel >= -55 ? 'FIRM' : 'HOSTILE';

  if (/(non[- ]?aggression|peace|ceasefire|no[- ]?war|shanti|samjhota|yudh\s*na|war\s*stop)/i.test(lower)) {
    if (rel < -40 && !concessionNow) {
      return {
        mood: 'HOSTILE',
        decision: 'REJECTED',
        relationDelta: -1,
        reply: useHi
          ? `${player.leaderName} ji, sirf shabdon se bharosa nahi banta — abhi hamara bond ${rel} hai. Hum bina thos guarantee ya trade/aid concession ke peace pact sign nahi karenge.`
          : `Words alone cannot erase a bond of ${rel}, ${player.leaderName}. ${partner.name} rejects a premature peace pact unless you offer concrete guarantees, lower tariffs, or economic cooperation first.`,
      };
    }
    if (rel < 5 && !persuaded) {
      return {
        mood: 'CAUTIOUS',
        decision: 'COUNTER_OFFER',
        relationDelta: 2,
        reply: useHi
          ? `Shanti accha vichar hai, par ${partner.name} ki parliament kuch thos fayda chahti hai. Agar aap UN mein hamara samarthan karein ya trade/aid ka bharosa dein, tabhi hum sign karenge. Ek aur baar apna offer rakhein.`
          : `Peace sounds noble, yet my cabinet requires real assurance before signing. Offer reciprocal trade access, UN backing, or a goodwill investment and I will put the Non-Aggression Accord on the table.`,
      };
    }
    return {
      mood: 'WARM',
      decision: 'ACCEPTED',
      relationDelta: 6,
      reply: useHi
        ? `Aapki gambhirta dekhkar ${partner.name} ab santusht hai. Hum Non-Aggression & Peace Accord par dastakhat karne ke liye taiyaar hain.`
        : `Your terms address our core security concerns. ${partner.name} agrees to sign the Non-Aggression & Peace Accord below.`,
      deal: {
        id: uid('deal'),
        partnerId: partner.id,
        type: 'NON_AGGRESSION',
        title: `${player.name}–${partner.name} Non-Aggression & Peace Accord`,
        summary: `Both nations pledge mutual peace, diplomatic dialogue, and restraint from military conflict.`,
        costOrValueB: 0,
        relationDelta: 16,
        softPowerDelta: 2.5,
        happinessDelta: 1.5,
      },
    };
  }

  if (/(defense\s*pact|defence\s*pact|ally|alliance|raksha\s*samjhota|military\s*alliance|mutual\s*defense)/i.test(lower)) {
    if (rel < 40) {
      return {
        mood: rel < 0 ? 'HOSTILE' : 'FIRM',
        decision: 'REJECTED',
        relationDelta: -2,
        reply: useHi
          ? `Saaf keh du — Mutual Defense Pact mein hamari sena aapke liye ladne ki zimmedari leti hai. Abhi bond sirf ${rel >= 0 ? `+${rel}` : rel} hai (kam se kam +40 chahiye). Isliye abhi hamara jawab NA hai.`
          : `Let me be blunt: a Mutual Defense Pact commits ${partner.name}'s soldiers to your wars. With our bond at only ${rel >= 0 ? `+${rel}` : rel} (we need +40+), I must refuse for now. Build trust with trade, aid, or joint factories first.`,
      };
    }
    if (!persuaded && rel < 65) {
      return {
        mood: 'CAUTIOUS',
        decision: 'COUNTER_OFFER',
        relationDelta: 2,
        reply: useHi
          ? `Hum alliance par soch sakte hain, lekin iske badle aapko joint defense investment aur hamari suraksha zarooraton ka bharosa dena hoga. Kya aap $12B strategic commitment dene ko taiyaar hain?`
          : `We could ratify a Mutual Defense Pact, but only if ${player.name} matches our risk with real reciprocity — commit $12B in joint deterrence & logistics or lower tariffs further.`,
        deal: {
          id: uid('deal'),
          partnerId: partner.id,
          type: 'DEFENSE_PACT',
          title: `${player.name}–${partner.name} Defense Pact ($12B Co-Fund)`,
          summary: `Establishes mutual defense coordination with a $12B shared deterrence commitment.`,
          costOrValueB: -12,
          relationDelta: 20,
          softPowerDelta: 2.5,
        },
      };
    }
    return {
      mood: 'WARM',
      decision: 'ACCEPTED',
      relationDelta: 7,
      reply: useHi
        ? `Hamara bharosa mazboot hai. ${partner.name} aapke saath Mutual Defense Pact sign karne ko taiyaar hai.`
        : `Our strategic interests are strongly aligned. ${partner.name} agrees to sign the Mutual Defense Pact below.`,
      deal: {
        id: uid('deal'),
        partnerId: partner.id,
        type: 'DEFENSE_PACT',
        title: `${player.name}–${partner.name} Mutual Defense Pact`,
        summary: `Establishes formal defense coordination, intelligence sharing, and stronger deterrence.`,
        costOrValueB: 0,
        relationDelta: 20,
        softPowerDelta: 2,
      },
    };
  }

  if (/(jet|fighter|missile|drone|uav|tank|navy|destroyer|weapon|arms|defense\s*deal|defence\s*deal|hathiyar|raksha\s*sauda)/i.test(lower)) {
    const isSelling = /(sell|export|supply\s*to\s*you|bech|khareedo\s*hamse)/i.test(lower);
    let wt: WeaponType = 'jets';
    if (/missile|air\s*defense/i.test(lower)) wt = 'missiles';
    else if (/drone|uav/i.test(lower)) wt = 'drones';
    else if (/tank|armor|mbt/i.test(lower)) wt = 'tanks';
    else if (/navy|ship|destroyer/i.test(lower)) wt = 'navy';
    const spec = WEAPON_CATALOG[wt];

    if (rel < -20) {
      return {
        mood: 'HOSTILE',
        decision: 'REJECTED',
        relationDelta: -2,
        reply: useHi
          ? `Aapsi tanav (bond ${rel}) ko dekhte hue hamara raksha mantralaya ${spec.name} ka transfer manzoor nahi kar sakta.`
          : `Our defense ministry refuses to transfer or procure ${spec.name} while bilateral relations remain at ${rel}.`,
      };
    }

    const basePrice = Number((spec.unitCostB * (isSelling ? 1.15 : 1.25)).toFixed(1));
    const fairPrice = Number((spec.unitCostB * (isSelling ? 1.2 : 1.08)).toFixed(1));

    if (!persuaded) {
      return {
        mood: 'FIRM',
        decision: 'COUNTER_OFFER',
        relationDelta: 1,
        reply: useHi
          ? isSelling
            ? `Hum aapke ${spec.name} (+${spec.batchSize}) lene par soch sakte hain, par aapka rate zyada hai. Hamara counter-offer $${basePrice}B hai (ya tariff concession ke saath $${fairPrice}B).`
            : `${spec.name} (+${spec.batchSize}) ki maang poori duniya mein zyada hai. Hum isse $${basePrice}B mein hi denge — agar aap mutual trade/discount offer karein to rate $${fairPrice}B ho sakta hai.`
          : isSelling
            ? `We might buy +${spec.batchSize} ${spec.name}, but only if the price protects our defense budget. Take our counter-offer of $${basePrice}B or sweeten the partnership for better terms.`
            : `${spec.name} slots are heavily backlogged. Our export price stands at $${basePrice}B unless ${player.name} offers reciprocal trade or investment concessions.`,
        deal: {
          id: uid('deal'),
          partnerId: partner.id,
          type: isSelling ? 'ARMS_SELL' : 'ARMS_BUY',
          title: `Counter-Offer: ${isSelling ? 'Export' : 'Acquire'} ${spec.batchSize} ${spec.name}`,
          summary: `${isSelling ? 'Sell' : 'Buy'} +${spec.batchSize} ${spec.name} with ${partner.name} at firm rate $${basePrice}B (+ ${relation.tariff}% customs note).`,
          weaponType: wt,
          quantity: spec.batchSize,
          tariffPct: relation.tariff,
          costOrValueB: isSelling ? basePrice : -basePrice,
          relationDelta: 7,
        },
      };
    }

    return {
      mood: 'PRAGMATIC',
      decision: 'ACCEPTED',
      relationDelta: 5,
      reply: useHi
        ? `Chaliye aapke offer aur concession ke badle hum $${fairPrice}B par ${spec.name} (+${spec.batchSize}) ka contract final karte hain.`
        : `Fair enough — given your reciprocal commitment, we accept $${fairPrice}B for +${spec.batchSize} ${spec.name}.`,
      deal: {
        id: uid('deal'),
        partnerId: partner.id,
        type: isSelling ? 'ARMS_SELL' : 'ARMS_BUY',
        title: `${isSelling ? 'Export' : 'Acquire'} ${spec.batchSize} ${spec.name}`,
        summary: `${isSelling ? 'Sell' : 'Buy'} +${spec.batchSize} ${spec.name} at negotiated price $${fairPrice}B.`,
        weaponType: wt,
        quantity: spec.batchSize,
        tariffPct: relation.tariff,
        costOrValueB: isSelling ? fairPrice : -fairPrice,
        relationDelta: 10,
      },
    };
  }

  if (/(factory|joint|manufactur|semiconductor|chip|pharma|steel|fdi|plant|udhyog|fektri|fectory|karkhana)/i.test(lower)) {
    let com: CommodityId = 'semiconductors';
    if (/pharma|med|dawai/i.test(lower)) com = 'pharma';
    else if (/steel|heavy/i.test(lower)) com = 'steel';
    else if (/it|tech|digital/i.test(lower)) com = 'it_services';
    else if (/oil|gas|energy/i.test(lower)) com = 'oil_gas';
    else if (/defense|defence|weapon/i.test(lower)) com = 'defense_tech';

    const comLabel = COMMODITY_MAP[com].name;
    const cost = persuaded ? 14 : 18;
    if (rel < -15 && !concessionNow) {
      return {
        mood: 'FIRM',
        decision: 'REJECTED',
        relationDelta: -1,
        reply: useHi
          ? `${partner.name} ki companiyaan abhi aapke desh mein ${comLabel} plant lagane se darr rahi hain (bond ${rel}). Pehle tariff/trust theek karein.`
          : `Our investors will not commit capital to a joint ${comLabel} plant while bilateral trust sits at ${rel}. Improve trade terms first.`,
      };
    }

    return {
      mood: persuaded ? 'WARM' : 'PRAGMATIC',
      decision: persuaded ? 'ACCEPTED' : 'COUNTER_OFFER',
      relationDelta: persuaded ? 6 : 3,
      reply: useHi
        ? persuaded
          ? `Ab yeh deal dono ke liye profitable hai! $${cost}B ke nivesh ke saath Joint ${comLabel} Factory shuru karte hain.`
          : `Hum ${comLabel} factory mein interest rakhte hain, lekin technology sharing ke badle aapko majority capital ($${cost}B) dena hoga.`
        : persuaded
          ? `Now the economics work for both capitals. Let us sign the $${cost}B Joint ${comLabel} Factory accord.`
          : `${partner.name} will only share ${comLabel} know-how if ${player.name} anchors $${cost}B in upfront capital. Accept our counter-terms or offer better market access.`,
      deal: {
        id: uid('deal'),
        partnerId: partner.id,
        type: 'JOINT_FACTORY',
        title: `Joint ${comLabel} Factory ($${cost}B)`,
        summary: `Builds +4 ${comLabel} capacity per quarter into your factory output and boosts jobs & GDP growth.`,
        commodity: com,
        quantity: 4,
        costOrValueB: -cost,
        relationDelta: 12,
        softPowerDelta: 2,
        happinessDelta: 1.5,
      },
    };
  }

  if (/(tariff|trade|vyapar|tax|duty|terrif|terif|shulk|export|import|business|deal|market|bond)/i.test(lower)) {
    const reqNum = userMessage.match(/(\d{1,2})\s*%/);
    const askedTariff = reqNum ? Number(reqNum[1]) : Math.max(5, relation.tariff - 6);
    const exBefore = calculateTariffBreakdown(100, relation.tariff);

    if (askedTariff <= 4 && !persuaded) {
      const counter = Math.max(10, Math.min(14, relation.tariff - 4));
      const exCounter = calculateTariffBreakdown(100, counter);
      return {
        mood: 'FIRM',
        decision: 'REJECTED',
        relationDelta: -1,
        reply: useHi
          ? `${askedTariff}% tariff bilkul manzoor nahi — $100B trade par hamari customs kamai $${exBefore.tariffDutyB}B se girkar seedhe $${askedTariff}B reh jayegi! Kam se kam ${counter}% par baat karein ($${exCounter.tariffDutyB}B duty).`
          : `Cutting tariff all the way to ${askedTariff}% is unacceptable — on $100B in trade, our customs revenue would collapse from $${exBefore.tariffDutyB}B to $${askedTariff}B! Offer reciprocity or consider ${counter}%.`,
      };
    }

    const newTariff = persuaded ? Math.max(4, Math.min(askedTariff, relation.tariff - 3)) : Math.max(8, relation.tariff - 4);
    const exNew = calculateTariffBreakdown(100, newTariff);
    return {
      mood: persuaded ? 'WARM' : 'CAUTIOUS',
      decision: persuaded ? 'ACCEPTED' : 'COUNTER_OFFER',
      relationDelta: persuaded ? 5 : 2,
      reply: useHi
        ? persuaded
          ? `Aapke reciprocal offer ke badle hum tariff ${relation.tariff}% se ghatakar ${newTariff}% karne par raazi hain ($100B trade par $${exBefore.tariffDutyB}B se $${exNew.tariffDutyB}B duty).`
          : `Hum seedhe bada cut nahi denge. Abhi ${relation.tariff}% ($${exBefore.tariffDutyB}B duty on $100B) hai — hamara counter-offer ${newTariff}% ($${exNew.tariffDutyB}B duty) hai. Kya aapko manzoor hai?`
        : persuaded
          ? `With mutual benefit secured, ${partner.name} agrees to lower our bilateral tariff from ${relation.tariff}% to ${newTariff}% (duty on $100B drops from $${exBefore.tariffDutyB}B to $${exNew.tariffDutyB}B).`
          : `My finance minister cannot justify giving away customs revenue for free. I counter at ${newTariff}% tariff (down from ${relation.tariff}% — duty per $100B becomes $${exNew.tariffDutyB}B).`,
      deal: {
        id: uid('deal'),
        partnerId: partner.id,
        type: 'TARIFF_DEAL',
        title: `Bilateral Tariff ${relation.tariff}% → ${newTariff}%`,
        summary: `On $100B trade, customs duty shifts from $${exBefore.tariffDutyB}B to $${exNew.tariffDutyB}B (saves $${(exBefore.tariffDutyB - exNew.tariffDutyB).toFixed(1)}B per $100B).`,
        tariffPct: newTariff,
        costOrValueB: 0,
        relationDelta: 10,
        softPowerDelta: 1.5,
      },
    };
  }

  if (/(un|united\s*nations|veto|security\s*council|seat|vote|resolution)/i.test(lower)) {
    if (rel < -10 && !concessionNow) {
      return {
        mood: 'FIRM',
        decision: 'REJECTED',
        relationDelta: -1,
        reply: useHi
          ? `Hum apna UN vote muft mein nahi bechte. Abhi hamara bond ${rel} hai — koi solid economic/diplomatic incentive dein tab sochenge.`
          : `${partner.name} does not trade its UN vote lightly while our bond sits at ${rel}. Put real strategic backing or economic aid on the table first.`,
      };
    }
    const cost = rel >= 35 ? 6 : 10;
    return {
      mood: persuaded ? 'WARM' : 'PRAGMATIC',
      decision: persuaded ? 'ACCEPTED' : 'COUNTER_OFFER',
      relationDelta: 3,
      reply: useHi
        ? `UN mein aapke prastav ka samarthan tabhi milega jab $${cost}B joint development fund pakka ho. Is shart par hum taiyaar hain.`
        : `Our UN delegation will back your resolution in exchange for a $${cost}B joint development fund commitment.`,
      deal: {
        id: uid('deal'),
        partnerId: partner.id,
        type: 'UN_VOTE_SUPPORT',
        title: `UN Voting Support Accord ($${cost}B)`,
        summary: `Secures ${partner.name}'s diplomatic backing in UN assembly votes for $${cost}B.`,
        costOrValueB: -cost,
        relationDelta: 14,
        softPowerDelta: 4,
      },
    };
  }

  if (/(aid|loan|help|fund|support|madad|paise|money|bailout)/i.test(lower)) {
    const wantsFreeCash = /(give\s*us|hume\s*do|de\s*do|send\s*us\s*money|help\s*us)/i.test(lower) && !concessionNow;
    if (wantsFreeCash) {
      return {
        mood: 'FIRM',
        decision: 'REJECTED',
        relationDelta: -2,
        reply: useHi
          ? `${partner.name} ka khazana hamare taxpayers ka hai — hum bina strategic guarantee ya return deal ke muft paisa nahi baant sakte.`
          : `Our treasury answers to ${partner.name}'s taxpayers. We refuse to hand out free aid unless there is a clear strategic return for us.`,
      };
    }
    return {
      mood: 'PRAGMATIC',
      decision: 'ACCEPTED',
      relationDelta: 4,
      reply: useHi
        ? `Agar aap hamare infra projects mein $12B partnership fund de rahe hain, to hamare rishte bahut mazboot honge.`
        : `A $12B bilateral infrastructure and aid commitment from ${player.name} earns substantial goodwill in ${partner.capital}.`,
      deal: {
        id: uid('deal'),
        partnerId: partner.id,
        type: 'AID_LOAN',
        title: `Bilateral Development Aid ($12B)`,
        summary: `Direct aid commitment to strengthen strategic influence and bilateral relations.`,
        costOrValueB: -12,
        relationDelta: 18,
        softPowerDelta: 3.5,
      },
    };
  }

  return {
    mood: defaultMood,
    decision: 'NEGOTIATING',
    relationDelta: 1,
    reply: useHi
      ? `${player.leaderName} ji, seedhi baat karein — ${partner.name} apna hit pehle dekhta hai. Bond ${rel >= 0 ? `+${rel}` : rel}, Tariff ${relation.tariff}% hai. Agar aap Tariff, Joint Factory, Arms, Peace Pact ya UN Vote par deal chahte hain, to batayein badle mein hume kya milega?`
      : `Be direct with me, ${player.leaderName} — ${partner.name} negotiates strictly for national interest. With our bond at ${rel >= 0 ? `+${rel}` : rel} and tariff at ${relation.tariff}%, tell me what concrete benefit you offer in exchange for your proposal.`,
  };
}

export interface OfflineGroupReply {
  countryId: string;
  mood: 'WARM' | 'PRAGMATIC' | 'CAUTIOUS' | 'FIRM' | 'HOSTILE';
  decision: DiplomacyDecision;
  text: string;
}

export function runOfflineGroupReplies(
  group: CountryGroup,
  userMessage: string,
  player: Country,
  members: Country[],
  marketPrices: Record<CommodityId, number>,
  language: 'en' | 'hi',
  relationsMap?: Record<string, BilateralRelation>
): { replies: OfflineGroupReply[]; deal?: GroupProposedDeal } {
  const lower = userMessage.toLowerCase();
  const useHi = language === 'hi' || detectHinglish(userMessage);
  const concession = hasConcessionOffer(userMessage);
  const speakers = members.slice(0, Math.min(3, members.length));
  if (speakers.length === 0) return { replies: [] };

  const getBond = (m: Country): number => {
    if (!relationsMap) return 15;
    const direct = relationsMap[`${player.id}__${m.id}`] || relationsMap[`${m.id}__${player.id}`];
    return direct ? direct.score : 10;
  };

  const detectCommodity = (): CommodityId => {
    if (/oil|gas|energy|tel|petrol/i.test(lower)) return 'oil_gas';
    if (/chip|semi/i.test(lower)) return 'semiconductors';
    if (/pharma|med|dawai/i.test(lower)) return 'pharma';
    if (/steel|iron|loha/i.test(lower)) return 'steel';
    if (/grain|food|wheat|anaj/i.test(lower)) return 'grain';
    if (/it|tech|software/i.test(lower)) return 'it_services';
    if (/textile|kapda|cloth/i.test(lower)) return 'textiles';
    if (/defense|weapon|hathiyar/i.test(lower)) return 'defense_tech';
    return 'oil_gas';
  };

  if (/(withhold|stock|hoard|rok|jama|supply\s*cut|cut\s*supply|reserve)/i.test(lower)) {
    const com = detectCommodity();
    const comName = COMMODITY_MAP[com].name;
    const isRelease = lower.includes('release') || lower.includes('chhod');
    const hold = isRelease ? 0 : 35;

    let supporters = 0;
    const replies: OfflineGroupReply[] = speakers.map((m) => {
      const surplus = getSurplus(m, com);
      const isExporter = surplus >= 3;
      const backs = isRelease ? !isExporter : isExporter || concession;
      if (backs) supporters += 1;

      if (backs) {
        return {
          countryId: m.id,
          mood: 'PRAGMATIC',
          decision: 'ACCEPTED',
          text: useHi
            ? isRelease
              ? `Hum ${comName} ke bade buyer hain — reserve kholne se mehangai giregi, ${m.name} samarthan karta hai.`
              : `Hum ${comName} exporter hain — ${hold}% supply reserve karne se hamari kamai badhegi, ${m.name} raazi hai.`
            : isRelease
              ? `As a major ${comName} consumer, releasing reserves lowers our import bill. ${m.name} backs it.`
              : `As a net ${comName} exporter, locking ${hold}% supply protects our revenue. ${m.name} supports this.`,
        };
      }
      return {
        countryId: m.id,
        mood: 'FIRM',
        decision: isExporter && isRelease ? 'REJECTED' : 'REJECTED',
        text: useHi
          ? isRelease
            ? `Bilkul nahi — saste ${comName} se ${m.name} ki factory ko nuksan hoga.`
            : `Main virodh karta hoon! ${m.name} ${comName} ka kharidne wala desh hai — supply rokne se hamari janta mein mehangai badhegi.`
          : isRelease
            ? `Rejected. Dumping ${comName} destroys our export margins.`
            : `I object! ${m.name} imports ${comName} — withholding ${hold}% spikes domestic inflation. Offer us a discount or compromise first.`,
      };
    });

    const hasCompromise = supporters >= Math.ceil(speakers.length / 2);
    return {
      replies,
      deal: hasCompromise
        ? {
            id: uid('gdeal'),
            type: 'GROUP_WITHHOLD',
            title: `${group.name}: Compromise ${isRelease ? '0%' : `${Math.round(hold * 0.7)}%`} ${comName} Hold`,
            summary: `Majority-backed compromise across ${group.memberIds.length} nations (${supporters}/${speakers.length} key speakers agree).`,
            commodity: com,
            withholdPct: isRelease ? 0 : Math.round(hold * 0.7),
            relationDelta: 6,
          }
        : undefined,
    };
  }

  if (/(price|rate|kimat|daam|cartel|fix|expensive|cheap|badha|ghata)/i.test(lower)) {
    const com = detectCommodity();
    const comName = COMMODITY_MAP[com].name;
    const cur = marketPrices[com];
    const lowered = /(low|cheap|cut|drop|kam|sasta|ghata)/i.test(lower);
    const numMatch = userMessage.match(/\$?\s*(\d{2,3})/);
    const target = numMatch
      ? Math.max(12, Math.min(350, Number(numMatch[1])))
      : Number((cur * (lowered ? 0.84 : 1.2)).toFixed(1));
    const raising = target > cur;

    let agrees = 0;
    const replies: OfflineGroupReply[] = speakers.map((m) => {
      const surplus = getSurplus(m, com);
      const wantsHigher = surplus >= 2;
      const aligns = raising ? wantsHigher || concession : !wantsHigher || concession;
      if (aligns) agrees += 1;
      return {
        countryId: m.id,
        mood: aligns ? 'PRAGMATIC' : 'CAUTIOUS',
        decision: aligns ? 'ACCEPTED' : 'COUNTER_OFFER',
        text: useHi
          ? aligns
            ? `${m.name} $${target}M/unit ke target se sahmat hai — yeh hamare trade balance ke anukool hai.`
            : `${m.name} seedhe $${target}M nahi maan sakta (abhi $${cur}M hai). Beech ka rate $${Math.round((cur + target) / 2)}M rakhein tab sochenge.`
          : aligns
            ? `${m.name} backs the $${target}M/unit ${comName} benchmark.`
            : `$${target}M hurts ${m.name}'s ${raising ? 'importers' : 'producers'}. Compromise closer to $${Math.round((cur + target) / 2)}M instead.`,
      };
    });

    const compromiseRate = agrees === speakers.length ? target : Number(((cur + target) / 2).toFixed(1));
    return {
      replies,
      deal: {
        id: uid('gdeal'),
        type: 'GROUP_PRICE_DEAL',
        title: `Set ${comName} Target at $${compromiseRate}M`,
        summary: `Compromise benchmark (${agrees}/${speakers.length} backed full ask; adjusted to $${compromiseRate}M from $${cur}M).`,
        commodity: com,
        targetPriceM: compromiseRate,
        relationDelta: agrees === speakers.length ? 9 : 6,
      },
    };
  }

  if (/(tariff|tax|duty|terrif|terif|shulk|custom)/i.test(lower)) {
    const curT = group.sharedTariffPct ?? 18;
    const numMatch = userMessage.match(/(\d{1,2})\s*%/);
    const raise = /(raise|up|high|increase|badha)/i.test(lower);
    const asked = numMatch ? Math.min(50, Math.max(0, Number(numMatch[1]))) : raise ? Math.min(50, curT + 6) : Math.max(6, curT - 6);
    const tooSharpCut = asked < 6 && !concession;
    const compromiseT = tooSharpCut ? Math.max(10, curT - 4) : asked;
    const exOld = calculateTariffBreakdown(20, curT);
    const exNew = calculateTariffBreakdown(20, compromiseT);

    const replies: OfflineGroupReply[] = speakers.map((m, i) => {
      if (tooSharpCut && i === 0) {
        return {
          countryId: m.id,
          mood: 'FIRM',
          decision: 'COUNTER_OFFER',
          text: useHi
            ? `${asked}% bahut kam hai — ${m.name} ka customs revenue khatam ho jayega! Beech ka rasta ${compromiseT}% rakhein.`
            : `${asked}% wipes out ${m.name}'s customs revenue. Counter-proposal: move gradually from ${curT}% to ${compromiseT}%.`,
        };
      }
      return {
        countryId: m.id,
        mood: i === 1 && !concession ? 'CAUTIOUS' : 'PRAGMATIC',
        decision: i === 1 && !concession ? 'COUNTER_OFFER' : 'ACCEPTED',
        text: useHi
          ? `On $20B shipment, duty $${exOld.tariffDutyB}B se $${exNew.tariffDutyB}B hogi. ${m.name} ${compromiseT}% par sign kar sakta hai.`
          : `On a $20B trade shipment, customs duty shifts from $${exOld.tariffDutyB}B to $${exNew.tariffDutyB}B. ${m.name} can live with ${compromiseT}%.`,
      };
    });

    return {
      replies,
      deal: {
        id: uid('gdeal'),
        type: 'GROUP_TARIFF',
        title: `Group Tariff: ${curT}% → ${compromiseT}%`,
        summary: `On a $20B shipment, duty moves from $${exOld.tariffDutyB}B to $${exNew.tariffDutyB}B (saves/adds $${Math.abs(exOld.tariffDutyB - exNew.tariffDutyB).toFixed(2)}B).`,
        tariffPct: compromiseT,
        relationDelta: 8,
      },
    };
  }

  if (/(defense|defence|military|war|raksha|army|ally|security)/i.test(lower)) {
    let yesCount = 0;
    const replies: OfflineGroupReply[] = speakers.map((m) => {
      const b = getBond(m);
      const ok = b >= 30 || (b >= 10 && concession);
      if (ok) yesCount += 1;
      return {
        countryId: m.id,
        mood: ok ? 'WARM' : 'FIRM',
        decision: ok ? 'ACCEPTED' : 'REJECTED',
        text: useHi
          ? ok
            ? `${m.name} collective defense ke liye taiyaar hai (bond +${b}).`
            : `Abhi ${m.name} defence pact sign nahi karega (bond ${b}). Sirf trade tak seemit rahein jab tak bharosa na badhe.`
          : ok
            ? `${m.name} endorses collective security deterrence inside ${group.name}.`
            : `${m.name} rejects a military guarantee at bond ${b}. Keep this group focused on trade until trust deepens.`,
      };
    });

    return {
      replies,
      deal:
        yesCount >= 2
          ? {
              id: uid('gdeal'),
              type: 'GROUP_DEFENSE_PACT',
              title: `${group.name} Collective Defense Pact`,
              summary: `Majority defense pact backed by ${yesCount}/${speakers.length} key members.`,
              relationDelta: 12,
            }
          : undefined,
    };
  }

  return {
    replies: speakers.map((m, i) => ({
      countryId: m.id,
      mood: i === 0 ? 'PRAGMATIC' : 'CAUTIOUS',
      decision: 'NEGOTIATING',
      text: useHi
        ? i === 0
          ? `${player.leaderName} ji, ${group.name} mein har desh apna fayda dekhta hai. Koi specific deal rakhein — jaise "tariff 12% karo" ya "oil supply 35% stock karo" — aur dekhein kaun maanta hai aur kaun virodh!`
          : `${m.name} bina mutual benefit ke sign nahi karega. Apna proposal clear rakhein.`
        : i === 0
          ? `Every member in ${group.name} guards its own economy, ${player.leaderName}. Propose a specific tariff %, price target, or supply hold to see who supports and who pushes back.`
          : `${m.name} expects concrete benefits before signing any group pact.`,
    })),
  };
}
