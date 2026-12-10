// Original vector pieces, drawn for this project. No remote image/font dependencies.
export function pieceSvg(type,color){
 const body=color==='w'?'#c9dce8':'#3e5b69',edge=color==='w'?'#e7f4fb':'#779aa9',shade=color==='w'?'#7d9eaf':'#213944',shine=color==='w'?'#f2fbff':'#5f8394';
 const shapes={
 p:`<path d="M35 44Q37 38 43 36H57Q63 38 65 44L74 66Q79 84 50 87Q21 84 26 66Z"/><circle cx="50" cy="29" r="17"/><path d="M42 45Q50 49 58 45" fill="none" stroke="${shade}" stroke-width="4"/>`,
 r:`<path d="M29 45L25 24Q25 20 30 20H36V30H44V17H56V30H64V20H72Q77 20 75 25L71 45L66 52V75Q65 87 50 87Q35 87 34 75V52Z"/><path d="M31 44Q50 34 69 44L66 55Q50 63 34 55Z" fill="${shade}" stroke="none"/><path d="M37 71Q50 76 63 71" fill="none" stroke="${shade}" stroke-width="4"/>`,
 n:`<path d="M32 69L40 50L27 56Q20 57 19 49L23 40L37 26L36 13L49 22Q70 19 73 40V74Q73 87 51 87Q29 87 32 69Z"/><path d="M26 46L43 31" stroke="${shine}" stroke-width="6"/><ellipse cx="50" cy="39" rx="3" ry="5" fill="${shade}" stroke="none"/><path d="M38 61Q49 69 61 59" stroke="${shade}" stroke-width="4" fill="none"/>`,
 b:`<path d="M35 58L44 42L36 30L49 16L63 30L56 40Q73 49 74 63Q76 83 50 87Q25 84 27 67Z"/><path d="M50 27L40 42" stroke="${shine}" stroke-width="7"/><circle cx="49" cy="13" r="7" fill="${shine}"/><path d="M36 78Q50 85 65 77" stroke="${shade}" fill="none" stroke-width="4"/>`,
 q:`<path d="M34 65Q32 45 17 33L32 34L32 20L44 26L50 14L60 26L72 20V34L84 33Q68 49 66 65L64 78Q50 92 36 78Z"/><path d="M27 38Q50 19 74 38L60 51L50 44L40 51Z" fill="${shade}" stroke="none"/><path d="M45 69L50 66L55 69V75L50 78L45 75Z" fill="${shine}" stroke="none"/>`,
 k:`<path d="M38 30Q18 28 19 46Q21 62 38 77Q50 93 63 77Q79 61 81 46Q83 29 63 30Z"/><path d="M42 11H56V21H65V32H56V42H44V32H35V21H44V11Z" fill="${shade}" stroke="${shine}" stroke-width="3"/><path d="M36 72Q43 66 50 72Q57 66 64 72L60 80Q50 88 40 80Z" fill="${shine}" stroke="none"/>`};
 return `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="50" cy="84" rx="27" ry="10" fill="#081217" opacity=".6"/><g fill="${body}" stroke="${edge}" stroke-width="3.5" stroke-linejoin="round">${shapes[type]}</g>${type==='p'?`<circle cx="44" cy="23" r="6" fill="${shine}"/>`:''}</svg>`;
}
