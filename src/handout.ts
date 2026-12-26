import { beside, goal, places, type Revision } from "./domain";
// Names on the building stay as signed. Only the sentences around them change.
const sides = {
  en: { East: "east", West: "west" },
  es: { East: "el este", West: "el oeste" },
  fr: { East: "l’est", West: "l’ouest" },
  zh: { East: "东", West: "西" },
};
export type Language = keyof typeof sides;
type Words = {
  label: string;
  title: (name: string) => string;
  called: (sign: string) => string;
  start: (side: string) => string;
  lift: (name: string) => string;
  junction: string;
  past: (name: string) => string;
  follow: (sign: string) => string;
  help: string;
  avoid: (lifts: string) => string;
};
export const languages: Record<Language, Words> = {
  en: {
    label: "English",
    title: (n) => `How to get to ${n}`,
    called: (s) => `The signs call it ${s}.`,
    start: (s) => `At reception go ${s}.`,
    lift: (n) => `Take ${n} to level 2.`,
    junction: "Continue to the junction.",
    past: (n) => `Continue past the junction to the ${n}.`,
    follow: (s) => `Follow signs for ${s}.`,
    help: "Lost? Any member of staff can help. Step-free all the way.",
    avoid: (n) => `Avoids the ${n}, which is out of order.`,
  },
  es: {
    label: "Español",
    title: (n) => `Cómo llegar a ${n}`,
    called: (s) => `En los letreros aparece como ${s}.`,
    start: (s) => `Desde la recepción, vaya hacia ${s}.`,
    lift: (n) => `Tome el ascensor ${n} hasta el nivel 2.`,
    junction: "Siga hasta el cruce de pasillos.",
    past: (n) => `Pase el cruce y siga hasta el ascensor ${n}.`,
    follow: (s) => `Siga los letreros que dicen ${s}.`,
    help: "¿Se ha perdido? Cualquier miembro del personal puede ayudarle. Todo el recorrido es sin escaleras.",
    avoid: (n) => `Esta ruta evita ${n}, que está fuera de servicio.`,
  },
  fr: {
    label: "Français",
    title: (n) => `Comment se rendre à ${n}`,
    called: (s) => `Les panneaux indiquent ${s}.`,
    start: (s) => `Depuis l’accueil, allez vers ${s}.`,
    lift: (n) => `Prenez l’ascenseur ${n} jusqu’au niveau 2.`,
    junction: "Continuez jusqu’au croisement des couloirs.",
    past: (n) => `Dépassez le croisement et allez jusqu’à l’ascenseur ${n}.`,
    follow: (s) => `Suivez les panneaux ${s}.`,
    help: "Vous êtes perdu ? Tout membre du personnel peut vous aider. Trajet entièrement sans marches.",
    avoid: (n) => `Ce trajet évite ${n}, qui est hors service.`,
  },
  zh: {
    label: "中文",
    title: (n) => `如何前往 ${n}`,
    called: (s) => `指示牌上写的是 ${s}。`,
    start: (s) => `从接待处 (Reception) 向${s}走。`,
    lift: (n) => `乘坐 ${n} 电梯到 2 层。`,
    junction: "继续走到走廊交叉口。",
    past: (n) => `经过走廊交叉口，继续走到 ${n} 电梯。`,
    follow: (s) => `跟随写有 ${s} 的指示牌走。`,
    help: "迷路了吗？任何工作人员都可以帮助您。全程无台阶。",
    avoid: (n) => `此路线避开了停止使用的 ${n} 电梯。`,
  },
};
/** The patient handout, for directions that everyone can follow. */
export function handout(r: Revision, lang: Language) {
  const t = languages[lang],
    to = goal(r),
    { name, sign } = places[to],
    near = beside[to];
  return {
    title: t.title(name),
    called: name === sign ? "" : t.called(sign),
    lines: [
      t.start(sides[lang][r.side]),
      ...(to === "pharmacy" ? [] : [t.lift(r.side + " Lift")]),
      ...(to === "pharmacy" || near === r.side
        ? []
        : [near ? t.past(near + " Lift") : t.junction]),
      t.follow(r.sign),
    ],
    help: [
      t.help,
      ...(r.closed.length
        ? [t.avoid(r.closed.map((s) => s + " Lift").join(", "))]
        : []),
    ].join(" "),
  };
}
