export type CategoryId =
  | "about"
  | "children"
  | "household"
  | "motivation"
  | "personality"
  | "practical";

export interface Category {
  id: CategoryId;
  label: string;
}

export interface Question {
  id: string;
  category: CategoryId;
  de: string;
  en: string;
}

export const CATEGORIES: Category[] = [
  { id: "about", label: "Über dich" },
  { id: "children", label: "Kinder & Erfahrung" },
  { id: "household", label: "Alltag & Haushalt" },
  { id: "motivation", label: "Motivation & Deutschland" },
  { id: "personality", label: "Persönlichkeit" },
  { id: "practical", label: "Praktisches" },
];

const q = (id: string, category: CategoryId, de: string, en: string): Question => ({
  id,
  category,
  de,
  en,
});

export const QUESTIONS: Question[] = [
  // Über dich
  q("about-1", "about", "Erzähl uns bitte ein bisschen über dich.", "Please tell us a little about yourself."),
  q("about-2", "about", "Wie alt bist du und woher kommst du?", "How old are you and where are you from?"),
  q("about-3", "about", "Was machst du zurzeit beruflich oder studierst du?", "What do you currently do for work, or are you studying?"),
  q("about-4", "about", "Erzähl uns etwas über deine Familie.", "Tell us something about your family."),
  q("about-5", "about", "Was machst du gern in deiner Freizeit?", "What do you like to do in your free time?"),
  q("about-6", "about", "Hast du Geschwister? Wie ist euer Verhältnis?", "Do you have siblings? What is your relationship like?"),
  q("about-7", "about", "Welche Sprachen sprichst du?", "Which languages do you speak?"),
  q("about-8", "about", "Wie lange lernst du schon Deutsch?", "How long have you been learning German?"),

  // Kinder & Erfahrung
  q("children-1", "children", "Welche Erfahrungen hast du mit Kindern?", "What experience do you have with children?"),
  q("children-2", "children", "Mit Kindern welchen Alters hast du schon gearbeitet?", "Children of what age have you already worked with?"),
  q("children-3", "children", "Was würdest du mit unseren Kindern an einem Regentag machen?", "What would you do with our children on a rainy day?"),
  q("children-4", "children", "Wie würdest du reagieren, wenn ein Kind nicht auf dich hört?", "How would you react if a child doesn't listen to you?"),
  q("children-5", "children", "Was machst du, wenn zwei Kinder sich streiten?", "What do you do when two children are fighting?"),
  q("children-6", "children", "Hast du schon einmal auf ein Baby aufgepasst?", "Have you ever looked after a baby?"),
  q("children-7", "children", "Was würdest du tun, wenn sich ein Kind verletzt?", "What would you do if a child gets hurt?"),
  q("children-8", "children", "Hast du einen Erste-Hilfe-Kurs gemacht?", "Have you taken a first aid course?"),
  q("children-9", "children", "Welche Spiele spielst du gern mit Kindern?", "Which games do you like to play with children?"),
  q("children-10", "children", "Kannst du den Kindern bei den Hausaufgaben helfen?", "Can you help the children with their homework?"),
  q("children-11", "children", "Was ist dir bei der Erziehung von Kindern wichtig?", "What is important to you in raising children?"),
  q("children-12", "children", "Wie würdest du ein Kind trösten, das seine Eltern vermisst?", "How would you comfort a child who misses their parents?"),

  // Alltag & Haushalt
  q("household-1", "household", "Kannst du kochen? Was kochst du gern?", "Can you cook? What do you like to cook?"),
  q("household-2", "household", "Bist du bereit, leichte Hausarbeiten zu übernehmen?", "Are you willing to take on light housework?"),
  q("household-3", "household", "Wie stellst du dir einen normalen Tag bei uns vor?", "How do you imagine a normal day with us?"),
  q("household-4", "household", "Hast du einen Führerschein? Fährst du regelmäßig Auto?", "Do you have a driving licence? Do you drive regularly?"),
  q("household-5", "household", "Kannst du Fahrrad fahren?", "Can you ride a bike?"),
  q("household-6", "household", "Hast du Angst vor Hunden oder Katzen? Wir haben ein Haustier.", "Are you afraid of dogs or cats? We have a pet."),
  q("household-7", "household", "Bist du Vegetarier oder hast du Allergien?", "Are you vegetarian or do you have any allergies?"),
  q("household-8", "household", "Rauchst du?", "Do you smoke?"),
  q("household-9", "household", "Kannst du auch am Wochenende manchmal babysitten?", "Can you sometimes babysit on weekends too?"),

  // Motivation & Deutschland
  q("motivation-1", "motivation", "Warum möchtest du Au-pair werden?", "Why do you want to become an au pair?"),
  q("motivation-2", "motivation", "Warum möchtest du nach Deutschland kommen?", "Why do you want to come to Germany?"),
  q("motivation-3", "motivation", "Warum hast du dich für unsere Familie entschieden?", "Why did you choose our family?"),
  q("motivation-4", "motivation", "Was erwartest du von deinem Jahr in Deutschland?", "What do you expect from your year in Germany?"),
  q("motivation-5", "motivation", "Was weißt du über Deutschland und die deutsche Kultur?", "What do you know about Germany and German culture?"),
  q("motivation-6", "motivation", "Was möchtest du nach deinem Au-pair-Jahr machen?", "What do you want to do after your au pair year?"),
  q("motivation-7", "motivation", "Warst du schon einmal in Deutschland?", "Have you ever been to Germany?"),
  q("motivation-8", "motivation", "Möchtest du in Deutschland einen Sprachkurs besuchen?", "Do you want to attend a language course in Germany?"),

  // Persönlichkeit
  q("personality-1", "personality", "Wie würden deine Freunde dich beschreiben?", "How would your friends describe you?"),
  q("personality-2", "personality", "Was sind deine Stärken und Schwächen?", "What are your strengths and weaknesses?"),
  q("personality-3", "personality", "Hast du schon einmal allein oder weit weg von deiner Familie gewohnt?", "Have you ever lived alone or far away from your family?"),
  q("personality-4", "personality", "Was machst du, wenn du Heimweh hast?", "What do you do when you're homesick?"),
  q("personality-5", "personality", "Wie gehst du mit Stress um?", "How do you deal with stress?"),
  q("personality-6", "personality", "Was würdest du tun, wenn es ein Problem mit uns als Gastfamilie gibt?", "What would you do if there is a problem with us as a host family?"),
  q("personality-7", "personality", "Bist du eher ein ruhiger oder ein aktiver Mensch?", "Are you more of a calm or an active person?"),

  // Praktisches
  q("practical-1", "practical", "Ab wann könntest du bei uns anfangen?", "When could you start with us?"),
  q("practical-2", "practical", "Wie lange möchtest du bleiben?", "How long would you like to stay?"),
  q("practical-3", "practical", "Hast du Fragen an uns?", "Do you have any questions for us?"),
  q("practical-4", "practical", "Wie wichtig ist dir Kontakt zu deiner Familie und deinen Freunden zu Hause?", "How important is contact with your family and friends at home to you?"),
  q("practical-5", "practical", "Wie viele Stunden pro Woche kannst du dir vorstellen zu arbeiten?", "How many hours per week can you imagine working?"),
];
