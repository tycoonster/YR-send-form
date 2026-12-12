/* ---------- content ---------- */
/* What the dots draw at the top of the page: the logo, then four real pieces. */
const FORMS = [
  { k: 'logo', he: 'החותמת של NOYZ', sub: '24,000 נקודות דיו', pad: 30, gamma: 1 },
  { k: 'sea', he: 'צב, מנטה וסוסון ים', sub: 'נקודות', piece: 'turtle', pad: 34, gamma: 1.35 },
  { k: 'phoenix', he: 'עוף החול', sub: 'הצללה · גב', piece: 'phoenix', pad: 30, gamma: 1.2 },
  { k: 'mom', he: 'אם ותינוק', sub: 'פיין ליין · זרוע', piece: 'mom', pad: 70, gamma: 0.8 },
  { k: 'rose', he: 'ורד', sub: 'ריאליזם · שוק', piece: 'rose', pad: 44, gamma: 1.1 },
];
/* The gallery. Names, style and placement are ours, not Noy's. */
const WORKS = [
  { k: 'turtle', he: 'צב, מנטה וסוסון ים', tag: 'נקודות', air: 1.25 },
  { k: 'mom', he: 'אם ותינוק', tag: 'פיין ליין · זרוע', air: 2 },
  { k: 'phoenix', he: 'עוף החול', tag: 'הצללה · גב', air: 1.2 },
  { k: 'rose', he: 'ורד', tag: 'ריאליזם · שוק', air: 1.6 },
  { k: 'vase', he: 'אגרטל וקאלות', tag: 'פיין ליין · זרוע', air: 2 },
  { k: 'botanical', he: 'ענף פורח', tag: 'נקודות · ירך', air: 1.1 },
];
/* Body zones. Pain scores and notes are made up for the mock-up; the final ones are Noy's to write.
   ang = where the figure turns to show the zone, at = how the zone reads inside a sentence. */
const ZONES = {
  forearm: { he: 'אמה', at: 'על האמה', pain: 2, hold: 'קו דק מחזיק כאן יפה לאורך שנים.', sun: 'חשוף לשמש רוב השנה. קרם הגנה כל יום.', heal: 'החלמה קלה, רק לא להישען עליו.', ang: 0.55, works: [] },
  upperarm: { he: 'זרוע', at: 'על הזרוע', pain: 2, hold: 'מהמקומות היציבים בגוף, גם לפרטים קטנים.', sun: 'הצד הפנימי כמעט לא רואה שמש.', heal: 'שרוול רחב בימים הראשונים.', ang: -0.5, works: ['mom', 'vase'] },
  shoulder: { he: 'כתף', at: 'על הכתף', pain: 3, hold: 'משטח רחב, טוב לעבודות גדולות.', sun: 'נשרף ראשון בים. להקפיד על הגנה.', heal: 'רצועת תיק תפריע בשבוע הראשון.', ang: -0.9, works: [] },
  chest: { he: 'חזה', at: 'על החזה', pain: 4, hold: 'מחזיק טוב, פחות בקו האמצע.', sun: 'מכוסה רוב הזמן.', heal: 'בגד רפוי מכותנה.', ang: 0, works: [] },
  ribs: { he: 'צלעות ובטן', at: 'על הצלעות', pain: 5, hold: 'העור זז ונמתח, ולכן הקו מתרחב קצת יותר.', sun: 'מכוסה, חוץ מהים.', heal: 'לישון על הצד השני.', ang: 0.9, works: [] },
  back: { he: 'גב', at: 'על הגב', pain: 3, hold: 'המשטח הגדול של הגוף.', sun: 'קשה למרוח קרם לבד.', heal: 'צריך מישהו שימרח בשבילכם.', ang: Math.PI, works: ['phoenix'] },
  thigh: { he: 'ירך', at: 'על הירך', pain: 2, hold: 'מחזיק היטב, גם הצללות עדינות.', sun: 'מכוסה רוב השנה.', heal: 'בלי ג׳ינס צמוד בשבוע הראשון.', ang: 0.35, works: ['botanical'] },
  calf: { he: 'שוק', at: 'על השוק', pain: 3, hold: 'טוב לריאליזם ולקווים ארוכים.', sun: 'חשוף בקיץ.', heal: 'להרים רגל בערב אם מתנפח.', ang: Math.PI - 0.3, works: ['rose'] },
  ankle: { he: 'קרסול וכף רגל', at: 'על הקרסול', pain: 4, hold: 'נשחק מהר. סביר שיצטרך חידוש.', sun: 'חשוף בסנדלים.', heal: 'כמה ימים בלי נעל סגורה.', ang: 0.7, works: [] },
  neck: { he: 'צוואר', at: 'על הצוואר', pain: 4, hold: 'קו דק מחזיק, וכדאי לבחור עיצוב פשוט.', sun: 'חשוף כל השנה.', heal: 'צווארון פתוח.', ang: -0.4, works: [] },
};
