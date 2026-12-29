import { BilateralRelation, CommodityId, Country, ProposedDeal, WeaponType } from './types';
import { WEAPON_CATALOG } from './worldData';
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
