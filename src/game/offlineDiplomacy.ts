import { BilateralRelation, CommodityId, Country, CountryGroup, GroupProposedDeal, ProposedDeal, WeaponType } from './types';
import { COMMODITY_MAP, WEAPON_CATALOG } from './worldData';
import { uid } from './simulation';

export interface OfflineSummitResult {
  reply: string;
  mood: 'WARM' | 'PRAGMATIC' | 'CAUTIOUS' | 'FIRM' | 'HOSTILE';
  relationDelta: number;
  deal?: ProposedDeal;
}

function detectHinglish(text: string): boolean {
  if (/[\u0900-\u097F]/.test(text)) return true;
  return /\b(aap|hum|ham|desh|karo|karna|chahiye|chahie|dosti|shanti|hathiyar|vyapar|saman|paise|madad|samjhota|kar|do|hai|nhi|nahi|kyu|kaise|batao|banao|kharid|bech|sath)\b/i.test(
    text
  );
}

/**
 * Deterministic in-app bilateral negotiation responder used automatically
 * inside standalone APKs or offline environments when no Express server
 * is reachable at /api/diplomacy/talk.
 */
export function runOfflineSummitReply(
  userMessage: string,
  player: Country,
  partner: Country,
  relation: BilateralRelation,
  language: 'en' | 'hi'
): OfflineSummitResult {
  const lower = userMessage.toLowerCase();
  const useHi = language === 'hi' || detectHinglish(userMessage);
  const rel = relation.score;
  const mood: OfflineSummitResult['mood'] =
    rel >= 45 ? 'WARM' : rel >= 10 ? 'PRAGMATIC' : rel >= -25 ? 'CAUTIOUS' : rel >= -55 ? 'FIRM' : 'HOSTILE';

  // 1. Peace / Non-Aggression Pact
  if (/(non[- ]?aggression|peace|ceasefire|no[- ]?war|shanti|samjhota|yudh\s*na|war\s*stop)/i.test(lower)) {
    if (rel < -45) {
      return {
        mood: 'FIRM',
        relationDelta: 3,
        reply: useHi
          ? `${player.leaderName} ji, hamare beech vishwas abhi kam hai. Pehle aap tariff kam karein ya chhoti trade deal se bharosa badhayein, tab shanti samjhota sambhav hoga.`
          : `Our bilateral trust is still fragile, ${player.leaderName}. Let us rebuild confidence with lower tariffs or trade cooperation before signing a binding peace accord.`,
      };
    }
    return {
      mood: 'WARM',
      relationDelta: 6,
      reply: useHi
        ? `Hum kshetra mein shanti aur sthirta chahte hain. ${partner.name} aapke saath Non-Aggression Pact aur UN mein sahyog ke liye taiyaar hai. Neeche samjhota sign karein.`
        : `Stability serves both our peoples. ${partner.name} welcomes a formal Non-Aggression Pact and mutual diplomatic coordination. You may ratify the agreement below.`,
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

  // 2. Defense Pact
  if (/(defense\s*pact|defence\s*pact|ally|alliance|raksha\s*samjhota|military\s*alliance|mutual\s*defense)/i.test(lower)) {
    if (rel < 35) {
      return {
        mood: 'CAUTIOUS',
        relationDelta: 3,
        reply: useHi
          ? `Mutual Defense Pact ek bada kadam hai. Abhi hamara bond ${rel >= 0 ? `+${rel}` : rel} hai — ise thoda aur mazboot karein (lagbhag +35), tab hum turant sign kar denge.`
          : `A Mutual Defense Pact carries serious obligations. With our bond currently at ${rel >= 0 ? `+${rel}` : rel}, let us expand trade or aid first to deepen strategic trust.`,
      };
    }
    return {
      mood: 'WARM',
      relationDelta: 7,
      reply: useHi
        ? `${partner.name} aur ${player.name} ki strategic sajhedari hamare liye bahut zaroori hai. Hum Mutual Defense Pact sign karne ko taiyaar hain.`
        : `Our strategic partnership has matured well. ${partner.name} is prepared to sign a Mutual Defense Pact strengthening deterrence for both nations.`,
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

  // 3. Arms Purchase / Sale
  if (/(jet|fighter|missile|drone|uav|tank|navy|destroyer|weapon|arms|defense\s*deal|defence\s*deal|hathiyar|raksha\s*sauda)/i.test(lower)) {
    const isSelling = /(sell|export|supply\s*to\s*you|bech|khareedo\s*hamse)/i.test(lower);
    let wt: WeaponType = 'jets';
    if (/missile|air\s*defense/i.test(lower)) wt = 'missiles';
    else if (/drone|uav/i.test(lower)) wt = 'drones';
    else if (/tank|armor|mbt/i.test(lower)) wt = 'tanks';
    else if (/navy|ship|destroyer/i.test(lower)) wt = 'navy';
    const spec = WEAPON_CATALOG[wt];

    if (rel < -35) {
      return {
        mood: 'HOSTILE',
        relationDelta: -2,
        reply: useHi
          ? `Vartaman rajneetik tanav ke karan hum abhi ${spec.name} ki defense deal nahi kar sakte.`
          : `Given current bilateral tensions, our defense ministry cannot approve a ${spec.name} transfer at this time.`,
      };
    }

    const price = Number((spec.unitCostB * (isSelling ? 1.2 : 1.1)).toFixed(1));
    return {
      mood: 'PRAGMATIC',
      relationDelta: 5,
      reply: useHi
        ? isSelling
          ? `Hum aapke ${spec.name} (+${spec.batchSize}) kharidne mein ruchi rakhte hain. $${price}B ka contract taiyaar hai.`
          : `${partner.name} aapko +${spec.batchSize} ${spec.name} dene ko taiyaar hai. Kimat $${price}B hogi aur saath mein bilateral bond bhi badhega.`
        : isSelling
          ? `Our armed forces are interested in acquiring +${spec.batchSize} ${spec.name} from ${player.name} for $${price}B.`
          : `${partner.name} is willing to supply +${spec.batchSize} ${spec.name} at $${price}B. Ratify the defense agreement below to complete delivery.`,
      deal: {
        id: uid('deal'),
        partnerId: partner.id,
        type: isSelling ? 'ARMS_SELL' : 'ARMS_BUY',
        title: `${isSelling ? 'Export' : 'Acquire'} ${spec.batchSize} ${spec.name}`,
        summary: `${isSelling ? 'Sell' : 'Buy'} +${spec.batchSize} ${spec.name} with ${partner.name} (${isSelling ? `+$${price}B` : `-$${price}B`}).`,
        weaponType: wt,
        quantity: spec.batchSize,
        costOrValueB: isSelling ? price : -price,
        relationDelta: 8,
      },
    };
  }

  // 4. Joint Factory
  if (/(factory|joint|manufactur|semiconductor|chip|pharma|steel|fdi|plant|udhyog|fektri|fectory|karkhana)/i.test(lower)) {
    let com: CommodityId = 'semiconductors';
    if (/pharma|med|dawai/i.test(lower)) com = 'pharma';
    else if (/steel|heavy/i.test(lower)) com = 'steel';
    else if (/it|tech|digital/i.test(lower)) com = 'it_services';
    else if (/oil|gas|energy/i.test(lower)) com = 'oil_gas';
    else if (/defense|defence|weapon/i.test(lower)) com = 'defense_tech';
    const cost = 14;
    return {
      mood: 'WARM',
      relationDelta: 6,
      reply: useHi
        ? `Yeh dono deshon ke rozgar aur supply chain ke liye shandar vichar hai! Chaliye ${com.replace('_', ' ')} ke liye joint factory ($${cost}B nivesh) ka samjhota sign karte hain.`
        : `Co-producing ${com.replace('_', ' ')} strengthens both of our industrial bases. Let us formalize a joint manufacturing venture with a $${cost}B shared investment.`,
      deal: {
        id: uid('deal'),
        partnerId: partner.id,
        type: 'JOINT_FACTORY',
        title: `Joint ${com.replace('_', ' ').toUpperCase()} Factory`,
        summary: `Builds +4 ${com.replace('_', ' ')} capacity and adds jobs & GDP growth for both nations.`,
        commodity: com,
        quantity: 4,
        costOrValueB: -cost,
        relationDelta: 12,
        softPowerDelta: 2,
        happinessDelta: 1.5,
      },
    };
  }

  // 5. Tariff / Trade Pact
  if (/(tariff|trade|vyapar|tax|duty|export|import|business|deal|market|bond)/i.test(lower)) {
    const newTariff = Math.max(3, relation.tariff - 5);
    return {
      mood: 'PRAGMATIC',
      relationDelta: 5,
      reply: useHi
        ? `Hum vyapar badhane ke paksh mein hain. Agar hum aapsi tariff ko ${relation.tariff}% se ghatakar ${newTariff}% kar dein, to dono deshon ke exports tezi se badhenge.`
        : `Expanding bilateral trade benefits both economies. I propose lowering our mutual tariff from ${relation.tariff}% to ${newTariff}% under a formal Trade Pact.`,
      deal: {
        id: uid('deal'),
        partnerId: partner.id,
        type: 'TARIFF_DEAL',
        title: `Bilateral Tariff Cut to ${newTariff}%`,
        summary: `Reduces customs duty from ${relation.tariff}% to ${newTariff}% and deepens commercial ties.`,
        tariffPct: newTariff,
        costOrValueB: 0,
        relationDelta: 10,
        softPowerDelta: 1.5,
      },
    };
  }

  // 6. UN Vote Support
  if (/(un|united\s*nations|veto|security\s*council|seat|vote|resolution)/i.test(lower)) {
    return {
      mood: rel >= 10 ? 'WARM' : 'PRAGMATIC',
      relationDelta: 4,
      reply: useHi
        ? `${partner.name} antarrashtriya manch par aapsi sahyog ko mahatva deta hai. Hum UN voting mein aapke prastav ka samarthan karne ke liye taiyaar hain ($8B diplomatic fund).`
        : `${partner.name} values multilateral coordination. With a modest $8B joint development commitment, our delegation will back your position in the UN General Assembly.`,
      deal: {
        id: uid('deal'),
        partnerId: partner.id,
        type: 'UN_VOTE_SUPPORT',
        title: `UN Voting & Diplomatic Support Accord`,
        summary: `Secures ${partner.name}'s diplomatic backing in UN assembly votes and boosts global standing.`,
        costOrValueB: -8,
        relationDelta: 14,
        softPowerDelta: 4,
      },
    };
  }

  // 7. Aid / Loan
  if (/(aid|loan|help|fund|support|madad|paise|money|bailout)/i.test(lower)) {
    return {
      mood: 'PRAGMATIC',
      relationDelta: 4,
      reply: useHi
        ? `Aarthik sahyog se hamare sambandh aur mazboot honge. Hum $12B ki development aid/partnership package ki peshkash rakh rahe hain.`
        : `Economic assistance builds enduring goodwill. We can ratify a $12B bilateral aid and infrastructure cooperation package below.`,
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

  // Default greeting / open dialogue
  return {
    mood,
    relationDelta: 2,
    reply: useHi
      ? `Namaskar ${player.leaderName} ji, ${partner.capital} mein aapka swagat hai. Hamara current bond ${rel >= 0 ? `+${rel}` : rel} aur tariff ${relation.tariff}% hai. Aap kis vishay par samjhota karna chahte hain — Trade/Tariff, Joint Factory, Defense Weapons, Non-Aggression Peace Pact, ya UN support?`
      : `Welcome to ${partner.capital}, ${player.leaderName}. With our bond at ${rel >= 0 ? `+${rel}` : rel} and tariff at ${relation.tariff}%, let us talk specifics — tariffs & trade, joint factories, defense weapons, a peace pact, or UN voting support.`,
  };
}

export interface OfflineGroupReply {
  countryId: string;
  mood: 'WARM' | 'PRAGMATIC' | 'CAUTIOUS' | 'FIRM' | 'HOSTILE';
  text: string;
}

export function runOfflineGroupReplies(
  group: CountryGroup,
  userMessage: string,
  player: Country,
  members: Country[],
  marketPrices: Record<CommodityId, number>,
  language: 'en' | 'hi'
): { replies: OfflineGroupReply[]; deal?: GroupProposedDeal } {
  const lower = userMessage.toLowerCase();
  const useHi = language === 'hi' || detectHinglish(userMessage);
  const speakers = members.slice(0, Math.min(3, members.length));
  if (speakers.length === 0) return { replies: [] };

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

  // 1. Supply Withholding / Stockpiling
  if (/(withhold|stock|hoard|rok|jama|supply\s*cut|cut\s*supply|reserve)/i.test(lower)) {
    const com = detectCommodity();
    const comName = COMMODITY_MAP[com].name;
    const hold = lower.includes('release') || lower.includes('chhod') ? 0 : 35;
    return {
      replies: speakers.map((m, i) => ({
        countryId: m.id,
        mood: 'PRAGMATIC',
        text: useHi
          ? i === 0
            ? `Sahi vichar hai! Agar hum sab ${comName} ki ${hold}% supply stock kar dein to market tight hoga aur rate badh jayega.`
            : `${m.name} bhi sahmat hai — joint supply control se sabhi members ko behtar daam milenge.`
          : i === 0
            ? `Agreed. If ${group.name} coordinates a ${hold}% reserve hold on ${comName}, global scarcity will push prices higher.`
            : `${m.name} backs this supply discipline for mutual revenue stability.`,
      })),
      deal: {
        id: uid('gdeal'),
        type: 'GROUP_WITHHOLD',
        title: `${group.name}: ${hold}% ${comName} Stockpile Hold`,
        summary: `All ${group.memberIds.length} members withhold ${hold}% of surplus ${comName} to move market rates.`,
        commodity: com,
        withholdPct: hold,
        relationDelta: 8,
      },
    };
  }

  // 2. Price Fixing / Cartel Deal
  if (/(price|rate|kimat|daam|cartel|fix|expensive|cheap|badha|ghata)/i.test(lower)) {
    const com = detectCommodity();
    const comName = COMMODITY_MAP[com].name;
    const cur = marketPrices[com];
    const lowered = /(low|cheap|cut|drop|kam|sasta|ghata)/i.test(lower);
    const numMatch = userMessage.match(/\$?\s*(\d{2,3})/);
    const target = numMatch
      ? Math.max(12, Math.min(350, Number(numMatch[1])))
      : Number((cur * (lowered ? 0.82 : 1.24)).toFixed(1));
    return {
      replies: speakers.map((m, i) => ({
        countryId: m.id,
        mood: 'WARM',
        text: useHi
          ? i === 0
            ? `${group.name} milkar ${comName} ka target rate $${target}M/unit fix kar sakta hai (abhi $${cur}M hai).`
            : `${m.name} is price deal par sign karne ke liye taiyaar hai.`
          : i === 0
            ? `${group.name} can coordinate a target benchmark of $${target}M/unit for ${comName} (currently $${cur}M).`
            : `${m.name} supports ratifying this shared pricing accord below.`,
      })),
      deal: {
        id: uid('gdeal'),
        type: 'GROUP_PRICE_DEAL',
        title: `Set ${comName} Target Rate at $${target}M`,
        summary: `Members coordinate exports to pull global ${comName} price toward $${target}M/unit for 10 quarters.`,
        commodity: com,
        targetPriceM: target,
        relationDelta: 9,
      },
    };
  }

  // 3. Group Tariff Agreement (default 18% negotiation!)
  if (/(tariff|tax|duty|terrif|terif|shulk|custom)/i.test(lower)) {
    const curT = group.sharedTariffPct ?? 18;
    const numMatch = userMessage.match(/(\d{1,2})\s*%/);
    const raise = /(raise|up|high|increase|badha)/i.test(lower);
    const newT = numMatch ? Math.min(50, Math.max(0, Number(numMatch[1]))) : raise ? Math.min(50, curT + 6) : Math.max(4, curT - 6);
    return {
      replies: speakers.map((m, i) => ({
        countryId: m.id,
        mood: 'PRAGMATIC',
        text: useHi
          ? i === 0
            ? `Abhi group tariff ${curT}% hai. Agar sabhi member desh ise ${newT}% kar dein to vyapar turant asaan hoga.`
            : `${m.name} is ${newT}% group tariff deal ko approve karne ke liye taiyaar hai.`
          : i === 0
            ? `Our shared group tariff stands at ${curT}%. Moving all members to ${newT}% gives everyone clear terms.`
            : `${m.name} agrees to align customs duty at ${newT}% within ${group.name}.`,
      })),
      deal: {
        id: uid('gdeal'),
        type: 'GROUP_TARIFF',
        title: `Set Group Tariff to ${newT}%`,
        summary: `Updates bilateral tariff between all ${group.memberIds.length} member nations from ${curT}% to ${newT}%.`,
        tariffPct: newT,
        relationDelta: 8,
      },
    };
  }

  // 4. Defense Pact
  if (/(defense|defence|military|war|raksha|army|ally|security)/i.test(lower)) {
    return {
      replies: speakers.map((m, i) => ({
        countryId: m.id,
        mood: 'WARM',
        text: useHi
          ? i === 0
            ? `${group.name} mein milkar defense pact karne se sabhi desh surakshit honge.`
            : `${m.name} joint deterrence pact ka poora samarthan karta hai.`
          : i === 0
            ? `A shared defense guarantee inside ${group.name} deters adversaries across our regions.`
            : `${m.name} is ready to ratify the collective security accord.`,
      })),
      deal: {
        id: uid('gdeal'),
        type: 'GROUP_DEFENSE_PACT',
        title: `${group.name} Collective Defense Pact`,
        summary: `Signs mutual defense pact across all ${group.memberIds.length} member nations.`,
        relationDelta: 12,
      },
    };
  }

  // 5. Default / Trade Pact
  return {
    replies: speakers.map((m, i) => ({
      countryId: m.id,
      mood: i === 0 ? 'WARM' : 'PRAGMATIC',
      text: useHi
        ? i === 0
          ? `${player.leaderName} ji, ${group.name} group chat me swagat hai! Yahan aap sabhi se ek saath Tariff (18% default), Price Fix, Supply Stock/Rokna, ya Defense Pact par deal kar sakte hain.`
          : `${m.name} sahyog ke liye taiyaar hai — koi specific proposal (jaise "oil supply 35% stock karo" ya "tariff 10% karo") bhejein!`
        : i === 0
          ? `Good to meet everyone in ${group.name}, ${player.leaderName}. We can negotiate shared tariffs (default 18%), fix commodity prices, coordinate supply withholding, or sign a group pact.`
          : `${m.name} is online — propose a specific rate, tariff %, or stockpile plan anytime.`,
    })),
    deal: {
      id: uid('gdeal'),
      type: 'GROUP_TRADE_PACT',
      title: `${group.name} Free-Trade Cooperation`,
      summary: `Activates Trade Pacts between all ${group.memberIds.length} group members.`,
      relationDelta: 7,
    },
  };
}
