export const promotionOrder=['q','r','b','n'];
export function promotionChoices(moves){return promotionOrder.flatMap(type=>moves.filter(move=>move.promotion===type));}
